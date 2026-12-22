"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Eye,
  Sparkles,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { PartyAllowanceField } from "./party-allowance-field";
import { GuestResultCard } from "./guest-result-card";
import { suggestAllowance } from "@/lib/guest-search/party-allowance";
import type {
  DuplicateWarning,
  QuickInvitePreview,
  SearchResultCard,
} from "@/lib/guest-search/types";
import { getClientAppUrl, isLocalHost, sanitizePublicUrl } from "@/lib/app-url";
import { copyText } from "@/lib/clipboard";
import { useLocale } from "@/components/i18n/locale-provider";
import {
  localizeAllowanceHint,
  localizeDescribeAllowance,
  localizePartyTypeLabel,
} from "@/lib/guest-search/guest-crm-i18n";

/** Absolute invite URL safe for copy/WhatsApp/email, never localhost on live. */
function publicInviteUrl(url: string): string {
  const base = getClientAppUrl();
  if (isLocalHost(url) && !isLocalHost(base)) return sanitizePublicUrl(url, base);
  return url;
}

/**
 * Add Guest. One create path for the whole CRM.
 *
 * Creates a personalised invitation (link, entry pass, place card). Name is
 * the only required field; allowance is suggested from the typed name.
 */

interface QuickCreateCardProps {
  eventId: string | null;
  onCreated: (card: SearchResultCard) => void;
  onChanged: (card: SearchResultCard) => void;
}

const PREVIEW_DEBOUNCE_MS = 350;

