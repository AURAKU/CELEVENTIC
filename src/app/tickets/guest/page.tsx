"use client";

import { useState } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

type CredentialRow = { serial: string; dataUrl?: string };

export default function GuestTicketRetrievePage() {
  const [orderId, setOrderId] = useState("");
  const [key, setKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [credentials, setCredentials] = useState<CredentialRow[]>([]);
  const [status, setStatus] = useState("");

  async function retrieve(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setCredentials([]);
    setStatus("");
    const response = await fetch(
      `/api/tickets/orders/${encodeURIComponent(orderId.trim())}/credentials?key=${encodeURIComponent(key.trim())}`
    );
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || "Could not load tickets for this order.");
      setLoading(false);
      return;
    }
    setStatus(data.data?.status ?? "");
    setCredentials(data.data?.credentials ?? []);
    setLoading(false);
  }

  return (
    <>
      <Header />
      <main className="min-h-app-viewport bg-[#FAF8F4] px-4 py-10">
        <div className="mx-auto max-w-lg">
          <Card>
            <CardHeader>
              <CardTitle>Retrieve guest tickets</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-4 text-sm text-slate-600">
                After checkout, save the order reference and retrieval code from the purchase response. Use them here
                without signing in. This page does not create new credentials.
              </p>
              <form onSubmit={retrieve} className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="order-id">Order reference</Label>
                  <Input
                    id="order-id"
                    value={orderId}
                    onChange={(e) => setOrderId(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="retrieval-key">Retrieval code</Label>
                  <Input
                    id="retrieval-key"
                    type="password"
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    required
                    autoComplete="off"
                  />
                </div>
                {error ? <p className="text-sm text-red-600">{error}</p> : null}
                {status ? <p className="text-sm text-slate-600">Order status: {status}</p> : null}
                <Button type="submit" className="w-full" disabled={loading}>
                  {loading ? "Loading…" : "Show my tickets"}
                </Button>
              </form>
              {credentials.length > 0 ? (
                <ul className="mt-6 space-y-3">
                  {credentials.map((row) => (
                    <li key={row.serial} className="flex items-center gap-3 rounded-lg border p-3">
                      {row.dataUrl ? (
                        <img src={row.dataUrl} alt="" width={72} height={72} className="rounded bg-white p-1" />
                      ) : null}
                      <span className="font-mono text-sm">{row.serial}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              <p className="mt-6 text-center text-sm">
                <Link href="/" className="font-medium text-[#0B8A83]">
                  ← Back to home
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </>
  );
}