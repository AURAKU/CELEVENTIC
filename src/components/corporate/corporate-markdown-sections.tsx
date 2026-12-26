import { LegalContentRenderer } from "@/components/legal/legal-content-renderer";

type Section = { title: string; body: string };

export function CorporateMarkdownSections({ sections }: { sections: Section[] }) {
  return (
    <div className="space-y-10">
      {sections.map((section) => (
        <section key={section.title}>
          <h2 className="font-display text-xl font-semibold text-slate-900">{section.title}</h2>
          <div className="mt-4 prose prose-slate max-w-none">
            <LegalContentRenderer content={section.body} />
          </div>
        </section>
      ))}
    </div>
  );
}