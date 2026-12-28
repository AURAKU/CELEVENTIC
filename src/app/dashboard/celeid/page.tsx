import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { dashboardPageCopy, dashboardPageMetadata } from "@/lib/i18n/dashboard-metadata";
import { CeleYouMarkIcon } from "@/components/digital-business-card/celeyou-brand-mark";
import { AppFamilyNav } from "@/components/design-system/app-family-nav";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return dashboardPageMetadata("identity.hub_title");
}

export default async function CeleIdIdentityHubPage() {
  const session = await getSession();
  if (!session?.user?.id) {
    redirect(`/auth/login?callbackUrl=${encodeURIComponent("/dashboard/celeid")}`);
  }

  const [card, accessories] = await Promise.all([
    prisma.digitalBusinessCard.findFirst({
      where: { userId: session.user.id, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      select: { id: true, slug: true, displayName: true, isPublished: true },
    }),
    prisma.physicalCard.findMany({
      where: { customerUserId: session.user.id },
      take: 8,
      orderBy: { createdAt: "desc" },
      select: { id: true, productClass: true, lifecycleStatus: true },
    }),
  ]);

  const [
    kicker,
    title,
    lede,
    openStudio,
    publicCard,
    palm,
    shop,
    find,
    privacy,
    noCard,
    published,
    unpublished,
    devices,
    noDevices,
    honesty,
  ] = await Promise.all([
    dashboardPageCopy("identity.hub_kicker"),
    dashboardPageCopy("identity.hub_title"),
    dashboardPageCopy("identity.hub_lede"),
    dashboardPageCopy("identity.open_studio"),
    dashboardPageCopy("identity.public_card"),
    dashboardPageCopy("identity.palm"),
    dashboardPageCopy("identity.hardware_shop"),
    dashboardPageCopy("identity.find"),
    dashboardPageCopy("identity.privacy"),
    dashboardPageCopy("identity.no_card"),
    dashboardPageCopy("identity.published"),
    dashboardPageCopy("identity.unpublished"),
    dashboardPageCopy("identity.devices"),
    dashboardPageCopy("identity.no_devices"),
    dashboardPageCopy("identity.honesty"),
  ]);

  return (
    <div className="cele-identity-hub mx-auto max-w-5xl space-y-5">
      <header className="overflow-hidden rounded-[1.75rem] border border-teal-900/20 bg-[#0F3D3A] px-5 py-6 text-[#E7F6F4] shadow-[var(--cele-shadow)] sm:px-7">
        <div className="flex items-start gap-4">
          <CeleYouMarkIcon className="h-12 w-12 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#7EE0D6]">{kicker}</p>
            <h1 className="mt-1 font-[family-name:var(--font-card-display)] text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/75">{lede}</p>
          </div>
        </div>
      </header>

      <AppFamilyNav family="identity" />

      <section className="grid gap-3 sm:grid-cols-2">
        <article className="cele-card p-4">
          <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{openStudio}</h2>
          {card ? (
            <p className="mt-2 text-sm text-[color:var(--shell-text-muted)]">
              {card.displayName} · {card.isPublished ? published : unpublished}
            </p>
          ) : (
            <p className="mt-2 text-sm text-[color:var(--shell-text-muted)]">{noCard}</p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href="/dashboard/business-card"
              className="inline-flex min-h-11 items-center rounded-full bg-[#0B8A83] px-4 text-sm font-semibold text-white"
            >
              {openStudio}
            </Link>
            {card?.slug ? (
              <Link
                href={`/u/${card.slug}`}
                className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--shell-border)] px-4 text-sm font-semibold text-[color:var(--shell-text)]"
              >
                {publicCard}
              </Link>
            ) : null}
          </div>
        </article>

        <article className="cele-card p-4">
          <h2 className="text-sm font-semibold text-[color:var(--shell-text)]">{devices}</h2>
          {accessories.length === 0 ? (
            <p className="mt-2 text-sm text-[color:var(--shell-text-muted)]">{noDevices}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-[color:var(--shell-text-muted)]">
              {accessories.map((item) => (
                <li key={item.id}>
                  {item.productClass} · {item.lifecycleStatus}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/celeyou/shop" className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--shell-border)] px-4 text-sm font-semibold">
              {shop}
            </Link>
            <Link href="/dashboard/celefind" className="inline-flex min-h-11 items-center rounded-full border border-[color:var(--shell-border)] px-4 text-sm font-semibold">
              {find}
            </Link>
          </div>
        </article>
      </section>

      <nav className="grid gap-2 sm:grid-cols-3" aria-label={title}>
        <Link href="/dashboard/celeid/celepalm" className="cele-card px-4 py-3 text-sm font-semibold">
          {palm}
        </Link>
        <Link href="/dashboard/business-card" className="cele-card px-4 py-3 text-sm font-semibold">
          {privacy}
        </Link>
        <Link href="/dashboard/scan" className="cele-card px-4 py-3 text-sm font-semibold">
          {publicCard}
        </Link>
      </nav>

      <p className="cele-honesty">{honesty}</p>
    </div>
  );
}
