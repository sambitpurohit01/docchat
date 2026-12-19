// Given a document object, keeps re-fetching GET /documents/:id every
// 2 seconds for as long as status is "processing", and stops as soon
// as it flips to "ready" or "failed". Used by DocumentCard so each
// card updates itself independently without the dashboard having to
// manage a shared polling loop for every in-flight upload.

import { useEffect, useState } from "react";
import apiClient from "../api/client.js";

const POLL_INTERVAL_MS = 2000;

export function useDocumentPolling(initialDocument) {
  const [document, setDocument] = useState(initialDocument);

  useEffect(() => {
    if (document.status !== "processing") return;

    let cancelled = false;

    const interval = setInterval(async () => {
      try {
        const res = await apiClient.get(`/documents/${document.id}`);
        if (!cancelled) setDocument(res.data.document);
      } catch {
        // Transient network hiccup — just try again on the next tick.
      }
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [document.status, document.id]);

  return document;
}
