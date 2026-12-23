import Link from "next/link";
import { CATALOG_TEMPLATES } from "@/lib/invitation-mvp/catalogue";
import {
  buildInvitationCatalogueAudit,
  compareCatalogueTemplates,
} from "@/lib/invitation/catalogue-audit";
import { sharedCatalogueRecordings } from "@/lib/invitation/sound-dna";

export default async function InvitationTemplateComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; b?: string }>;
}) {
  const params = await searchParams;
  const leftSlug = params.a || CATALOG_TEMPLATES[0]?.slug || "";
  const rightSlug = params.b || CATALOG_TEMPLATES[1]?.slug || "";
  const comparison = compareCatalogueTemplates(leftSlug, rightSlug);
  const sharedRecordings = sharedCatalogueRecordings();
  const audit = buildInvitationCatalogueAudit();

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Invitation quality</p>
        <h1 className="text-2xl font-semibold text-slate-950">Template comparison</h1>
        <p className="max-w-3xl text-sm text-slate-600">
          Side-by-side creative and sound metadata. A match here is a review warning. It does not prove
          that two invitations are the same design, and it does not prove that a thumbnail matches the
          guest experience.
        </p>
      </div>

      <form className="flex flex-wrap items-end gap-3" action="/admin/invitation-templates/compare">
        <label className="text-sm text-slate-700">
          First template
          <select className="mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3" name="a" defaultValue={leftSlug}>
            {CATALOG_TEMPLATES.map((template) => (
              <option key={template.slug} value={template.slug}>
                {template.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm text-slate-700">
          Second template
          <select className="mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3" name="b" defaultValue={rightSlug}>
            {CATALOG_TEMPLATES.map((template) => (
              <option key={`b-${template.slug}`} value={template.slug}>
                {template.name}
              </option>
            ))}
          </select>
        </label>
        <button className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white" type="submit">
          Compare
        </button>
      </form>

      <div className="grid gap-4 md:grid-cols-2">
        {[comparison.left, comparison.right].map((row) => (
          <article key={row?.slug ?? "missing"} className="rounded-2xl border border-slate-200 bg-white p-4">
            {row ? (
              <div className="space-y-2 text-sm text-slate-700">
                <h2 className="text-lg font-semibold text-slate-950">{row.name}</h2>
                <p>Revision {row.slug} · layout {row.layoutSlug}</p>
                <p>{row.category} · creative DNA {row.creativeUniverse}</p>
                <p>Opening {row.opening}</p>
                <p>Typography {row.typography}</p>
                <p>Composition {row.composition}</p>
                <p>Visual language {row.visualLanguage}</p>
                <p>Color palette: no measured palette is stored for this revision.</p>
                <p>Signature thumbnail: not published. The guest experience has not been accepted as the thumbnail.</p>
                <p>Motion preview: not published. None has been derived from the implemented guest experience.</p>
                <p>Sound DNA {row.recordingKey ?? "none"} · {row.soundStatus}</p>
                {row.audioPreviewUrl ? (
                  <audio controls preload="none" src={row.audioPreviewUrl}>
                    Soundtrack preview
                  </audio>
                ) : (
                  <p>Audio preview: silent. A distinct licensed soundtrack is not assigned.</p>
                )}
                <p>Asset provenance: none recorded.</p>
                <p>
                  Publication review:{" "}
                  {row.codeRevisionApproved
                    ? "This code revision matches the approved snapshot."
                    : "This revision is not the approved snapshot."}
                </p>
                <p>{row.concept}</p>
                <p className="text-slate-500">{row.flags.join(", ")}</p>
              </div>
            ) : (
              <p className="text-sm text-slate-600">That template is not in the catalogue audit.</p>
            )}
          </article>
        ))}
      </div>

      <p className="text-sm text-slate-700">
        Shared metadata: {comparison.shared.length ? comparison.shared.join(", ") : "none of the compared fields match"}.
      </p>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-950">Shared catalogue recordings</h2>
        <p className="text-sm text-slate-600">
          The owner keeps the default. The other templates stay silent until a distinct licensed track exists.
          Published customer music is left in place.
        </p>
        <ul className="space-y-2 text-sm text-slate-700">
          {sharedRecordings.map((group) => (
            <li key={group.recordingKey} className="rounded-xl border border-slate-200 px-3 py-2">
              <span className="font-semibold">{group.recordingKey}</span> stays with {group.ownerSlug}. Silent: {group.withheld.join(", ")}.
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-slate-500">
        {audit.length} catalogue rows. None are marked signature quality from this metadata pass.
        <Link className="ml-2 underline" href="/admin/invitation-templates">Back to templates</Link>
      </p>
    </main>
  );
}
