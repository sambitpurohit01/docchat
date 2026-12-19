// A small "Page N" pill under an assistant message. Click to expand
// and show the snippet that was actually retrieved for that citation —
// keeps the chat log scannable while still letting the user verify
// where an answer came from.

import { useState } from "react";

export default function SourceChip({ source }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="inline-block">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
      >
        Page {source.page}
        <span className="text-slate-400">{expanded ? "▲" : "▼"}</span>
      </button>

      {expanded && (
        <div className="mt-1.5 max-w-xs rounded-lg border border-slate-200 bg-white p-2.5 text-xs text-slate-500">
          {source.snippet}
        </div>
      )}
    </div>
  );
}
