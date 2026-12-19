// Kept from M1 as a handy debug route (/health) for checking client <->
// server <-> DB connectivity during development. Not linked from the
// nav; visit it directly when something seems broken.

import { useEffect, useState } from "react";
import apiClient from "../api/client.js";

function StatusDot({ ok }) {
  return (
    <span
      className={`inline-block h-2.5 w-2.5 rounded-full ${
        ok ? "bg-green-500" : "bg-red-500"
      }`}
    />
  );
}

export default function HealthCheckPage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    apiClient
      .get("/health")
      .then((res) => {
        if (!cancelled) setHealth(res.data);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err.response
              ? `Server responded with ${err.response.status}`
              : "Could not reach the API. Is the server running?"
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50">
      <div className="max-w-md w-full mx-4 rounded-xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">DocChat</h1>
        <p className="mt-1 text-sm text-slate-500">API / DB connectivity check.</p>

        <div className="mt-6 rounded-lg bg-slate-50 p-4 text-sm">
          {error && (
            <div className="flex items-center gap-2 text-red-600">
              <StatusDot ok={false} />
              <span>{error}</span>
            </div>
          )}

          {!error && !health && (
            <div className="flex items-center gap-2 text-slate-500">
              <StatusDot ok={false} />
              <span>Checking API health…</span>
            </div>
          )}

          {health && (
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-green-700">
                <StatusDot ok={true} />
                <span>API status: {health.status}</span>
              </div>
              <div className="text-slate-600">Database: {health.db}</div>
              <div className="text-slate-600">Uptime: {health.uptimeSeconds}s</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
