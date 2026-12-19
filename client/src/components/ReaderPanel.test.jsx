import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import ReaderPanel from "./ReaderPanel.jsx";

class FakeUtterance {
  constructor(text) {
    this.text = text;
    this.rate = 1;
    this.voice = null;
    this.onend = null;
    this.onerror = null;
  }
}

const PAGES = [
  { id: "p1", page: 1, text: "This is page one. It has two sentences." },
  { id: "p2", page: 2, text: "This is page two." },
];

beforeEach(() => {
  global.SpeechSynthesisUtterance = FakeUtterance;
  window.speechSynthesis = {
    speak: vi.fn(),
    cancel: vi.fn(),
    pause: vi.fn(),
    resume: vi.fn(),
    getVoices: vi.fn(() => []),
  };
});

describe("ReaderPanel", () => {
  it("renders the first page's sentences and page nav", () => {
    render(<ReaderPanel pages={PAGES} />);
    expect(screen.getByText(/This is page one\./)).toBeInTheDocument();
    expect(screen.getByText("Reading page 1 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "← Previous" })).toBeDisabled();
  });

  it("clicking Play speaks starting from the first sentence", () => {
    render(<ReaderPanel pages={PAGES} />);
    fireEvent.click(screen.getByRole("button", { name: "▶ Play" }));
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(window.speechSynthesis.speak.mock.calls[0][0].text).toBe("This is page one.");
  });

  it("clicking a sentence starts reading from that sentence", () => {
    render(<ReaderPanel pages={PAGES} />);
    fireEvent.click(screen.getByText(/It has two sentences\./));
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);
    expect(window.speechSynthesis.speak.mock.calls[0][0].text).toBe("It has two sentences.");
  });

  it("navigating to the next page stops speech and shows the new page's text", () => {
    render(<ReaderPanel pages={PAGES} />);
    fireEvent.click(screen.getByRole("button", { name: "▶ Play" }));
    expect(window.speechSynthesis.speak).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Next →" }));

    expect(window.speechSynthesis.cancel).toHaveBeenCalled();
    expect(screen.getByText(/This is page two\./)).toBeInTheDocument();
    expect(screen.getByText("Reading page 2 of 2")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Next →" })).toBeDisabled();
  });

  it("shows a friendly fallback message when speech synthesis is unsupported, and still shows the text", () => {
    delete window.speechSynthesis;
    render(<ReaderPanel pages={PAGES} />);
    expect(screen.getByText(/Read-aloud isn't supported in this browser/)).toBeInTheDocument();
    expect(screen.getByText(/This is page one\./)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "▶ Play" })).not.toBeInTheDocument();
  });

  it("hides page nav entirely for a single-page document", () => {
    render(<ReaderPanel pages={[PAGES[0]]} />);
    expect(screen.queryByText(/Reading page/)).not.toBeInTheDocument();
  });
});
