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
  sortedPages,
  toMemoryBookPayload,
} from "@/lib/memorybook-templates";

type SavedBook = { publicId: string; title: string; status: string; updatedAt: string };

export function TemplateGallery({ initialEventId }: { initialEventId: string }) {
  const copy = useMemorybookCopy();
  const router = useRouter();
  const [eventId, setEventId] = useState(initialEventId);
  const [busy, setBusy] = useState<string | null>(null);
  const [books, setBooks] = useState<SavedBook[]>([]);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [listError, setListError] = useState(false);
  const [listReady, setListReady] = useState(false);
  const eventKey = eventId.trim();

  useEffect(() => {
    setPage(1);
  }, [eventKey]);

  useEffect(() => {
    if (!eventKey) {
      setBooks([]);
      setPages(1);
      setTotal(0);
      setListError(false);
      setListReady(false);
      return;
    }
    let cancel = false;
    const params = new URLSearchParams({ eventId: eventKey, page: String(page) });
    void fetch(`${MEMORYBOOK_API.collection}?${params}`)
      .then(async (response) => {
        if (!response.ok) return { ok: false as const };
        const json = (await response.json()) as {
          data?: { items?: unknown; page?: unknown; pages?: unknown; total?: unknown };
        };
        const data = json.data;
        const list = Array.isArray(data?.items) ? data.items : [];
        const saved: SavedBook[] = [];
        for (const item of list) {
          if (!item || typeof item !== "object") continue;
          const record = item as { publicId?: unknown; title?: unknown; name?: unknown; status?: unknown; updatedAt?: unknown };
          if (typeof record.publicId !== "string" || !record.publicId) continue;
          const title =
            typeof record.title === "string" && record.title.trim()
              ? record.title
              : typeof record.name === "string" && record.name.trim()
                ? record.name
                : record.publicId;
          saved.push({
            publicId: record.publicId,
            title,
            status: typeof record.status === "string" ? record.status : "",
            updatedAt: typeof record.updatedAt === "string" ? record.updatedAt : "",
          });
        }
        return {
          ok: true as const,
          books: saved,
          page: Number(data?.page),
          pages: Number(data?.pages),
          total: Number(data?.total),
        };
      })
      .then((result) => {
        if (cancel) return;
        if (!result.ok) {
          setBooks([]);
          setPages(1);
          setTotal(0);
          setListError(true);
          setListReady(true);
          return;
        }
        setListError(false);
        setBooks(result.books);
        setPages(Number.isFinite(result.pages) && result.pages > 0 ? result.pages : 1);
        setTotal(Number.isFinite(result.total) && result.total >= 0 ? result.total : result.books.length);
        setListReady(true);
        const returnedPage = result.page;
        if (Number.isFinite(returnedPage) && returnedPage !== page) setPage(returnedPage);
      })
      .catch(() => {
        if (cancel) return;
        setBooks([]);
        setPages(1);
        setTotal(0);
        setListError(true);
        setListReady(true);
      });
    return () => {
      cancel = true;
    };
  }, [eventKey, page]);

  async function start(templateId: string) {
    const template = listMemorybookTemplates().find((item) => item.id === templateId);
    if (!template) return;
    const doc = createMemoryBookFromTemplate(templateId, { eventId: eventId.trim(), title: copy(template.nameKey) });
    if (!doc) return;
    setBusy(templateId);
    const payload = toMemoryBookPayload(doc);
    try {
      sessionStorage.setItem(draftStorageKey(doc.id), JSON.stringify(payload));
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
      {eventKey ? (
        <section className="mx-auto max-w-6xl px-4 pb-4" aria-label={copy("studio.savedBooks")}>
          <h2 className="text-sm font-medium">{copy("studio.savedBooks")}</h2>
          {listError ? (
            <p className="mt-2 text-sm text-red-800" role="alert">
              {copy("studio.listError")}
            </p>
          ) : listReady && books.length === 0 ? (
            <p className="mt-2 text-sm text-slate-600">{total > 0 ? copy("studio.emptyPage") : copy("studio.noBooksYet")}</p>
          ) : books.length > 0 ? (
            <ul className="mt-2 flex flex-col gap-2">
              {books.map((book) => (
                <li key={book.publicId}>
                  <a className="inline-flex min-h-10 items-center gap-3 border border-slate-300 bg-white px-3 text-sm" href={`/studio/memorybook/${encodeURIComponent(book.publicId)}`}>
                    <span>{book.title}</span>
                    {book.status ? <span className="text-xs uppercase tracking-[0.14em] text-slate-500">{book.status}</span> : null}
                    {book.updatedAt ? (
                      <time className="text-xs text-slate-500" dateTime={book.updatedAt}>
                        {book.updatedAt.slice(0, 10)}
                      </time>
                    ) : null}
                  </a>
                </li>
              ))}
            </ul>
          ) : null}
          {listReady && !listError && pages > 1 ? (
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                {copy("studio.previous")}
              </button>
              <button
                type="button"
                className="min-h-10 border border-slate-300 bg-white px-3 text-sm disabled:opacity-60"
                disabled={page >= pages}
                onClick={() => setPage((current) => current + 1)}
              >
                {copy("studio.next")}
              </button>
            </div>
          ) : null}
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
