"use client";

import { useEffect, useMemo, useRef, useState, type MouseEvent, type ReactNode } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { smartCardLoginPath, smartCardSignupPath, smartCardStudioPath } from "@/lib/auth/safe-next-path";
import {
  motion,
  useInView,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowUpRight,
  Nfc,
  QrCode,
  Sparkles,
  Wallet,
  Handshake,
  Banknote,
  WifiOff,
  Check,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DigitalCardFace } from "@/components/digital-business-card/digital-card-face";
import {
  DIGITAL_CARD_THEMES,
  DIGITAL_CARD_THEME_FILTERS,
  type DigitalCardThemeCategory,
} from "@/lib/digital-business-card/themes";
import { SMARTCARD_PLANS, type SmartCardPlan, type SmartCardPlanId } from "@/lib/digital-business-card/plans";
import {
  CELEYOU_DISPLAY_CURRENCIES,
  celeYouCheckoutCurrency,
  formatCeleYouMoney,
  type CeleYouDisplayCurrency,
} from "@/lib/digital-business-card/currencies";
import { celeYouProDisplay, CELEYOU_DRAFT_CONCIERGE } from "@/lib/digital-business-card/freemium";
import { demoForTheme, SMARTCARD_HERO_FAN } from "@/lib/digital-business-card/demos";
import {
  SMARTCARD_AUTOMATIONS,
  SMARTCARD_BRAND_TAGLINE,
} from "@/lib/digital-business-card/product";
import {
  demoCardPreviewExplorePath,
  demoCardPreviewQrSrc,
} from "@/lib/digital-business-card/demo-card";
import { CeleYouBrandMark } from "@/components/digital-business-card/celeyou-brand-mark";
import { useLocale } from "@/components/i18n/locale-provider";

const CAPABILITY_ICONS = {
  smart_qr: QrCode,
  nfc_tap: Nfc,
  offline: WifiOff,
  wallet: Wallet,
  connect: Handshake,
  paid: Banknote,
} as const;

function automationCopyKey(id: string, part: "title" | "body") {
  const slug = id === "live-everywhere" ? "live" : id === "connect-back" ? "connect" : id;
  return `celeyou.auto_${slug}_${part}`;
}

const HERO_FAN_SLOTS = [
  { rotate: -17, x: "-24%", y: 18, z: 1, scale: 0.9 },
  { rotate: 0, x: "0%", y: 0, z: 4, scale: 1.06 },
  { rotate: 16, x: "24%", y: 16, z: 2, scale: 0.92 },
] as const;

function heroFanSlot(cardIndex: number, front: number, count: number) {
  const rel = (cardIndex - front + count) % count;
  if (rel === 0) return HERO_FAN_SLOTS[1];
  if (rel === 1) return HERO_FAN_SLOTS[2];
  return HERO_FAN_SLOTS[0];
}

