// Chat tab (M6, default) + Reader tab (M7 — read-aloud with captions,
// replacing the M3 raw-text dump).

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import apiClient from "../api/client.js";
import { getErrorMessage } from "../utils/getErrorMessage.js";
import { useDocumentPolling } from "../hooks/useDocumentPolling.js";
import Spinner from "../components/Spinner.jsx";
import ChatWindow from "../components/ChatWindow.jsx";
import ReaderPanel from "../components/ReaderPanel.jsx";

const TABS = [
  { id: "chat", label: "Chat" },
  { id: "reader", label: "Reader" },
];

export default function DocumentPage() {
  const { id } = useParams();

  const [initialDocument, setInitialDocument] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [activeTab, setActiveTab] = useState("chat");

  const [pages, setPages] = useState(null);
  const [pagesError, setPagesError] = useState(null);

  useEffect(() => {
    apiClient
      .get(`/documents/${id}`)
      .then((res) => setInitialDocument(res.data.document))
      .catch((err) => setLoadError(getErrorMessage(err)));
  }, [id]);

  const document = useDocumentPolling(initialDocument || { id, status: "processing" });

  useEffect(() => {
    if (document.status !== "ready" || activeTab !== "reader" || pages !== null) return;
    apiClient
      .get(`/documents/${id}/text`)
      .then((res) => setPages(res.data.pages))
      .catch((err) => setPagesError(getErrorMessage(err)));
  }, [document.status, activeTab, id, pages]);

  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center text-red-600 text-sm">
        {loadError}
      </div>
    );
  }

  if (!initialDocument) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400 text-sm gap-2">
        <Spinner /> Loading…
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 py-4">
          <Link to="/dashboard" className="text-sm text-slate-500 hover:underline">
            ← Back to documents
          </Link>
          <h1 className="mt-1 text-lg font-semibold text-slate-900 truncate">
            {document.filename}
          </h1>

          {document.status === "ready" && (
            <div role="tablist" aria-label="Document view" className="mt-4 flex gap-1 border-b border-slate-200 -mb-4">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`tabpanel-${tab.id}`}
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 rounded-t ${
                    activeTab === tab.id
                      ? "border-slate-900 text-slate-900"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
        {document.status === "processing" && (
          <div className="flex items-center gap-2 text-slate-400 text-sm">
            <Spinner /> Still processing this document…
          </div>
        )}

        {document.status === "failed" && (
          <p className="text-sm text-red-600">
            {document.errorMessage || "This document failed to process."}
          </p>
        )}

        {document.status === "ready" && activeTab === "chat" && (
          <div role="tabpanel" id="tabpanel-chat" aria-labelledby="tab-chat">
            <ChatWindow documentId={id} />
          </div>
        )}

        {document.status === "ready" && activeTab === "reader" && (
          <div role="tabpanel" id="tabpanel-reader" aria-labelledby="tab-reader">
            {pagesError && (
              <p className="text-sm text-red-600" role="alert">
                {pagesError}
              </p>
            )}

            {!pagesError && pages === null && (
              <div className="flex items-center gap-2 text-slate-400 text-sm">
                <Spinner /> Loading text…
              </div>
            )}

            {pages && pages.length > 0 && <ReaderPanel pages={pages} />}
          </div>
        )}
      </main>
    </div>
  );
}