export function QuickCreateCard({ eventId, onCreated, onChanged }: QuickCreateCardProps) {
  const { t } = useLocale();
  const [name, setName] = useState("");
  const [partySize, setPartySize] = useState(1);
  const [allowanceTouched, setAllowanceTouched] = useState(false);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");

  const [preview, setPreview] = useState<QuickInvitePreview | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [duplicates, setDuplicates] = useState<DuplicateWarning[]>([]);
  const [createdCard, setCreatedCard] = useState<SearchResultCard | null>(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [confirmDifferentPerson, setConfirmDifferentPerson] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const nameRef = useRef<HTMLInputElement>(null);
  const suggestion = suggestAllowance(name);

  useEffect(() => {
    if (!allowanceTouched) setPartySize(suggestion.partySize);
  }, [suggestion.partySize, allowanceTouched]);

  useEffect(() => {
    if (!eventId || name.trim().length < 2) {
      setPreview(null);
      setDuplicates([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/invitations/quick/preview", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ eventId, name, partySize, phone, email }),
          signal: controller.signal,
        });
        const json = await res.json();
        if (res.ok) {
          setPreview(json.data as QuickInvitePreview);
          setDuplicates((json.data as QuickInvitePreview).duplicates);
          setConfirmDifferentPerson(false);
        }
      } catch {
        // Aborted / failed preview must not interrupt typing.
      }
    }, PREVIEW_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [eventId, name, partySize, phone, email]);

  const reset = useCallback(() => {
    setName("");
    setPartySize(1);
    setAllowanceTouched(false);
    setPhone("");
    setEmail("");
    setPreview(null);
    setPreviewOpen(false);
    setDuplicates([]);
    setConfirmDifferentPerson(false);
    nameRef.current?.focus();
  }, []);

  async function submit(acknowledgeDuplicates: boolean) {
    if (!eventId) return;
    if (duplicates.length > 0 && !acknowledgeDuplicates) {
      setError(t("dashboard.crm_duplicate_block"));
      return;
    }
    setSubmitting(true);
    setError("");

    try {
      const res = await fetch("/api/invitations/quick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          eventId,
          name,
          partySize,
          phone: phone.trim() || null,
          email: email.trim() || null,
          acknowledgeDuplicates,
        }),
      });
      const json = await res.json();

      if (res.status === 409) {
        setDuplicates(json.duplicates ?? []);
        setConfirmDifferentPerson(false);
        setError(json.error ?? t("dashboard.crm_duplicate_maybe"));
        return;
      }
      if (!res.ok) {
        setError(json.error ?? t("dashboard.crm_create_failed"));
        return;
      }

      const card = json.data.card as SearchResultCard | undefined;
      if (card) {
        setCreatedCard(card);
        onCreated(card);
        const shareUrl = publicInviteUrl(card.inviteUrl);
        const ok = await copyText(shareUrl);
        setLinkCopied(ok);
        if (ok) setTimeout(() => setLinkCopied(false), 2500);
      }
      reset();
    } catch {
      setError(t("dashboard.crm_server_retry"));
    } finally {
      setSubmitting(false);
    }
  }

  const canSubmit =
    Boolean(eventId) &&
    name.trim().length >= 2 &&
    !submitting &&
    (duplicates.length === 0 || confirmDifferentPerson);
  const needsAcknowledgement = duplicates.length > 0 && confirmDifferentPerson;

  return (
    <Card className="min-w-0 overflow-hidden">
      <CardHeader className="px-4 pt-4 sm:px-6 sm:pt-6">
        <CardTitle className="flex items-center gap-2 text-base">
          <UserPlus className="h-4 w-4 shrink-0" /> {t("dashboard.crm_add_guest")}
        </CardTitle>
        <p className="text-xs text-slate-500">
          {t("dashboard.crm_add_lede")}
        </p>
      </CardHeader>

      <CardContent className="space-y-4 px-4 pb-4 sm:px-6 sm:pb-6">
        {createdCard && !createdCard.archivedAt && (
          <div className="space-y-2">
            <p className="flex items-center gap-2 text-sm font-semibold text-brand-800">
              <Check className="h-4 w-4" />
              {t("dashboard.crm_invited_named", { name: createdCard.name })}
              {linkCopied ? ` · ${t("dashboard.crm_link_copied")}` : ""}
            </p>
            <GuestResultCard
              eventId={eventId!}
              card={createdCard}
              onChanged={(next) => {
                setCreatedCard(next.archivedAt ? null : next);
                onChanged(next);
              }}
            />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit(needsAcknowledgement);
          }}
          className="space-y-4"
        >
          <div className="space-y-1">
            <Label htmlFor="quick-name">{t("dashboard.crm_name_required")}</Label>
            <Input
              id="quick-name"
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setConfirmDifferentPerson(false);
              }}
              placeholder={t("dashboard.crm_name_placeholder")}
              autoComplete="off"
              disabled={!eventId}
              required
            />
          </div>

          <PartyAllowanceField
            value={partySize}
            onChange={(next) => {
              setAllowanceTouched(true);
              setPartySize(next);
            }}
            disabled={!eventId}
            hint={localizeAllowanceHint(preview?.hint ?? suggestion.hint, t)}
            needsConfirmation={
              preview ? !preview.allowanceConfirmed : !suggestion.confirmed
            }
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="quick-phone">{t("dashboard.crm_phone_optional")}</Label>
              <Input
                id="quick-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="024 412 3456"
                inputMode="tel"
                autoComplete="off"
                disabled={!eventId}
              />
              {preview?.normalizedPhone && (
                <p className="text-xs text-slate-500">{t("dashboard.crm_phone_saved", { phone: preview.normalizedPhone })}</p>
              )}
              {preview?.phoneWarning && (
                <p className="text-xs text-amber-600">{preview.phoneWarning}</p>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="quick-email">{t("dashboard.crm_email_optional")}</Label>
              <Input
                id="quick-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="kofi@example.com"
                autoComplete="off"
                disabled={!eventId}
              />
              {preview?.emailWarning && (
                <p className="text-xs text-amber-600">{preview.emailWarning}</p>
              )}
            </div>
          </div>

          {duplicates.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertTriangle className="h-4 w-4" /> {t("dashboard.crm_duplicate_title")}
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-amber-700">
                {duplicates.slice(0, 4).map((duplicate) => (
                  <li key={`${duplicate.kind}-${duplicate.id}`}>{duplicate.message}</li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-amber-800">
                {t("dashboard.crm_duplicate_help")}
              </p>
              <label className="mt-3 flex cursor-pointer items-start gap-2 text-xs text-amber-900">
                <input
                  type="checkbox"
                  className="mt-0.5"
                  checked={confirmDifferentPerson}
                  onChange={(e) => setConfirmDifferentPerson(e.target.checked)}
                />
                <span>
                  {t("dashboard.crm_duplicate_confirm")}
                </span>
              </label>
            </div>
          )}

          {previewOpen && preview && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="flex items-center gap-2 font-semibold text-slate-700">
                <Sparkles className="h-3.5 w-3.5" /> {preview.displayName || t("dashboard.crm_none")}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge variant="outline">
                  {localizeDescribeAllowance(preview.partySize, t)}
                </Badge>
                <Badge variant="outline">{localizePartyTypeLabel(preview.partyType, t)}</Badge>
                <Badge variant="outline">{t("dashboard.crm_entry_place")}</Badge>
              </div>
              {preview.memberNames.length > 0 && (
                <p className="mt-2 text-xs text-slate-500">
                  {t("dashboard.crm_party_members", { names: preview.memberNames.join(", ") })}
                </p>
              )}
            </div>
          )}

          {error && <p className="rounded-lg bg-red-50 p-2.5 text-sm text-red-600">{error}</p>}

          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPreviewOpen((open) => !open)}
              disabled={!preview}
            >
              <Eye className="h-4 w-4" /> {previewOpen ? t("dashboard.crm_hide_preview") : t("dashboard.studio_preview")}
            </Button>
            <Button type="submit" disabled={!canSubmit} className="flex-1 sm:flex-none">
              {submitting
                ? t("dashboard.crm_creating")
                : needsAcknowledgement
                  ? t("dashboard.crm_create_separate")
                  : t("dashboard.crm_add_guest_short")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