function HeroFan() {
  const ref = useRef<HTMLDivElement | null>(null);
  const reduceMotion = useReducedMotion();
  const inView = useInView(ref, { amount: 0.35 });
  const ids = SMARTCARD_HERO_FAN;
  const count = ids.length;
  const [front, setFront] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const rx = useSpring(useTransform(my, [-40, 40], [7, -7]), { stiffness: 180, damping: 22 });
  const ry = useSpring(useTransform(mx, [-40, 40], [-9, 9]), { stiffness: 180, damping: 22 });

  useEffect(() => {
    const onVis = () => setHidden(document.hidden);
    onVis();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  useEffect(() => {
    if (reduceMotion || paused || hidden || !inView) return;
    const tick = window.setInterval(() => {
      setFront((current) => (current + 1) % count);
    }, 3800);
    return () => window.clearInterval(tick);
  }, [count, hidden, inView, paused, reduceMotion]);

  function onMove(e: MouseEvent) {
    if (reduceMotion) return;
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    mx.set(((e.clientX - r.left) / r.width - 0.5) * 80);
    my.set(((e.clientY - r.top) / r.height - 0.5) * 80);
  }

  function onLeave() {
    mx.set(0);
    my.set(0);
    setPaused(false);
  }

  function shuffleNext() {
    setFront((current) => (current + 1) % count);
  }

  return (
    <div
      ref={ref}
      onMouseMove={onMove}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={onLeave}
      onClick={shuffleNext}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          shuffleNext();
        }
      }}
      role="group"
      tabIndex={0}
      aria-label="CeleYou identity cards. Click or press Enter to shuffle the stack."
      className="relative mx-auto w-full min-w-0 max-w-[min(100%,480px)] overflow-x-clip py-6 outline-none focus-visible:ring-2 focus-visible:ring-teal-300/70"
      style={{ perspective: 1400 }}
    >
      <motion.div
        className="relative h-[320px] sm:h-[372px]"
        style={{ rotateX: rx, rotateY: ry, transformStyle: "preserve-3d" }}
      >
        {reduceMotion ? null : (
          <motion.div
            className="pointer-events-none absolute inset-[-18%] rounded-full opacity-70"
            style={{
              background:
                "conic-gradient(from 120deg, transparent 0deg, rgba(45,212,191,0.16) 70deg, transparent 140deg, rgba(212,166,58,0.12) 220deg, transparent 300deg)",
            }}
            animate={{ rotate: 360 }}
            transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
            aria-hidden
          />
        )}
        <motion.div
          className="pointer-events-none absolute bottom-5 left-1/2 h-10 w-[70%] -translate-x-1/2 rounded-full bg-black/45 blur-xl"
          animate={reduceMotion ? undefined : { scaleX: [0.86, 1, 0.86], opacity: [0.35, 0.55, 0.35] }}
          transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
          aria-hidden
        />
        {ids.map((id, index) => {
          const demo = demoForTheme(id);
          const slot = heroFanSlot(index, front, count);
          const isFront = slot.z === 4;
          return (
            <motion.div
              key={id}
              className="absolute left-[4%] right-[4%] top-3 origin-bottom will-change-transform"
              style={{ zIndex: slot.z, transformStyle: "preserve-3d" }}
              initial={reduceMotion ? false : { opacity: 0, y: 28, scale: 0.92 }}
              animate={{
                opacity: 1,
                x: slot.x,
                y: slot.y,
                rotate: slot.rotate,
                scale: slot.scale,
              }}
              transition={
                reduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 140, damping: 18, mass: 0.9 }
              }
            >
              <motion.div
                animate={
                  reduceMotion
                    ? { y: 0 }
                    : { y: isFront ? [0, -8, 0] : [0, -4, 0] }
                }
                transition={{
                  duration: isFront ? 3.4 : 4.2,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: index * 0.18,
                }}
              >
                <DigitalCardFace
                  themeId={id}
                  displayName={demo.displayName}
                  title={demo.title}
                  company={demo.company}
                  avatarUrl={demo.avatarUrl}
                  qrSrc={demoCardPreviewQrSrc(id)}
                  qrBadgeHref={demoCardPreviewExplorePath()}
                  companyLogo={demo.companyLogo}
                  className={
                    isFront
                      ? "shadow-[0_34px_90px_rgba(0,0,0,0.5)]"
                      : "shadow-[0_22px_60px_rgba(0,0,0,0.38)]"
                  }
                />
              </motion.div>
            </motion.div>
          );
        })}
      </motion.div>
    </div>
  );
}

