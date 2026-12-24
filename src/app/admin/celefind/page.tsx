"use client";

import { useEffect, useState } from "react";

type Row = {
  id: string;
  ownerUserId: string;
  deviceClass: string;
  displayName: string;
  location: { available: false; reason: string };
};

export default function AdminCeleFindPage() {
  const [error, setError] = useState<string | null>(null);
  const [missingMarks, setMissingMarks] = useState(0);
  const [items, setItems] = useState<Row[]>([]);

  useEffect(() => {
    void fetch("/api/admin/celefind?page=1&limit=20")
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as {
          success?: boolean;
          data?: { missingMarks: number; items: Row[] };
          error?: string;
        } | null;
        if (!res.ok || !json?.success || !json.data) {
          setError(json?.error || "CeleFind devices could not be loaded.");
          return;
        }
        setMissingMarks(json.data.missingMarks);
        setItems(json.data.items);
      })
      .catch(() => setError("CeleFind devices could not be loaded."));
  }, []);

  return (
    <div className="space-y-4">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">CeleFind devices</h1>
        <p className="mt-1 text-sm text-slate-700">
          Registered accessories and lost marks. This desk does not show a map or a live location.
        </p>
      </header>
      <p className="text-sm text-slate-800">Open lost marks: {missingMarks}</p>
      {error ? <p className="text-sm text-red-700">{error}</p> : null}
      <ul className="space-y-2">
        {items.length === 0 && !error ? (
          <li className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
            No registered devices. CeleFind does not invent a device or a location.
          </li>
        ) : (
          items.map((row) => (
            <li key={row.id} className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="font-medium text-slate-900">{row.displayName}</p>
              <p className="text-sm text-slate-700">{row.deviceClass}</p>
              <p className="mt-1 text-sm text-slate-700">{row.location.reason}</p>
            </li>
          ))
        )}
      </ul>
    </div>
  );
}
