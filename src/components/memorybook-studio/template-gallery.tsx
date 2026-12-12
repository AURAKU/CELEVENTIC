"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PageThumb } from "@/components/memorybook-reader/page-surface";
import { useMemorybookCopy } from "@/components/memorybook-reader/use-memorybook-copy";
import {
  MEMORYBOOK_API,
  MEMORYBOOK_CATALOGUE_STATUS,
  autosaveOperation,
  createMemoryBookFromTemplate,
  memorybookDocumentUrl,
  draftStorageKey,
  listMemorybookTemplates,
  previewStorageKey,
  readMemoryBook,
  sortedPages,
  toMemoryBookPayload,
} from "@/lib/memorybook-templates";

export function TemplateGallery({ initialEventId }: { initialEventId: string }) {
  const copy = useMemorybookCopy();
  const router = useRouter();
  const [eventId, setEventId] = useState(initialEventId);
  const [busy, setBusy] = useState<string | null>(null);
  const [existing, setExisting] = useState<Array<{ id: string; title: string; publicId?: string }>>([]);

  useEffect(() => {
    if (!eventId.trim()) {
      setExisting([]);
      return;
    }
    let cancel = false;
    void fetch(`${MEMORYBOOK_API.collection}?eventId=${encodeURIComponent(eventId.trim())}`)
      .then(async (response) => {
        if (!response.ok) return [];
        const json = (await response.json()) as { books?: unknown; data?: unknown };
        const list = Array.isArray(json.books) ? json.books : Array.isArray(json.data) ? json.data : [];
        const books: Array<{ id: string; title: string; publicId?: string }> = [];
        for (const item of list) {
          const book = readMemoryBook(item);
          if (book) {
            books.push({ id: book.id, title: book.title, publicId: book.publicId });
            continue;
          }
          if (item && typeof item === "object" && "id" in item && typeof item.id === "string") {
            const record = item as { id: string; title?: string; publicId?: string };
            books.push({ id: record.id, title: record.title || record.id, publicId: record.publicId });
          }
        }
        return books;
      })
      .then((books) => {
        if (!cancel) setExisting(books);
      })
      .catch(() => {
        if (!cancel) setExisting([]);
      });
    return () => {
      cancel = true;
    };
  }, [eventId]);

  async function start(templateId: string) {
    const template = listMemorybookTemplates().find((item) => item.id === templateId);
    if (!template) return;
    const doc = createMemoryBookFromTemplate(templateId, { eventId: eventId.trim(), title: copy(template.nameKey) });
    if (!doc) return;
    setBusy(templateId);
    const payload = toMemoryBookPayload(doc);
    try {
      sessionStorage.setItem(draftStorageKey(doc.id), JSON.stringify(payload));
      sessionStorage.setItem(previewStorageKey(doc.publicId), JSON.stringify(payload));
    } catch {
      /* continue with the in-memory book */
    }
    if (eventId.trim()) {
      try {
        const response = await fetch(MEMORYBOOK_API.collection, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            eventId: eventId.trim(),
            title: doc.title,
            format: doc.format,
            widthMm: Math.round(doc.widthMm),
            heightMm: Math.round(doc.heightMm),
            readingExperience: doc.readingExperience,
            designTokens: doc.designTokensJson,
          }),
        });
        if (response.ok) {
          const created = (await response.json()) as { data?: { publicId?: string } };
          const publicId = created.data?.publicId;
          if (publicId) {
            const saved = { ...doc, publicId, eventId: eventId.trim() };
            await fetch(memorybookDocumentUrl(publicId), {
              method: "POST",
              headers: { "content-type": "application/json" },
              body: JSON.stringify(autosaveOperation(saved)),
            }).catch(() => undefined);
            router.push(`/studio/memorybook/${publicId}?eventId=${encodeURIComponent(eventId.trim())}`);
            return;
          }
        }
      } catch {
        /* the local draft remains the book */
      }
    }
    const query = eventId.trim() ? `?eventId=${encodeURIComponent(eventId.trim())}` : "";
    router.push(`/studio/memorybook/${doc.id}${query}`);
  }

  return (
    <div className="min-h-dvh bg-[#efeae2] text-slate-900">
      <header className="mx-auto max-w-6xl px-4 py-8">
        <p className="text-xs uppercase tracking-[0.18em] text-slate-500">{copy("studio.kicker")}</p>
        <h1 className="mt-2 text-3xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
          {copy("studio.heading")}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">{copy("studio.intro")}</p>
        <label className="mt-6 block max-w-md text-sm">
          <span className="font-medium">{copy("studio.event")}</span>
          <input
            value={eventId}
            onChange={(event) => setEventId(event.target.value)}
            className="mt-1 w-full border border-slate-300 bg-white px-3 py-2"
          />
          <span className="mt-1 block text-xs text-slate-500">{copy("studio.eventHint")}</span>
        </label>
      </header>
      {existing.length ? (
        <section className="mx-auto max-w-6xl px-4 pb-4">
          <ul className="flex flex-wrap gap-2">
            {existing.map((book) => (
              <li key={book.id}>
                <a className="inline-flex min-h-10 items-center border border-slate-300 bg-white px-3 text-sm" href={`/studio/memorybook/${book.publicId || book.id}`}>
                  {book.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="mx-auto grid max-w-6xl gap-4 px-4 pb-12 sm:grid-cols-2 xl:grid-cols-3" aria-label={copy("studio.templates")}>
        {listMemorybookTemplates().map((template) => {
          const cover = sortedPages(template.document).find((page) => page.pageType === "COVER");
          return (
            <article key={template.id} className="flex flex-col border border-slate-300 bg-[#f7f4ef] p-4" data-catalogue-status={MEMORYBOOK_CATALOGUE_STATUS} data-reading-experience={template.readingExperience} data-cover-structure={template.coverStructure}>
              <div className="flex items-start justify-between gap-3">
                {cover ? <PageThumb doc={template.document} page={cover} width={92} /> : null}
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase tracking-[0.16em] text-slate-500">{copy("studio.review")}</p>
                  <h2 className="mt-1 text-xl" style={{ fontFamily: "var(--font-playfair), Georgia, serif" }}>
                    {copy(template.nameKey)}
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">{copy(template.descriptionKey)}</p>
                </div>
              </div>
              <button
                type="button"
                className="mt-4 min-h-11 bg-slate-900 px-4 text-sm text-white disabled:opacity-60"
                disabled={busy === template.id}
                onClick={() => void start(template.id)}
              >
                {copy("studio.start")}
              </button>
            </article>
          );
        })}
      </section>
    </div>
  );
}
