"use client";

import { useEffect, useState } from "react";
import { MemorybookReader } from "@/components/memorybook-reader/memorybook-reader";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import { MEMORYBOOK_API, previewStorageKey, readMemoryBook, type MemoryBookDocument } from "@/lib/memorybook-templates";

export function ReaderClient({ publicId, preview }: { publicId: string; preview: boolean }) {
  const copy = useMemorybookCopy();
  const [doc, setDoc] = useState<MemoryBookDocument | null>(null);
  const [phase, setPhase] = useState<"loading" | "ready" | "missing" | "locked">("loading");
  const [notice, setNotice] = useState("");
  const [password, setPassword] = useState("");
  const [attempt, setAttempt] = useState("");

  useEffect(() => {
    let cancel = false;
    async function load() {
      if (preview && !attempt) {
        try {
          const raw = sessionStorage.getItem(previewStorageKey(publicId));
          const local = raw ? readMemoryBook(JSON.parse(raw)) : null;
          if (local) {
            if (!cancel) {
              setDoc(local);
              setPhase("ready");
            }
            return;
          }
        } catch {
          /* ask the public route */
        }
      }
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
        if (!book) {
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
  }, [attempt, preview, publicId]);

  if (phase === "loading") {
    return <p className="p-8 text-sm text-[#f4efe6]">{copy("reader.opening")}</p>;
  }
  if (phase === "locked") {
    return (
      <form
        className="mx-auto max-w-md p-8 text-[#f4efe6]"
        onSubmit={(event) => {
          event.preventDefault();
          setAttempt(password);
          setPhase("loading");
        }}
      >
        <h1 className="text-2xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          {copy("reader.unavailable")}
        </h1>
        <p className="mt-2 text-sm">{notice}</p>
        <label className="mt-4 block text-sm">
          Password
          <input
            className="mt-1 w-full rounded border border-[#f4efe6]/30 bg-transparent px-3 py-2"
            type="password"
            name="memorybook-password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button className="mt-4 rounded border border-[#f4efe6]/40 px-3 py-2 text-sm" type="submit">
          Open
        </button>
      </form>
    );
  }
  if (phase === "missing" || !doc) {
    return (
      <div className="mx-auto max-w-md p-8 text-[#f4efe6]">
        <h1 className="text-2xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          {copy("reader.unavailable")}
        </h1>
        <p className="mt-2 text-sm">{notice || copy("reader.unavailableBody")}</p>
      </div>
    );
  }
  return (
    <div className="h-full">
      <MemorybookReader doc={doc} publicId={publicId} />
    </div>
  );
}
