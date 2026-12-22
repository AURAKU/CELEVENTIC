"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn, useSession } from "next-auth/react";
import { Star, MapPin, Phone, Mail, MessageCircle, Heart, Globe, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { VerifiedBadge, FeaturedBadge } from "@/components/vendor-os/verified-badge";
import { RequestQuoteModal } from "@/components/vendor-os/request-quote-modal";
import { formatCurrency } from "@/lib/utils";
import { AgiFooter } from "@/components/agi-engine/agi-badge";
import { UploadedMedia } from "@/components/media/uploaded-media";
import { resolveMediaUrl } from "@/lib/uploads/media-url";
import { useLocale } from "@/components/i18n/locale-provider";

interface VendorProfile {
  id: string;
  slug: string;
  businessName: string;
  category: string;
  bio?: string | null;
  description?: string | null;
  city?: string | null;
  region?: string | null;
  phone?: string | null;
  email?: string | null;
  whatsapp?: string | null;
  profileImage?: string | null;
  coverImage?: string | null;
  rating: number | string;
  reviewCount: number;
  isVerified: boolean;
  isFeatured: boolean;
  yearsExperience?: number | null;
  socialLinks?: { platform: string; url: string }[];
  media?: { id: string; type: string; url: string; caption?: string | null }[];
  mediaTotal?: number;
  mediaPage?: number;
  mediaPages?: number;
  rateCards?: { id?: string; serviceName: string; priceMin: number | string; priceMax?: number | string | null; description?: string | null }[];
  rateCardTotal?: number;
  rateCardPage?: number;
  rateCardPages?: number;
  reviews?: { id?: string; rating: number; comment?: string | null; user: { name: string } }[];
  reviewPage?: number;
  reviewPages?: number;
  reviewListTotal?: number;
  services?: {
    id: string;
    name: string;
    description?: string | null;
    priceFrom: number | string;
    priceTo?: number | string | null;
    currency?: string | null;
  }[];
  serviceTotal?: number;
  servicePage?: number;
  servicePages?: number;
  eventReferences?: {
    id?: string;
    eventTitle: string;
    eventType?: string | null;
    location?: string | null;
    eventYear?: number | null;
    roleProvided?: string | null;
    testimonial?: string | null;
  }[];
  eventReferenceTotal?: number;
  eventReferencePage?: number;
  eventReferencePages?: number;
}

export function VendorProfileClient({ vendor }: { vendor: VendorProfile }) {
  const { status: sessionStatus } = useSession();
  const { t } = useLocale();
  const [saved, setSaved] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const location = [vendor.city, vendor.region].filter(Boolean).join(", ");
  const about = vendor.bio ?? vendor.description;
  const coverUrl = resolveMediaUrl(vendor.coverImage);
  const [portfolio, setPortfolio] = useState(vendor.media ?? []);
  const [portfolioPage, setPortfolioPage] = useState(vendor.mediaPage ?? 1);
  const [portfolioPages, setPortfolioPages] = useState(vendor.mediaPages ?? 1);
  const [portfolioTotal, setPortfolioTotal] = useState(vendor.mediaTotal ?? vendor.media?.length ?? 0);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [reviews, setReviews] = useState(vendor.reviews ?? []);
  const [reviewPage, setReviewPage] = useState(vendor.reviewPage ?? 1);
  const [reviewPages, setReviewPages] = useState(vendor.reviewPages ?? 1);
  const [reviewTotal, setReviewTotal] = useState(vendor.reviewListTotal ?? vendor.reviews?.length ?? 0);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [rateCards, setRateCards] = useState(vendor.rateCards ?? []);
  const [rateCardPage, setRateCardPage] = useState(vendor.rateCardPage ?? 1);
  const [rateCardPages, setRateCardPages] = useState(vendor.rateCardPages ?? 1);
  const [rateCardTotal, setRateCardTotal] = useState(vendor.rateCardTotal ?? vendor.rateCards?.length ?? 0);
  const [rateCardError, setRateCardError] = useState<string | null>(null);
  const [services, setServices] = useState(vendor.services ?? []);
  const [servicePage, setServicePage] = useState(vendor.servicePage ?? 1);
  const [servicePages, setServicePages] = useState(vendor.servicePages ?? 1);
  const [serviceTotal, setServiceTotal] = useState(vendor.serviceTotal ?? vendor.services?.length ?? 0);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [events, setEvents] = useState(vendor.eventReferences ?? []);
  const [eventPage, setEventPage] = useState(vendor.eventReferencePage ?? 1);
  const [eventPages, setEventPages] = useState(vendor.eventReferencePages ?? 1);
  const [eventTotal, setEventTotal] = useState(vendor.eventReferenceTotal ?? vendor.eventReferences?.length ?? 0);
  const [eventError, setEventError] = useState<string | null>(null);

  async function loadPortfolio(page: number) {
    setPortfolioError(null);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/portfolio?page=${page}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setPortfolioError("Could not load this portfolio page.");
        return;
      }
      const data = json.data ?? {};
      setPortfolio(data.items ?? []);
      setPortfolioTotal(Number(data.total ?? 0));
      setPortfolioPages(Number(data.pages ?? 1));
      setPortfolioPage(Number(data.page ?? page));
    } catch {
      setPortfolioError("Could not load this portfolio page.");
    }
  }

  async function loadRateCards(page: number) {
    setRateCardError(null);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/rate-cards?page=${page}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setRateCardError("Could not load this rate card page.");
        return;
      }
      const data = json.data ?? {};
      setRateCards(data.items ?? []);
      setRateCardTotal(Number(data.total ?? 0));
      setRateCardPages(Number(data.pages ?? 1));
      setRateCardPage(Number(data.page ?? page));
    } catch {
      setRateCardError("Could not load this rate card page.");
    }
  }

  async function loadServices(page: number) {
    setServiceError(null);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/services?page=${page}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setServiceError("Could not load this service page.");
        return;
      }
      const data = json.data ?? {};
      setServices(data.items ?? []);
      setServiceTotal(Number(data.total ?? 0));
      setServicePages(Number(data.pages ?? 1));
      setServicePage(Number(data.page ?? page));
    } catch {
      setServiceError("Could not load this service page.");
    }
  }

  async function loadEvents(page: number) {
    setEventError(null);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/event-references?page=${page}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setEventError("Could not load this event page.");
        return;
      }
      const data = json.data ?? {};
      setEvents(data.items ?? []);
      setEventTotal(Number(data.total ?? 0));
      setEventPages(Number(data.pages ?? 1));
      setEventPage(Number(data.page ?? page));
    } catch {
      setEventError("Could not load this event page.");
    }
  }

  async function loadReviews(page: number) {
    setReviewError(null);
    try {
      const res = await fetch(`/api/vendors/${encodeURIComponent(vendor.slug)}/reviews?page=${page}`);
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setReviewError("Could not load this review page.");
        return;
      }
      const data = json.data ?? {};
      setReviews(data.items ?? []);
      setReviewTotal(Number(data.total ?? 0));
      setReviewPages(Number(data.pages ?? 1));
      setReviewPage(Number(data.page ?? page));
    } catch {
      setReviewError("Could not load this review page.");
    }
  }

  async function toggleSave() {
    setSaveMessage(null);
    if (sessionStatus !== "authenticated") {
      await signIn(undefined, { callbackUrl: `/vendors/${vendor.slug}` });
      return;
    }
    const res = await fetch("/api/vendor-os/favorites", {
      method: saved ? "DELETE" : "POST",
      headers: { "Content-Type": "application/json" },
      body: saved ? undefined : JSON.stringify({ vendorId: vendor.id }),
    });
    if (res.status === 401) {
      await signIn(undefined, { callbackUrl: `/vendors/${vendor.slug}` });
      return;
    }
    if (res.ok) setSaved(!saved);
    else setSaveMessage(t("marketplace.save_failed"));
  }

  const waUrl = vendor.whatsapp
    ? `https://wa.me/${vendor.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hi ${vendor.businessName}, I found you on Celeventic and would like to enquire about your services.`)}`
    : null;

  return (
    <div className="min-h-app-viewport bg-[#FAF8F4] overflow-x-hidden">
      <div
        className="h-48 sm:h-64 bg-gradient-to-br from-[#0B8A83]/30 to-[#0F172A]/20 relative"
        style={coverUrl ? { backgroundImage: `url(${coverUrl})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
      />

      <div className="max-w-4xl mx-auto px-4 -mt-16 relative z-10 pb-16 min-w-0">
        <div className="bg-white rounded-2xl shadow-lg border p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row gap-4 items-start">
            {vendor.profileImage ? (
              <UploadedMedia
                src={vendor.profileImage}
                alt=""
                className="w-24 h-24 rounded-2xl border-4 border-white shadow-lg object-cover -mt-16 sm:-mt-20"
                width={96}
                height={96}
              />
            ) : (
              <div className="w-24 h-24 rounded-2xl bg-[#0B8A83]/10 flex items-center justify-center text-3xl font-bold text-[#0B8A83] -mt-16 sm:-mt-20 border-4 border-white shadow-lg">
                {vendor.businessName[0]}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <div className="flex flex-wrap gap-2 items-center">
                <h1 className="font-display text-2xl font-bold text-[#0F172A] truncate">{vendor.businessName}</h1>
                {vendor.isVerified && <VerifiedBadge size="md" />}
                {vendor.isFeatured && <FeaturedBadge />}
              </div>
              <p className="text-slate-500 mt-1">{vendor.category}{vendor.yearsExperience ? ` · ${vendor.yearsExperience}+ years` : ""}</p>
              {location && <p className="text-sm text-slate-400 mt-1 flex items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" />{location}</p>}
              <div className="flex items-center gap-1 mt-2 text-sm">
                {vendor.reviewCount > 0 ? (
                  <>
                    <Star className="h-4 w-4 text-[#D4A63A] fill-[#D4A63A]" />
                    <span className="font-medium">{Number(vendor.rating).toFixed(1)}</span>
                    <span className="text-slate-400">({vendor.reviewCount} reviews)</span>
                  </>
                ) : (
                  <span className="text-slate-400">No reviews yet</span>
                )}
                {!vendor.isVerified ? (
                  <span className="ml-2 rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Unverified
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 mt-6">
            <RequestQuoteModal vendorId={vendor.id} vendorName={vendor.businessName} />
            {waUrl && (
              <Button variant="outline" className="touch-target" asChild>
                <a href={waUrl} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
              </Button>
            )}
            {vendor.phone && (
              <Button variant="outline" className="touch-target" asChild><a href={`tel:${vendor.phone}`}><Phone className="h-4 w-4" /> Call</a></Button>
            )}
            {vendor.email && (
              <Button variant="outline" className="touch-target" asChild><a href={`mailto:${vendor.email}`}><Mail className="h-4 w-4" /> Email</a></Button>
            )}
            <Button variant="ghost" size="sm" className="touch-target" onClick={toggleSave}>
              <Heart className={`h-4 w-4 ${saved ? "fill-red-500 text-red-500" : ""}`} /> Save
            </Button>
            {saveMessage ? <p className="text-xs text-red-600 mt-1">{saveMessage}</p> : null}
          </div>
        </div>

        {about && (
          <section className="mt-6 bg-white rounded-2xl border p-6">
            <h2 className="font-display text-lg font-bold mb-3">About</h2>
            <p className="text-slate-600 leading-relaxed whitespace-pre-line">{about}</p>
          </section>
        )}

        {serviceTotal > 0 ? (
          <section className="mt-6 bg-white rounded-2xl border p-6 min-w-0">
            <h2 className="font-display text-lg font-bold mb-4">Services</h2>
            {services.length === 0 ? (
              <p className="text-sm text-slate-500">No services on this page.</p>
            ) : (
              <div>
                {services.map((service) => (
                  <div key={service.id} className="stack-mobile py-2 border-b last:border-0">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{service.name}</p>
                      {service.description ? <p className="text-xs text-slate-500 break-words">{service.description}</p> : null}
                    </div>
                    {service.priceFrom != null && service.priceFrom !== "" ? (
                      <p className="font-semibold text-[#0B8A83] shrink-0">
                        {formatCurrency(Number(service.priceFrom), service.currency || "GHS")}
                        {service.priceTo != null && service.priceTo !== ""
                          ? ` to ${formatCurrency(Number(service.priceTo), service.currency || "GHS")}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
            {serviceError ? <p className="mt-2 text-sm text-amber-800">{serviceError}</p> : null}
            {servicePages > 1 ? (
              <p className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {servicePage} of {servicePages}
                </span>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={servicePage <= 1}
                  onClick={() => void loadServices(servicePage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={servicePage >= servicePages}
                  onClick={() => void loadServices(servicePage + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
          </section>
        ) : null}

        {rateCardTotal > 0 ? (
          <section className="mt-6 bg-white rounded-2xl border p-6 min-w-0">
            <h2 className="font-display text-lg font-bold mb-4">Rate Card</h2>
            {rateCards.length === 0 ? (
              <p className="text-sm text-slate-500">No prices on this page.</p>
            ) : (
              <div>
                {rateCards.map((rate) => (
                  <div key={rate.id ?? rate.serviceName} className="stack-mobile py-2 border-b last:border-0">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{rate.serviceName}</p>
                      {rate.description ? <p className="text-xs text-slate-500 break-words">{rate.description}</p> : null}
                    </div>
                    <p className="font-semibold text-[#0B8A83] shrink-0">
                      {formatCurrency(Number(rate.priceMin))}
                      {rate.priceMax ? ` to ${formatCurrency(Number(rate.priceMax))}` : "+"}
                    </p>
                  </div>
                ))}
              </div>
            )}
            {rateCardError ? <p className="mt-2 text-sm text-amber-800">{rateCardError}</p> : null}
            {rateCardPages > 1 ? (
              <p className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {rateCardPage} of {rateCardPages}
                </span>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={rateCardPage <= 1}
                  onClick={() => void loadRateCards(rateCardPage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={rateCardPage >= rateCardPages}
                  onClick={() => void loadRateCards(rateCardPage + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
          </section>
        ) : null}

        {portfolioTotal > 0 ? (
          <section className="mt-6 bg-white rounded-2xl border p-6 min-w-0">
            <h2 className="font-display text-lg font-bold mb-4">Portfolio</h2>
            {portfolio.length === 0 ? (
              <p className="text-sm text-slate-500">No portfolio photos on this page.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {portfolio.map((m) => (
                  <div key={m.id} className="aspect-square rounded-xl overflow-hidden bg-slate-100 min-w-0">
                    <UploadedMedia
                      src={m.url}
                      alt={m.caption ?? ""}
                      className="w-full h-full object-cover"
                      video={m.type === "video"}
                      controls={m.type === "video"}
                      autoPlay={false}
                    />
                  </div>
                ))}
              </div>
            )}
            {portfolioError ? <p className="mt-2 text-sm text-amber-800">{portfolioError}</p> : null}
            {portfolioPages > 1 ? (
              <div className="mt-3 flex items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Page {portfolioPage} of {portfolioPages}
                </p>
                <div className="flex gap-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={portfolioPage <= 1}
                    onClick={() => void loadPortfolio(portfolioPage - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={portfolioPage >= portfolioPages}
                    onClick={() => void loadPortfolio(portfolioPage + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {vendor.socialLinks && vendor.socialLinks.length > 0 && (
          <section className="mt-6 bg-white rounded-2xl border p-6">
            <h2 className="font-display text-lg font-bold mb-3">Connect</h2>
            <div className="flex flex-wrap gap-2">
              {vendor.socialLinks.map((s) => (
                <Button key={s.platform} variant="outline" size="sm" className="touch-target" asChild>
                  <a href={s.url} target="_blank" rel="noopener noreferrer">
                    <Globe className="h-3.5 w-3.5" /> {s.platform}
                    <ExternalLink className="h-3 w-3 ml-1" />
                  </a>
                </Button>
              ))}
            </div>
          </section>
        )}

        {eventTotal > 0 ? (
          <section className="mt-6 bg-white rounded-2xl border p-6 min-w-0">
            <h2 className="font-display text-lg font-bold mb-4">Events</h2>
            {events.length === 0 ? (
              <p className="text-sm text-slate-500">No events on this page.</p>
            ) : (
              <div className="space-y-4">
                {events.map((event) => {
                  const detail = [event.eventType, event.location, event.eventYear != null ? String(event.eventYear) : null]
                    .filter(Boolean)
                    .join(" · ");
                  return (
                    <div key={event.id ?? event.eventTitle} className="border-b pb-4 last:border-0 min-w-0">
                      <p className="font-medium break-words">{event.eventTitle}</p>
                      {detail ? <p className="text-xs text-slate-500 break-words">{detail}</p> : null}
                      {event.roleProvided ? <p className="text-xs text-slate-500 break-words">{event.roleProvided}</p> : null}
                      {event.testimonial ? <p className="text-sm text-slate-600 mt-1 break-words">{event.testimonial}</p> : null}
                    </div>
                  );
                })}
              </div>
            )}
            {eventError ? <p className="mt-2 text-sm text-amber-800">{eventError}</p> : null}
            {eventPages > 1 ? (
              <p className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {eventPage} of {eventPages}
                </span>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={eventPage <= 1}
                  onClick={() => void loadEvents(eventPage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={eventPage >= eventPages}
                  onClick={() => void loadEvents(eventPage + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
          </section>
        ) : null}

        {reviewTotal > 0 ? (
          <section className="mt-6 bg-white rounded-2xl border p-6 min-w-0">
            <h2 className="font-display text-lg font-bold mb-4">Reviews</h2>
            {reviews.length === 0 ? (
              <p className="text-sm text-slate-500">No reviews on this page.</p>
            ) : (
              <div className="space-y-4">
                {reviews.map((review, index) => (
                  <div key={review.id ?? `${review.user.name}-${index}`} className="border-b pb-4 last:border-0 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Star className="h-3.5 w-3.5 text-[#D4A63A] fill-[#D4A63A] shrink-0" />
                      <span className="text-sm font-medium">{review.rating}/5</span>
                      <span className="text-xs text-slate-400 truncate">· {review.user.name}</span>
                    </div>
                    {review.comment ? <p className="text-sm text-slate-600 mt-1 break-words">{review.comment}</p> : null}
                  </div>
                ))}
              </div>
            )}
            {reviewError ? <p className="mt-2 text-sm text-amber-800">{reviewError}</p> : null}
            {reviewPages > 1 ? (
              <p className="mt-4 flex items-center gap-3 text-xs text-slate-500">
                <span>
                  Page {reviewPage} of {reviewPages}
                </span>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={reviewPage <= 1}
                  onClick={() => void loadReviews(reviewPage - 1)}
                >
                  Previous
                </button>
                <button
                  type="button"
                  className="font-semibold text-[#0B8A83] disabled:opacity-40"
                  disabled={reviewPage >= reviewPages}
                  onClick={() => void loadReviews(reviewPage + 1)}
                >
                  Next
                </button>
              </p>
            ) : null}
          </section>
        ) : null}

        <div className="mt-8 text-center space-y-2">
          <Link href="/marketplace" className="text-sm text-[#0B8A83] hover:underline">← Back to Marketplace</Link>
          <AgiFooter />
        </div>
      </div>
    </div>
  );
}
