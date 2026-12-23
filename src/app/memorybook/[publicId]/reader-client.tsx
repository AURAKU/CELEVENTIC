"use client";

import { useEffect, useState, type ReactNode } from "react";
import { MemorybookReader } from "@/components/memorybook-reader/memorybook-reader";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { MEMORYBOOK_API, readMemoryBook, type MemoryBookDocument } from "@/lib/memorybook-templates";

export function ReaderClient({ publicId }: { publicId: string }) {
  const copy = useMemorybookCopy();
  const [doc, setDoc] = useState<MemoryBookDocument | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "missing" | "locked">("loading");
  const [notice, setNotice] = useState("");
  const [password, setPassword] = useState("");
  const [attempt, setAttempt] = useState("");

  useEffect(() => {
    let cancel = false;
    async function load() {
      try {
        const response = await fetch(MEMORYBOOK_API.publicBook(publicId), {
          headers: attempt ? { "x-memorybook-password": attempt } : undefined,
        });
        const body = await response.json().catch(() => null);
        if (body && body.code === "PASSWORD") {
          if (!cancel) {
            setNotice(attempt ? "That password did not open this book." : "This book needs its password.");
            setPhase("locked");
          }
          return;
        }
        if (!response.ok) {
          if (!cancel) {
            setNotice(body && typeof body.error === "string" ? body.error : "");
            setPhase("missing");
          }
          return;
        }
        const book = readMemoryBook(body);
        if (!book || book.status !== "PUBLISHED") {
          if (!cancel) setPhase("missing");
          return;
        }
        if (!cancel) {
          setDoc(book);
          setNotice("");
          setPhase("ready");
        }
      } catch {
        if (!cancel) setPhase("missing");
      }
    }
    void load();
    return () => {
      cancel = true;
    };
  }, [attempt, publicId]);

  if (phase === "loading") {
    return (
      <ReaderGate>
        <p className="text-sm text-[#f4efe6]/80">{copy("reader.opening")}</p>
      </ReaderGate>
    );
  }
  if (phase === "locked") {
    return (
      <ReaderGate>
        <form
          className="w-full max-w-md"
          onSubmit={(event) => {
            event.preventDefault();
            setAttempt(password);
            setPhase("loading");
          }}
        >
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4efe6]">
            {copy("reader.unavailable")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#f4efe6]/75">{notice}</p>
          <label className="mt-5 block text-sm font-medium text-[#f4efe6]/85" htmlFor="memorybook-password">
            Password
          </label>
          <input
            id="memorybook-password"
            className="mt-2 min-h-11 w-full rounded-xl border border-white/20 bg-white/5 px-4 text-sm text-[#f4efe6] outline-none focus:border-[#0B8A83] focus:ring-2 focus:ring-[#0B8A83]/35"
            type="password"
            name="memorybook-password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0B8A83] px-5 text-sm font-semibold text-white hover:bg-[#097068] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8C27A]/60"
            type="submit"
          >
            Open
          </button>
        </form>
      </ReaderGate>
    );
  }
  if (phase === "missing" || !doc) {
    return (
      <ReaderGate>
        <div className="max-w-md">
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f4efe6]">
            {copy("reader.unavailable")}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#f4efe6]/75">
            {notice || copy("reader.unavailableBody")}
          </p>
        </div>
      </ReaderGate>
    );
  }
  return (
    <div className="h-full">
      <MemorybookReader doc={doc} publicId={publicId} playback accessPassword={attempt || undefined} />
    </div>
  );
}

function ReaderGate({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-6 py-16 text-center">
      <p className="mb-4 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E8C27A]/90">
        Celeventic · MemoryBook
      </p>
      {children}
    </div>
  );
}
