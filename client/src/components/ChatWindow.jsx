import { useEffect, useRef, useState } from "react";
import apiClient from "../api/client.js";
import { getErrorMessage } from "../utils/getErrorMessage.js";
import MessageBubble from "./MessageBubble.jsx";
import Spinner from "./Spinner.jsx";

function tempId() {
  return `temp-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export default function ChatWindow({ documentId }) {
  const [messages, setMessages] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [historyError, setHistoryError] = useState(null);

  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState(null);

  const scrollRef = useRef(null);

  useEffect(() => {
    apiClient
      .get(`/documents/${documentId}/messages`)
      .then((res) => setMessages(res.data.messages))
      .catch((err) => setHistoryError(getErrorMessage(err)))
      .finally(() => setLoadingHistory(false));
  }, [documentId]);

  useEffect(() => {
    scrollRef.current?.scrollIntoView?.({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleSubmit(e) {
    e.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    setSendError(null);
    setInput("");

    // Optimistically show the user's question right away.
    const userMessage = { id: tempId(), role: "user", content: question, sources: [] };
    setMessages((prev) => [...prev, userMessage]);
    setSending(true);

    try {
      const res = await apiClient.post(`/documents/${documentId}/chat`, { question });
      const assistantMessage = {
        id: tempId(),
        role: "assistant",
        content: res.data.answer,
        sources: res.data.sources,
      };
      setMessages((prev) => [...prev, assistantMessage]);
    } catch (err) {
      setSendError(getErrorMessage(err));
      // Roll back the optimistic user message so the input can be retried
      // without a dangling question that never got answered.
      setMessages((prev) => prev.filter((m) => m.id !== userMessage.id));
      setInput(question);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="flex flex-col h-[70vh] rounded-xl border border-slate-200 bg-slate-50">
      <div className="flex-1 overflow-y-auto p-4 space-y-4" aria-live="polite" aria-busy={sending}>
        {loadingHistory && (
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <Spinner /> Loading conversation…
          </div>
        )}

        {historyError && (
          <p className="text-sm text-red-600" role="alert">
            {historyError}
          </p>
        )}

        {!loadingHistory && !historyError && messages.length === 0 && (
          <p className="text-sm text-slate-400 text-center mt-8">
            Ask a question about this document to get started.
          </p>
        )}

        {messages.map((m) => (
          <MessageBubble key={m.id} message={m} />
        ))}

        {sending && (
          <div className="flex items-center gap-2 text-slate-400 text-sm pl-1">
            <Spinner /> Thinking…
          </div>
        )}

        <div ref={scrollRef} />
      </div>

      <div className="border-t border-slate-200 bg-white p-3 rounded-b-xl">
        {sendError && (
          <p className="mb-2 text-sm text-red-600" role="alert">
            {sendError}
          </p>
        )}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <label htmlFor="chat-question-input" className="sr-only">
            Ask a question about this document
          </label>
          <input
            id="chat-question-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question about this document…"
            maxLength={1000}
            disabled={sending}
            className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-400 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
