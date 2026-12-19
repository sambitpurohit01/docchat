// Drag-and-drop (or click to browse) upload box. Does a light client-
// side check on file type/size before sending — the server is the
// real source of truth and validates again regardless.

import { useRef, useState } from "react";
import apiClient from "../api/client.js";
import { getErrorMessage } from "../utils/getErrorMessage.js";

const ACCEPTED_TYPES = [
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;

export default function UploadBox({ onUploaded }) {
  const inputRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  async function uploadFile(file) {
    setError(null);

    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Only PDF and DOCX files are supported.");
      return;
    }
    if (file.size > MAX_SIZE_BYTES) {
      setError("File is too large. Max size is 10 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setUploading(true);
    try {
      const res = await apiClient.post("/documents", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      onUploaded(res.data.document);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  function handleDrop(e) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) uploadFile(file);
  }

  function handleFileInputChange(e) {
    const file = e.target.files?.[0];
    if (file) uploadFile(file);
    e.target.value = ""; // allow re-selecting the same file later
  }

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Upload a PDF or DOCX document, max 10 MB"
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ${
          isDragging ? "border-slate-500 bg-slate-100" : "border-slate-300 bg-white"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.docx"
          aria-hidden="true"
          tabIndex={-1}
          className="hidden"
          onChange={handleFileInputChange}
        />

        {uploading ? (
          <p className="text-slate-500" aria-live="polite">
            Uploading…
          </p>
        ) : (
          <>
            <p className="text-slate-700 font-medium">
              Drop a PDF or DOCX here, or click to browse
            </p>
            <p className="mt-1 text-sm text-slate-400">Max 10 MB</p>
          </>
        )}
      </div>

      {error && (
        <p className="mt-2 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
