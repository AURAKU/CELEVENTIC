"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useLocale } from "@/components/i18n/locale-provider";
import { SELLER_BUSINESS_CATEGORIES, type SellerBusinessCategory } from "@/lib/sellers/categories";

type Tab = "submissions" | "agreements" | "sales" | "creators" | "complaints" | "sellers" | "reconciliation";

const CATEGORY_KEYS: Record<SellerBusinessCategory, string> = {
  CREATOR_TEMPLATE: "sellers.category_creator_template",
  VENDOR_SERVICE: "sellers.category_vendor_service",
  MERCHANT_PRODUCT: "sellers.category_merchant_product",
  WHOLESALE: "sellers.category_wholesale",
  SERVICE_BOOKING: "sellers.category_service_booking",
  EVENT_TICKET: "sellers.category_event_ticket",
};

export default function AdminCreatorsPage() {
  const { t } = useLocale();
  const [tab, setTab] = useState<Tab>("submissions");
  const [submissions, setSubmissions] = useState<Array<{ id: string; name: string; lifecycleStatus: string; productType: string }>>([]);
  const [agreements, setAgreements] = useState<
    Array<{
      id: string;
      creatorShareBps: number;
      platformShareBps: number;
      isActive: boolean;
      proposedForFounderReview: boolean;
      businessCategory?: string | null;
      productType?: string | null;
      templateId?: string | null;
      creatorUserId?: string | null;
      promotional?: boolean;
      effectiveFrom?: string | Date;
      effectiveTo?: string | Date | null;
    }>
  >([]);
  const [sales, setSales] = useState<Array<{ id: string; grossMinor: number; creatorMinor: number; status: string }>>([]);
  const [complaints, setComplaints] = useState<Array<{ id: string; summary: string; status: string }>>([]);
  const [sellers, setSellers] = useState<{
    creators: Array<{ id: string; displayName: string; userId: string }>;
    vendors: Array<{ id: string; businessName: string; userId: string }>;
    merchants: Array<{ id: string; displayName: string; userId: string }>;
    disputes: Array<{ id: string; status: string; reason: string }>;
  }>({ creators: [], vendors: [], merchants: [], disputes: [] });
  const [notes, setNotes] = useState("");
  const [category, setCategory] = useState<SellerBusinessCategory>("CREATOR_TEMPLATE");

  async function load() {
    const [sub, agr, sale, complaint, seller] = await Promise.all([
      fetch("/api/admin/creators/submissions").then((r) => r.json()),
      fetch("/api/admin/creators/agreements").then((r) => r.json()),
      fetch("/api/admin/creators/sales").then((r) => r.json()),
      fetch("/api/admin/creators/complaints").then((r) => r.json()),
      fetch("/api/admin/sellers").then((r) => r.json()),
    ]);
    if (sub.success) setSubmissions(sub.data.items ?? []);
    if (agr.success) setAgreements(agr.data ?? []);
    if (sale.success) setSales(sale.data.items ?? []);
    if (complaint.success) setComplaints(complaint.data.items ?? []);
    if (seller.success) {
      setSellers({
        creators: seller.data.creators ?? [],
        vendors: seller.data.vendors ?? [],
        merchants: seller.data.merchants ?? [],
        disputes: seller.data.disputes ?? [],
      });
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function review(templateId: string, action: string) {
    await fetch("/api/admin/creators/submissions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ templateId, action, notes }),
    });
    await load();
  }

  async function savePolicy() {
    const templateId = (document.getElementById("policyTemplateId") as HTMLInputElement | null)?.value.trim() || null;
    const creatorUserId = (document.getElementById("policyCreatorUserId") as HTMLInputElement | null)?.value.trim() || null;
    const productType = (document.getElementById("policyProductType") as HTMLInputElement | null)?.value.trim() || null;
    const existing =
      !templateId && !creatorUserId && !productType
        ? agreements.find((row) => row.businessCategory === category && !row.templateId && !row.productType && !row.creatorUserId) ??
          agreements.find((row) => row.id.startsWith("agr_default_"))
        : undefined;
    await fetch("/api/admin/creators/agreements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: existing?.id,
        creatorShareBps: Number((document.getElementById("creatorShare") as HTMLInputElement | null)?.value || 8500),
        platformShareBps: Number((document.getElementById("platformShare") as HTMLInputElement | null)?.value || 1500),
        holdDays: Number((document.getElementById("policyHoldDays") as HTMLInputElement | null)?.value || 7),
        isActive: true,
        proposedForFounderReview: false,
        businessCategory: category,
        templateId,
        creatorUserId,
        productType,
        promotional: (document.getElementById("policyPromotional") as HTMLInputElement | null)?.checked ?? false,
        effectiveFrom: (document.getElementById("policyEffectiveFrom") as HTMLInputElement | null)?.value || undefined,
        effectiveTo: (document.getElementById("policyEffectiveTo") as HTMLInputElement | null)?.value || null,
        minPriceMinor: Number((document.getElementById("policyMinPrice") as HTMLInputElement | null)?.value || 0) || null,
        maxPriceMinor: Number((document.getElementById("policyMaxPrice") as HTMLInputElement | null)?.value || 0) || null,
      }),
    });
    await load();
  }

  async function settleGated() {
    await fetch("/api/admin/sellers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "settle" }),
    });
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">{t("sellers.admin_title")}</h1>
      <p className="text-sm text-slate-500">{t("creators.admin_agreement_note")}</p>
      <div className="flex flex-wrap gap-2">
        {(["submissions", "agreements", "sales", "creators", "complaints", "sellers", "reconciliation"] as const).map((id) => (
          <Button key={id} size="sm" variant={tab === id ? "default" : "outline"} onClick={() => setTab(id)}>
            {id === "agreements"
              ? t("sellers.admin_policies")
              : id === "reconciliation"
                ? t("sellers.admin_reconciliation")
                : id === "sellers"
                  ? t("sellers.admin_eligibility")
                  : id}
          </Button>
        ))}
      </div>
      {tab === "submissions" && (
        <div className="space-y-3">
          <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={t("creators.review_notes")} />
          {submissions.map((row) => (
            <Card key={row.id}>
              <CardContent className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{row.name}</p>
                  <p className="text-xs text-slate-500">{row.productType} · {row.lifecycleStatus}</p>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => review(row.id, "publish")}>{t("creators.admin_publish")}</Button>
                  <Button size="sm" variant="outline" onClick={() => review(row.id, "request_changes")}>{t("creators.admin_changes")}</Button>
                  <Button size="sm" variant="destructive" onClick={() => review(row.id, "reject")}>{t("creators.admin_reject")}</Button>
                  <Button size="sm" variant="outline" onClick={() => review(row.id, "suspend")}>{t("creators.admin_suspend")}</Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {tab === "agreements" && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm text-slate-500">{t("creators.split_explain_gross_net")}</p>
            <select
              className="border rounded-md px-2 py-1 text-sm"
              value={category}
              onChange={(e) => setCategory(e.target.value as SellerBusinessCategory)}
            >
              {SELLER_BUSINESS_CATEGORIES.map((id) => (
                <option key={id} value={id}>
                  {t(CATEGORY_KEYS[id])}
                </option>
              ))}
            </select>
            <p className="text-xs text-slate-500">{t("creators.admin_default_not_law")}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input id="creatorShare" defaultValue="8500" aria-label={t("creators.admin_creator_share_bps")} />
              <Input id="platformShare" defaultValue="1500" aria-label={t("creators.admin_platform_share_bps")} />
              <Input id="policyHoldDays" defaultValue="7" aria-label={t("creators.admin_hold_days")} />
              <Input id="policyTemplateId" placeholder={t("creators.admin_template_id")} />
              <Input id="policyCreatorUserId" placeholder={t("creators.admin_creator_user_id")} />
              <Input id="policyProductType" placeholder={t("creators.admin_product_type")} />
              <Input id="policyEffectiveFrom" type="datetime-local" aria-label={t("creators.admin_effective_from")} />
              <Input id="policyEffectiveTo" type="datetime-local" aria-label={t("creators.admin_effective_to")} />
              <Input id="policyMinPrice" placeholder={t("creators.admin_min_price_minor")} />
              <Input id="policyMaxPrice" placeholder={t("creators.admin_max_price_minor")} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input id="policyPromotional" type="checkbox" />
              {t("creators.admin_promotional")}
            </label>
            <Button onClick={savePolicy}>{t("creators.admin_activate")}</Button>
            {agreements.map((row) => (
              <p key={row.id} className="text-sm">
                {row.businessCategory ?? "global"} · {row.creatorShareBps} / {row.platformShareBps} bps ·{" "}
                {row.isActive ? t("creators.admin_active") : t("creators.admin_inactive")}
                {row.proposedForFounderReview ? ` · ${t("creators.admin_proposed")}` : ""}
                {row.promotional ? ` · ${t("creators.admin_promotional")}` : ""}
                {row.productType ? ` · ${row.productType}` : ""}
                {row.templateId ? ` · ${t("creators.admin_template_exception")}` : ""}
                {row.creatorUserId ? ` · ${t("creators.admin_creator_exception")}` : ""}
              </p>
            ))}
          </CardContent>
        </Card>
      )}
      {tab === "sales" && (
        <div className="space-y-2">
          {sales.map((row) => (
            <p key={row.id} className="text-sm">
              {row.status} · gross {row.grossMinor} · creator {row.creatorMinor}
            </p>
          ))}
        </div>
      )}
      {tab === "complaints" && (
        <div className="space-y-2">
          <p className="text-sm text-slate-500">{t("sellers.admin_disputes")}</p>
          {complaints.map((row) => (
            <p key={row.id} className="text-sm">
              {row.status} · {row.summary}
            </p>
          ))}
          {sellers.disputes.map((row) => (
            <p key={row.id} className="text-sm">
              {row.status} · {row.reason}
            </p>
          ))}
        </div>
      )}
      {tab === "sellers" && (
        <div className="space-y-3">
          <p className="text-sm text-slate-500">{t("sellers.admin_eligibility")}</p>
          {sellers.creators.map((row) => (
            <p key={row.id} className="text-sm">CREATOR · {row.displayName}</p>
          ))}
          {sellers.vendors.map((row) => (
            <p key={row.id} className="text-sm">VENDOR · {row.businessName}</p>
          ))}
          {sellers.merchants.map((row) => (
            <p key={row.id} className="text-sm">MERCHANT · {row.displayName}</p>
          ))}
        </div>
      )}
      {tab === "reconciliation" && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <p className="text-sm">{t("sellers.admin_reconciliation")}</p>
            <p className="text-sm text-slate-500">{t("sellers.admin_settlements_gated")}</p>
            <Button variant="outline" onClick={settleGated}>{t("sellers.admin_settlements_gated")}</Button>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
