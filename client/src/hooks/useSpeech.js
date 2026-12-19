// Wraps the browser's Web Speech API (`speechSynthesis`) to read a
// block of text aloud one sentence at a time, tracking which sentence
// is currently playing so the UI can highlight it / show it as a
// caption.
//
// Key correctness points:
// - A "run counter" ref invalidates stale `onend` callbacks. Without
//   this, calling stop() and then play() again quickly can result in
//   the OLD utterance chain's onend firing after the new one starts,
//   double-speaking or racing sentences.
// - Never auto-plays — play() is only ever called from a user click
//   (browsers block/ignore autoplaying speech synthesis anyway).
// - Cancels speech on unmount, so navigating away mid-sentence doesn't
//   leave the browser talking over the next page.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { splitSentences } from "../utils/splitSentences.js";

// Prefer an English (India) voice per the build brief, falling back to
// any English voice, and finally to the browser/OS default if neither
// is available.
const PREFERRED_LANG_PREFIXES = ["en-IN", "en"];

function isSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function pickVoice() {
  if (!isSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;

  for (const prefix of PREFERRED_LANG_PREFIXES) {
    const match = voices.find((v) => v.lang?.toLowerCase().startsWith(prefix.toLowerCase()));
    if (match) return match;
  }
  return null;
}

export function useSpeech(text) {
  const sentences = useMemo(() => splitSentences(text), [text]);
  const supported = useMemo(() => isSupported(), []);

  const [currentIndex, setCurrentIndex] = useState(-1); // -1 = nothing playing
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [rate, setRateState] = useState(1);

  // Bumped on every play()/stop() so an in-flight utterance's onend
  // callback can recognize it belongs to a run that's no longer current
  // and do nothing instead of advancing to a "next sentence" that no
  // longer makes sense.
  const runIdRef = useRef(0);
  const rateRef = useRef(1);

  useEffect(() => {
    return () => {
      runIdRef.current += 1;
      if (supported) window.speechSynthesis.cancel();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const speakFrom = useCallback(
    (index, runId) => {
      if (index >= sentences.length) {
        setIsSpeaking(false);
        setIsPaused(false);
        setCurrentIndex(-1);
        return;
      }

      const utterance = new SpeechSynthesisUtterance(sentences[index]);
      utterance.rate = rateRef.current;
      const voice = pickVoice();
      if (voice) utterance.voice = voice;

      utterance.onend = () => {
        if (runId !== runIdRef.current) return; // stale — a newer run has started
        speakFrom(index + 1, runId);
      };
      utterance.onerror = () => {
        if (runId !== runIdRef.current) return;
        setIsSpeaking(false);
        setIsPaused(false);
      };

      setCurrentIndex(index);
      window.speechSynthesis.speak(utterance);
    },
    [sentences]
  );

  const play = useCallback(
    (fromIndex = 0) => {
      if (!supported || sentences.length === 0) return;
      window.speechSynthesis.cancel(); // clear anything queued from a prior run
      runIdRef.current += 1;
      const runId = runIdRef.current;
      setIsSpeaking(true);
      setIsPaused(false);
      speakFrom(fromIndex, runId);
    },
    [supported, sentences, speakFrom]
  );

  const pause = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  }, [supported]);

  const resume = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  }, [supported]);

  const stop = useCallback(() => {
    runIdRef.current += 1; // invalidate any in-flight onend callback
    if (supported) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
    setCurrentIndex(-1);
  }, [supported]);

  // Rate changes only take effect on the NEXT utterance — the Web
  // Speech API doesn't support changing an in-progress utterance's
  // rate. That's a real platform limitation, not a bug here.
  const setRate = useCallback((n) => {
    rateRef.current = n;
    setRateState(n);
  }, []);

  return {
    sentences,
    currentIndex,
    currentSentence: currentIndex >= 0 ? sentences[currentIndex] : null,
    isSpeaking,
    isPaused,
    rate,
    supported,
    play,
    pause,
    resume,
    stop,
    setRate,
  };
}
