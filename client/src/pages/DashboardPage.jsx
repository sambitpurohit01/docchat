import { useEffect, useState } from "react";
import apiClient from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../utils/getErrorMessage.js";
import UploadBox from "../components/UploadBox.jsx";
import DocumentCard from "../components/DocumentCard.jsx";
import Spinner from "../components/Spinner.jsx";

export default function DashboardPage() {
  const { user, logout } = useAuth();

  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    apiClient
      .get("/documents")
      .then((res) => setDocuments(res.data.documents))
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  function handleUploaded(newDocument) {
    setDocuments((prev) => [newDocument, ...prev]);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-3">
          <h1 className="text-lg font-semibold text-slate-900 shrink-0">DocChat</h1>
          <div className="flex items-center gap-3 sm:gap-4 text-sm min-w-0">
            <span className="text-slate-500 truncate max-w-[10rem] sm:max-w-none">{user?.email}</span>
            <button
              onClick={logout}
              className="shrink-0 rounded-lg border border-slate-300 px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <UploadBox onUploaded={handleUploaded} />

        <div>
          <h2 className="text-sm font-medium text-slate-500 mb-3">Your documents</h2>

          {loading && (
            <div className="flex items-center gap-2 text-slate-400 text-sm">
              <Spinner /> Loading documents…
            </div>
          )}

          {error && <p className="text-sm text-red-600">{error}</p>}

          {!loading && !error && documents.length === 0 && (
            <p className="text-sm text-slate-400">
              No documents yet — upload one above to get started.
            </p>
          )}

          {documents.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {documents.map((doc) => (
                <DocumentCard key={doc.id} document={doc} />
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
