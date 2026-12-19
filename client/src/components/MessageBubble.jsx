// Renders one chat turn. User messages are right-aligned/dark,
// assistant messages are left-aligned/light with source chips below
// and a "Listen" button that reads the answer text aloud — deliberately
// scoped to `message.content` only, never the source snippets, so
// listening to an answer doesn't also read out citation text.

import SourceChip from "./SourceChip.jsx";
import CaptionBar from "./CaptionBar.jsx";
import { useSpeech } from "../hooks/useSpeech.js";

export default function MessageBubble({ message }) {
  const isUser = message.role === "user";
  const speech = useSpeech(message.content);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[80%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1.5`}>
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
            isUser
              ? "bg-slate-900 text-white rounded-br-sm"
              : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
          }`}
        >
          {message.content}
        </div>

        {!isUser && speech.supported && (
          <button
            onClick={() => (speech.isSpeaking ? speech.stop() : speech.play())}
            className="self-start px-1 text-xs font-medium text-slate-400 hover:text-slate-600"
          >
            {speech.isSpeaking ? "■ Stop" : "🔊 Listen"}
          </button>
        )}

        {!isUser && speech.isSpeaking && (
          <div className="w-full max-w-sm">
            <CaptionBar sentence={speech.currentSentence} />
          </div>
        )}

        {!isUser && message.sources?.length > 0 && (
          <div className="flex flex-wrap gap-1.5 px-1">
            {message.sources.map((source, i) => (
              <SourceChip key={i} source={source} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
