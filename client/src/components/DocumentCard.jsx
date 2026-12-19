import { Link } from "react-router-dom";
import { useDocumentPolling } from "../hooks/useDocumentPolling.js";
import { formatFileSize } from "../utils/formatFileSize.js";

const STATUS_STYLES = {
  processing: "bg-amber-100 text-amber-700",
  ready: "bg-green-100 text-green-700",
  failed: "bg-red-100 text-red-700",
};

const STATUS_LABELS = {
  processing: "Processing…",
  ready: "Ready",
  failed: "Failed",
};

export default function DocumentCard({ document: initialDocument }) {
  const document = useDocumentPolling(initialDocument);

  const body = (
    <div className="rounded-xl border border-slate-200 bg-white p-5 hover:border-slate-300 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-medium text-slate-900 truncate">{document.filename}</p>
          <p className="mt-1 text-xs text-slate-400">
            {formatFileSize(document.sizeBytes)}
            {document.status === "ready" && ` · ${document.pageCount} page${document.pageCount === 1 ? "" : "s"}`}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[document.status]}`}
        >
          {STATUS_LABELS[document.status]}
        </span>
      </div>

      {document.status === "failed" && document.errorMessage && (
        <p className="mt-3 text-sm text-red-600">{document.errorMessage}</p>
      )}
    </div>
  );

  if (document.status !== "ready") {
    return body;
  }

  return (
    <Link
      to={`/documents/${document.id}`}
      className="block rounded-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400"
    >
      {body}
    </Link>
  );
}
