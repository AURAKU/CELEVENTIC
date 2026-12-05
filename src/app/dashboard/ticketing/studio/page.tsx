import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

const TEMPLATE_PRESETS = [
  "Concerts",
  "Sporting events",
  "Cinema",
  "Theatre",
  "Festivals",
  "Corporate events",
  "Private events",
  "VIP experiences",
  "Season passes",
  "Memberships",
  "Staff credentials",
];

export default async function TicketStudioPage() {
  const session = await getSession();
  if (!session?.user?.id) redirect("/auth/login?callbackUrl=/dashboard/ticketing/studio");

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 py-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-violet-700">TIX-3</p>
        <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Ticket Studio</h1>
        <p className="text-sm text-slate-600">
          Bespoke digital ticket design reuses CeleStudio canvas foundations. Presentation is
          separated from ownership, pricing, inventory and admission credentials.
        </p>
      </div>

      <section className="rounded-3xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950">
        <h2 className="text-sm font-semibold">Design environment</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
          <li>Drag-and-drop canvas via Design Studio builder</li>
          <li>Dynamic fields: event, holder, category, section/row/seat, QR</li>
          <li>QR component locked against edits that break scan readability</li>
          <li>Draft / version / publish through existing studio pipeline</li>
        </ul>
        <div className="mt-3 flex flex-col gap-2">
          <Button asChild className="min-h-[44px]">
            <Link href="/dashboard/design-studio/builder">Open Design Studio builder</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px]">
            <Link href="/dashboard/design-studio/templates">Template marketplace</Link>
          </Button>
          <Button asChild variant="outline" className="min-h-[44px]">
            <Link href="/dashboard/design-studio/marketplace">Studio marketplace</Link>
          </Button>
        </div>
      </section>

      <section className="rounded-3xl border border-slate-200 p-4 dark:border-slate-800">
        <h2 className="text-sm font-semibold">Ticket template presets (prepared)</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {TEMPLATE_PRESETS.map((t) => (
            <span
              key={t}
              className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-medium text-violet-900 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-100"
            >
              {t}
            </span>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-slate-500">
          Wallet pass issuance (Apple/Google) is prepared for constraints only — not claimed
          operational until provider requirements are satisfied.
        </p>
      </section>

      <section className="rounded-3xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-100">
        <p className="font-semibold">Security separation</p>
        <p className="mt-1">
          Designers cannot alter access permissions or mint admission credentials through visual
          editing. Dynamic text binds to authoritative ticket/order records at render time.
        </p>
      </section>

      <Button asChild variant="outline" className="min-h-[44px] w-full">
        <Link href="/tickets/my">Preview customer ticket experience (TIX-4)</Link>
      </Button>
    </div>
  );
}