export function PublicDigitalCardsShowcase({
  standalone = false,
  dummyLiveCta = null,
}: {
  standalone?: boolean;
  dummyLiveCta?: ReactNode;
}) {
  const { data: session, status } = useSession();
  const { t } = useLocale();
  const [filter, setFilter] = useState<"all" | DigitalCardThemeCategory>("all");
  const [planId, setPlanId] = useState<SmartCardPlanId>("yearly");
  const [plans, setPlans] = useState<SmartCardPlan[]>(SMARTCARD_PLANS);
  const [conciergePriceGhs, setConciergePriceGhs] = useState(800);
  const [currency, setCurrency] = useState<CeleYouDisplayCurrency>("GHS");
  const themes = useMemo(
    () =>
      filter === "all"
        ? DIGITAL_CARD_THEMES
        : DIGITAL_CARD_THEMES.filter((t) => t.category === filter),
    [filter]
  );
  const selectedPlan = plans.find((p) => p.id === planId) ?? plans[plans.length - 1] ?? SMARTCARD_PLANS[3];
  const checkout = celeYouCheckoutCurrency(currency);
  const selectedDisplay = celeYouProDisplay(selectedPlan.id, currency);
  const conciergeLabel = formatCeleYouMoney(
    currency === "GHS" ? conciergePriceGhs : CELEYOU_DRAFT_CONCIERGE[currency],
    currency
  );

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch("/api/digital-business-cards/plans");
        if (!res.ok) return;
        const json = await res.json();
        if (!cancelled && Array.isArray(json.data?.plans) && json.data.plans.length) {
          setPlans(json.data.plans as SmartCardPlan[]);
        }
        if (!cancelled && Number(json.data?.conciergePriceGhs) > 0) {
          setConciergePriceGhs(Number(json.data.conciergePriceGhs));
        }
      } catch {
        /* keep catalog fallback */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  const signedIn = status === "authenticated" && Boolean(session?.user);
  const registerHref = signedIn ? smartCardStudioPath(planId) : smartCardSignupPath(planId);
  const loginHref = smartCardLoginPath(planId);
  const themeHref = (themeId: string) =>
    signedIn ? smartCardStudioPath(planId, themeId) : smartCardSignupPath(planId, themeId);

  return (
    <section
      className={standalone ? "" : "mt-20 border-t border-slate-200/80 pt-14"}
      id="smartcard"
    >
      <div className="relative overflow-hidden rounded-[1.75rem] border border-white/10 bg-gradient-to-br from-slate-950 via-[#0b1220] to-teal-950 px-5 py-10 sm:px-10 sm:py-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-50"
          style={{
            background:
              "radial-gradient(ellipse at 12% 0%, rgba(11,138,131,0.5) 0%, transparent 48%), radial-gradient(ellipse at 92% 88%, rgba(212,166,58,0.28) 0%, transparent 42%), radial-gradient(ellipse at 70% 10%, rgba(192,38,211,0.16) 0%, transparent 36%)",
          }}
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.12]"
          style={{
            backgroundImage: "linear-gradient(rgba(255,255,255,0.35) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.35) 1px, transparent 1px)",
            backgroundSize: "72px 72px",
          }}
          aria-hidden
        />

        <div className="relative grid min-w-0 gap-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div className="min-w-0">
            <CeleYouBrandMark variant="chip" tone="dark" className="mb-4" markClassName="h-10 w-10" />
            <h2 className="font-display text-3xl font-bold leading-[1.1] tracking-tight text-balance text-white sm:text-4xl lg:text-[2.85rem]">
              {t("celeyou.hero_line")}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
              {t("celeyou.hero_support")}
            </p>
            <p className="mt-3 inline-flex items-center gap-2 text-[11px] font-semibold tracking-[0.08em] text-teal-200/85">
              <span className="h-px w-7 bg-teal-300/45" aria-hidden />
              {SMARTCARD_BRAND_TAGLINE}
              <span className="h-px w-7 bg-teal-300/45" aria-hidden />
            </p>
            <div className="action-group mt-7 flex min-w-0 max-w-full flex-wrap gap-3">
              <Button asChild className="min-h-11 w-full bg-[#0B8A83] px-5 text-white hover:bg-[#097a74] sm:w-auto">
                <Link href={registerHref}>
                  {t("celeyou.cta_primary")}
                  <ArrowUpRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              {signedIn ? null : (
                <Button
                  asChild
                  variant="outline"
                  className="min-h-11 w-full max-w-full whitespace-normal border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white sm:w-auto"
                >
                  <Link href={loginHref}>{t("celeyou.sign_in_account")}</Link>
                </Button>
              )}
              <Button
                asChild
                variant="outline"
                className="min-h-11 w-full border-white/25 bg-white/5 text-white hover:bg-white/10 hover:text-white sm:w-auto"
              >
                <a href="#smartcard-themes">{t("celeyou.cta_secondary")}</a>
              </Button>
              {dummyLiveCta}
            </div>
            <ul className="mt-7 flex flex-wrap gap-2">
              {(Object.keys(CAPABILITY_ICONS) as (keyof typeof CAPABILITY_ICONS)[]).map((id) => {
                const Icon = CAPABILITY_ICONS[id];
                return (
                  <li
                    key={id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[11px] font-medium text-slate-200"
                  >
                    <Icon className="h-3.5 w-3.5 text-teal-300" aria-hidden />
                    {t(`celeyou.cap_${id}`)}
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 max-w-lg text-xs leading-relaxed text-slate-100 sm:text-[13px]">
              {t("celeyou.scan_body")}
            </p>
          </div>
          <HeroFan />
        </div>
      </div>

      <div id="smartcard-plans" className="mt-12 scroll-mt-24">
        <div className="mb-6 max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">CeleYou plans</p>
          <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {t("celeyou.plans_title")}
          </h3>
          <p className="mt-2 text-sm text-slate-600 sm:text-base">
            {t("celeyou.plans_body")}
          </p>
        </div>
        <div className="mb-5 flex flex-wrap items-center gap-2" role="group" aria-label={t("celeyou.plan_currency")}>
          {CELEYOU_DISPLAY_CURRENCIES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setCurrency(code)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                currency === code
                  ? "border-[#0B8A83] bg-[#0B8A83] text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {code}
            </button>
          ))}
        </div>
        {!checkout.payable ? (
          <p className="mb-4 max-w-2xl text-xs leading-relaxed text-amber-800">
            {currency === "CNY" ? t("celeyou.plan_currency_cny") : t("celeyou.plan_currency_draft", { code: currency })}
          </p>
        ) : null}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <article className="relative flex h-full min-w-0 flex-col items-start whitespace-normal rounded-2xl border border-slate-200 bg-white p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{t("celeyou.plan_free")}</p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900">{formatCeleYouMoney(0, currency)}</p>
            <p className="whitespace-normal text-xs leading-snug text-slate-500">Forever</p>
            <p className="mt-3 whitespace-normal text-xs leading-snug text-slate-600">{t("celeyou.plan_free_blurb")}</p>
          </article>
          {plans.map((plan) => {
            const active = plan.id === planId;
            const display = celeYouProDisplay(plan.id, currency);
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => setPlanId(plan.id)}
                className={`relative flex h-full min-w-0 flex-col items-start whitespace-normal rounded-2xl border p-5 text-left transition ${
                  active
                    ? "border-[#0B8A83] bg-[#0B8A83]/6 shadow-[0_16px_40px_rgba(11,138,131,0.12)]"
                    : "border-slate-200 bg-white hover:border-slate-300"
                }`}
              >
                {plan.badge ? (
                  <span className="absolute right-3 top-3 rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                    {t("celeyou.plan_popular")}
                  </span>
                ) : null}
                <p className={`text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 ${plan.badge ? "pr-24" : ""}`}>
                  {t(`celeyou.plan_${plan.id}`)}
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-slate-900">{display.priceLabel}</p>
                <p className="whitespace-normal text-xs leading-snug text-slate-500">
                  {t(
                    plan.id === "monthly"
                      ? "celeyou.plan_1_month"
                      : plan.id === "quarter"
                        ? "celeyou.plan_3_months"
                        : plan.id === "half"
                          ? "celeyou.plan_6_months"
                          : "celeyou.plan_12_months"
                  )}{" "}
                  · {display.perMonthLabel}/mo
                </p>
                {display.savePercent > 0 ? (
                  <p className="mt-1 whitespace-normal text-[11px] font-semibold leading-snug text-[#0B8A83]">
                    Save about {display.savePercent}% · {display.saveLabel}
                  </p>
                ) : (
                  <p className="mt-1 whitespace-normal text-[11px] leading-snug text-slate-400">{t("celeyou.plan_flexible")}</p>
                )}
                <p className="mt-3 whitespace-normal text-xs leading-snug text-slate-600">{t(`celeyou.plan_blurb_${plan.id}`)}</p>
                <span className={`mt-4 inline-flex items-center gap-1 text-xs font-semibold ${active ? "text-[#0B8A83]" : "text-slate-400"}`}>
                  {active ? <Check className="h-3.5 w-3.5" /> : null}
                  {active ? t("celeyou.plan_selected") : t("celeyou.plan_select")}
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button asChild className="bg-[#0B8A83] hover:bg-[#097a74]">
            <Link href={registerHref}>
              {checkout.payable
                ? t("celeyou.plan_continue", { label: t(`celeyou.plan_${selectedPlan.id}`), price: selectedPlan.priceGhs })
                : `Continue with ${t(`celeyou.plan_${selectedPlan.id}`)}`}
              <ArrowUpRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
          <p className="text-xs text-slate-500">
            {checkout.payable
              ? t("celeyou.plan_paystack")
              : `${checkout.reason} Displayed ${selectedDisplay.priceLabel}. Checkout still charges GH₵${selectedPlan.priceGhs}.`}
          </p>
        </div>
        <p className="mt-3 max-w-2xl text-xs text-slate-500">{t("celeyou.plan_trial_note")}</p>
        <article className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-5">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#0B8A83]">Concierge</p>
          <h4 className="mt-1 font-display text-lg font-semibold text-slate-900">
            Professional Concierge Design. {conciergeLabel} one-time
          </h4>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            {t("celeyou.concierge_body")}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link href="/celecard/concierge">{t("celeyou.concierge_cta")}</Link>
          </Button>
        </article>
      </div>

      <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SMARTCARD_AUTOMATIONS.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200/80 bg-white p-5">
            <div className="mb-3 inline-flex h-8 w-8 items-center justify-center rounded-full bg-[#0B8A83]/10 text-[#0B8A83]">
              <Zap className="h-4 w-4" aria-hidden />
            </div>
            <h4 className="font-display text-base font-semibold text-slate-900">{t(automationCopyKey(item.id, "title"))}</h4>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">{t(automationCopyKey(item.id, "body"))}</p>
          </article>
        ))}
      </div>

      <div id="smartcard-themes" className="mt-14 scroll-mt-24">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#0B8A83]">{t("celeyou.themes_kicker")}</p>
            <h3 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {t("celeyou.themes_title")}
            </h3>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              {t("celeyou.themes_body")}
            </p>
          </div>
          <Button asChild className="shrink-0 bg-[#0B8A83] hover:bg-[#097a74]">
            <Link href={registerHref}>
              {t("celeyou.open_studio")}
              <Sparkles className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div
          className="mb-6 flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Filter CeleYou themes"
        >
          {DIGITAL_CARD_THEME_FILTERS.map((f) => {
            const active = filter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(f.id)}
                className={`snap-start shrink-0 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-[#0B8A83] bg-[#0B8A83] text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {themes.map((theme) => {
            const demo = demoForTheme(theme.id);
            return (
              <article
                key={theme.id}
                className="group relative flex flex-col overflow-hidden rounded-[1.35rem] border border-slate-200/70 bg-white shadow-[0_10px_28px_rgba(15,23,42,0.06)] transition duration-300 hover:-translate-y-0.5 hover:border-brand-500/25 hover:shadow-[0_22px_48px_rgba(11,138,131,0.16)]"
              >
                <Link
                  href={themeHref(theme.id)}
                  className="absolute inset-0 z-10 rounded-[1.35rem] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600"
                  aria-label={`Use ${theme.name} card`}
                />
                <div
                  className="relative overflow-hidden"
                  style={{ background: theme.stageBackground }}
                >
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "radial-gradient(ellipse at 50% 0%, rgba(255,255,255,0.22) 0%, transparent 42%), linear-gradient(180deg, rgba(2,6,23,0.08) 0%, rgba(2,6,23,0.42) 100%)",
                    }}
                    aria-hidden
                  />
                  <div className="pointer-events-none relative px-4 pb-5 pt-5 sm:px-5 sm:pb-6 sm:pt-6">
                    <DigitalCardFace
                      themeId={theme.id}
                      displayName={demo.displayName}
                      title={demo.title}
                      company={demo.company}
                      avatarUrl={demo.avatarUrl}
                      qrSrc={demoCardPreviewQrSrc(theme.id)}
                      companyLogo={demo.companyLogo}
                      compact
                      className="w-full shadow-[0_24px_48px_rgba(0,0,0,0.45)] ring-1 ring-white/15 transition duration-500 group-hover:-translate-y-1 group-hover:shadow-[0_32px_64px_rgba(0,0,0,0.5)]"
                    />
                  </div>
                </div>
                <div className="flex flex-1 flex-col px-4 py-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600">
                      {theme.previewLabel}
                    </span>
                    {theme.premium ? (
                      <span className="rounded-full bg-gradient-to-r from-gold-400 to-gold-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.12em] text-slate-950">
                        Premium
                      </span>
                    ) : null}
                  </div>
                  <h4 className="mt-2 font-display text-base font-semibold text-slate-900 [overflow-wrap:normal] [word-break:normal]">
                    {theme.name}
                  </h4>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-slate-600">{theme.tagline}</p>
                  <p className="mt-2 text-xs text-slate-500">
                    {demo.displayName} · {demo.title}
                  </p>
                  <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-brand-600 group-hover:text-brand-700">
                    Use this Card
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
