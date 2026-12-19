// Shows the document's extracted text page by page, with read-aloud
// controls. Reading is scoped to one page at a time (per the build
// brief — "read page by page so the user can start anywhere"), so
// switching pages always stops whatever was playing rather than
// letting it bleed into the newly-shown page's text.

import { useState } from "react";
import { useSpeech } from "../hooks/useSpeech.js";
import CaptionBar from "./CaptionBar.jsx";

const RATES = [0.75, 1, 1.25, 1.5, 2];

export default function ReaderPanel({ pages }) {
  const [activePageIndex, setActivePageIndex] = useState(0);
  const activePage = pages[activePageIndex];

  const speech = useSpeech(activePage.text);

  function goToPage(index) {
    speech.stop();
    setActivePageIndex(index);
  }

  if (!speech.supported) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Read-aloud isn't supported in this browser. You can still read the text below.
        </p>
        <PageText page={activePage} sentences={speech.sentences} currentIndex={-1} onSentenceClick={() => {}} />
        <PageNav pages={pages} activePageIndex={activePageIndex} onChange={goToPage} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <PlaybackControls speech={speech} />
        <div className="flex items-center gap-1.5 text-xs text-slate-500 ml-auto">
          Speed:
          {RATES.map((r) => (
            <button
              key={r}
              onClick={() => speech.setRate(r)}
              className={`rounded px-2 py-1 font-medium ${
                speech.rate === r
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {r}x
            </button>
          ))}
        </div>
      </div>

      {speech.isSpeaking && <CaptionBar sentence={speech.currentSentence} />}

      <PageText
        page={activePage}
        sentences={speech.sentences}
        currentIndex={speech.isSpeaking ? speech.currentIndex : -1}
        onSentenceClick={(i) => speech.play(i)}
      />

      <PageNav pages={pages} activePageIndex={activePageIndex} onChange={goToPage} />
    </div>
  );
}

function PlaybackControls({ speech }) {
  return (
    <div className="flex items-center gap-2">
      {!speech.isSpeaking && (
        <button
          onClick={() => speech.play(0)}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          ▶ Play
        </button>
      )}
      {speech.isSpeaking && !speech.isPaused && (
        <button
          onClick={speech.pause}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          ❚❚ Pause
        </button>
      )}
      {speech.isSpeaking && speech.isPaused && (
        <button
          onClick={speech.resume}
          className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
        >
          ▶ Resume
        </button>
      )}
      {speech.isSpeaking && (
        <button
          onClick={speech.stop}
          className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
        >
          ■ Stop
        </button>
      )}
    </div>
  );
}

function PageText({ page, sentences, currentIndex, onSentenceClick }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <p className="text-xs font-medium text-slate-400 mb-3">Page {page.page}</p>
      <p className="text-sm text-slate-700 leading-relaxed">
        {sentences.map((sentence, i) => (
          <span
            key={i}
            onClick={() => onSentenceClick(i)}
            className={`cursor-pointer rounded px-0.5 transition-colors ${
              i === currentIndex ? "bg-yellow-200" : "hover:bg-slate-100"
            }`}
          >
            {sentence}{" "}
          </span>
        ))}
      </p>
    </div>
  );
}

function PageNav({ pages, activePageIndex, onChange }) {
  if (pages.length <= 1) return null;

  return (
    <div className="flex items-center justify-between text-sm">
      <button
        onClick={() => onChange(activePageIndex - 1)}
        disabled={activePageIndex === 0}
        className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        ← Previous
      </button>
      <span className="text-slate-400">
        Reading page {pages[activePageIndex].page} of {pages.length}
      </span>
      <button
        onClick={() => onChange(activePageIndex + 1)}
        disabled={activePageIndex === pages.length - 1}
        className="rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 disabled:cursor-not-allowed"
      >
        Next →
      </button>
    </div>
  );
}
