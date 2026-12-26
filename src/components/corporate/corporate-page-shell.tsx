import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { CorporateNav } from "@/components/corporate/corporate-nav";

export function CorporatePageShell({
  backHref = "/",
  backLabel,
  eyebrow,
  title,
  description,
  children,
}: {
  backHref?: string;
  backLabel: string;
  eyebrow: string;
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <Header />
      <main className="min-h-app-viewport bg-mesh overflow-x-hidden min-w-0 safe-area-pb">
        <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
          <Link
            href={backHref}
            className="mb-8 inline-flex items-center gap-2 text-sm font-medium text-brand-600 hover:text-brand-700"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLabel}
          </Link>

          <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
            <aside className="lg:sticky lg:top-24 lg:self-start">
              <CorporateNav className="rounded-2xl border border-slate-200/70 bg-white/90 p-3 shadow-sm" />
            </aside>

            <div className="rounded-2xl border border-slate-200/70 bg-white/90 p-8 shadow-[0_8px_40px_rgba(15,23,42,0.06)] backdrop-blur-sm sm:p-10">
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">{eyebrow}</p>
              <h1 className="font-display text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">{title}</h1>
              {description ? <p className="mt-3 max-w-3xl text-slate-600">{description}</p> : null}
              <div className="mt-10">{children}</div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}