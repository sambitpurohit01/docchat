// jsdom doesn't implement the Web Speech API, so we mock
// window.speechSynthesis / SpeechSynthesisUtterance ourselves. The
// mock's speak() doesn't auto-fire onend — each test fires it manually
// via the last-constructed utterance, which is exactly what lets us
// test the run-counter logic: fire a STALE utterance's onend after
// stop() and confirm the hook ignores it.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { useSpeech } from "./useSpeech.js";

let lastUtterance;
let utteranceLog;

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.rate = 1;
    this.voice = null;
    this.onend = null;
    this.onerror = null;
  }
}

function fireEnd(utterance) {
  act(() => {
    utterance.onend?.();
  });
}

beforeEach(() => {
  utteranceLog = [];
  lastUtterance = null;

  global.SpeechSynthesisUtterance = FakeUtterance;
  window.speechSynthesis = {
    speak: vi.fn((utterance) => {
      lastUtterance = utterance;
      utteranceLog.push(utterance);
    }),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    getVoices: vi.fn(() => []),
  };
});

describe("useSpeech", () => {
  it("reports supported=true and splits text into sentences", () => {
    const { result } = renderHook(() => useSpeech("One. Two. Three."));
    expect(result.current.supported).toBe(true);
    expect(result.current.sentences).toEqual(["One.", "Two.", "Three."]);
    expect(result.current.isSpeaking).toBe(false);
  });

  it("play() speaks the first sentence and sets isSpeaking/currentIndex", () => {
    const { result } = renderHook(() => useSpeech("One. Two."));
    act(() => result.current.play());

    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(lastUtterance.text).toBe("One.");
    expect(result.current.isSpeaking).toBe(true);
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.currentSentence).toBe("One.");
  });

  it("advances to the next sentence when the current utterance ends, and finishes cleanly after the last one", () => {
    const { result } = renderHook(() => useSpeech("One. Two. Three."));
    act(() => result.current.play());

    expect(lastUtterance.text).toBe("One.");
    fireEnd(lastUtterance);
    expect(result.current.currentIndex).toBe(1);
    expect(lastUtterance.text).toBe("Two.");
    expect(result.current.isSpeaking).toBe(true);

    fireEnd(lastUtterance);
    expect(result.current.currentIndex).toBe(2);
    expect(lastUtterance.text).toBe("Three.");

    fireEnd(lastUtterance);
    // Ran off the end of the sentence list -> done.
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.currentIndex).toBe(-1);
  });

  it("ignores a stale onend from a cancelled run instead of resurrecting playback (the run-counter guarantee)", () => {
    const { result } = renderHook(() => useSpeech("One. Two. Three."));

    act(() => result.current.play());
    const staleUtterance = lastUtterance; // "One." from the first run
    expect(staleUtterance.text).toBe("One.");

    // User hits stop before the utterance naturally ends.
    act(() => result.current.stop());
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.currentIndex).toBe(-1);
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();

    // The real Web Speech API can still fire onend on the OLD utterance
    // shortly after cancel() in some browsers. If the hook didn't guard
    // against this, this would incorrectly advance to "Two." and revive
    // isSpeaking.
    fireEnd(staleUtterance);
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.currentIndex).toBe(-1);
    // Only the first utterance should ever have been spoken — the stale
    // callback must not have triggered a second speak() call.
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
  });

  it("starting a new play() run after stop() works correctly and isn't confused by the old run", () => {
    const { result } = renderHook(() => useSpeech("One. Two."));

    act(() => result.current.play());
    const firstRunUtterance = lastUtterance;
    act(() => result.current.stop());

    act(() => result.current.play(1)); // start from the second sentence this time
    expect(lastUtterance.text).toBe("Two.");
    expect(result.current.currentIndex).toBe(1);

    // Stale onend from the very first run should still do nothing.
    fireEnd(firstRunUtterance);
    expect(result.current.currentIndex).toBe(1); // unchanged
    expect(lastUtterance.text).toBe("Two."); // no extra advance happened
  });

  it("play(fromIndex) starts from the given sentence, e.g. clicking a sentence mid-page", () => {
    const { result } = renderHook(() => useSpeech("One. Two. Three."));
    act(() => result.current.play(2));
    expect(lastUtterance.text).toBe("Three.");
    expect(result.current.currentIndex).toBe(2);
  });

  it("pause() and resume() call through to the browser API and toggle isPaused", () => {
    const { result } = renderHook(() => useSpeech("One. Two."));
    act(() => result.current.play());

    act(() => result.current.pause());
    expect(window.speechSynthesis.pause).toHaveBeenCalled();
    expect(result.current.isPaused).toBe(true);

    act(() => result.current.resume());
    expect(window.speechSynthesis.resume).toHaveBeenCalled();
    expect(result.current.isPaused).toBe(false);
  });

  it("stop() cancels speech and resets all state", () => {
    const { result } = renderHook(() => useSpeech("One. Two."));
    act(() => result.current.play());
    act(() => result.current.stop());

    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    expect(result.current.isSpeaking).toBe(false);
    expect(result.current.isPaused).toBe(false);
    expect(result.current.currentIndex).toBe(-1);
  });

  it("does not auto-play on mount", () => {
    renderHook(() => useSpeech("One. Two."));
    expect(window.speechSynthesis.speak).not.toHaveBeenCalled();
  });

  it("reports supported=false and no-ops safely when speechSynthesis is unavailable", () => {
    delete window.speechSynthesis;
    const { result } = renderHook(() => useSpeech("One. Two."));
    expect(result.current.supported).toBe(false);

    // Should not throw even though there's no browser API to call.
    act(() => result.current.play());
    expect(result.current.isSpeaking).toBe(false);
  });

  it("cancels speech synthesis on unmount", () => {
    const { result, unmount } = renderHook(() => useSpeech("One. Two."));
    act(() => result.current.play());
    unmount();
    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
  });
});
