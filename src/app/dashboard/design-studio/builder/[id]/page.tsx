"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TemplateBuilder } from "@/components/template-engine/template-builder";
import { createWeddingLuxuryTemplate } from "@/lib/default-template-schemas";
import type { TemplateSchema, TemplateBlock } from "@/types/template-engine";
import { ArrowLeft } from "lucide-react";
import { useLocale } from "@/components/i18n/locale-provider";
import { PublisherPricingPanel } from "@/components/creators/publisher-pricing-panel";
import { HelpLink } from "@/components/layout/help-link";

export default function TemplateBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const { t } = useLocale();
  const [schema, setSchema] = useState<TemplateSchema | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string[]>([]);
  const [rightsConfirmed, setRightsConfirmed] = useState(false);

  useEffect(() => {
    if (id === "new") {
      setSchema(createWeddingLuxuryTemplate());
      return;
    }
    fetch(`/api/design-templates/${id}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          const row = d.data;
          setSchema({
            name: row.name,
            category: row.category,
            style: row.style,
            productType: row.productType,
            canvas: row.canvas,
            blocks: row.blocks as TemplateBlock[],
            colorPalette: row.colorPalette,
            fontPairing: row.fontPairing,
            variables: row.variables,
          });
        }
      });
  }, [id]);

  async function handleSave(updated: TemplateSchema) {
    setSaving(true);
    if (id === "new") {
      const res = await fetch("/api/design-templates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ schema: updated }) });
      const d = await res.json();
      if (res.ok && d.data?.id) window.location.href = `/dashboard/design-studio/builder/${d.data.id}`;
    } else {
      await fetch(`/api/design-templates/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: updated.name, blocks: updated.blocks, canvas: updated.canvas, colorPalette: updated.colorPalette, fontPairing: updated.fontPairing }) });
    }
    setSaving(false);
  }

  async function handleDuplicate() {
    if (id === "new") return;
    const res = await fetch(`/api/design-templates/${id}/duplicate`, { method: "POST" });
    const d = await res.json();
    if (res.ok && d.data?.id) window.location.href = `/dashboard/design-studio/builder/${d.data.id}`;
  }

  async function handleValidate() {
    if (id === "new") return;
    const res = await fetch(`/api/creators/templates/${id}/validate`, { method: "POST" });
    const d = await res.json();
    const issues = (d.data?.issues ?? d.issues ?? []).map((issue: { message: string }) => issue.message);
    setFeedback(issues.length ? issues : [t("creators.validate")]);
  }

  async function handleSubmit() {
    if (id === "new") return;
    const res = await fetch(`/api/creators/templates/${id}/submit`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rightsConfirmed }),
    });
    const d = await res.json();
    const issues = (d.issues ?? []).map((issue: { message: string }) => issue.message);
    setFeedback(issues.length ? issues : [d.error || t("creators.submit_for_review")]);
  }

  if (!schema) return <p className="text-center py-12 text-slate-500">{t("common.loading")}</p>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Button variant="ghost" size="icon" asChild><Link href="/dashboard/design-studio"><ArrowLeft className="h-4 w-4" /></Link></Button>
        <h1 className="text-2xl font-bold">{t("creators.builder_title")}</h1>
        {id !== "new" ? (
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={rightsConfirmed} onChange={(e) => setRightsConfirmed(e.target.checked)} />
              {t("creators.rights_confirm")}
            </label>
            <Button size="sm" variant="outline" onClick={handleValidate}>{t("creators.validate")}</Button>
            <Button size="sm" onClick={handleSubmit}>{t("creators.submit_for_review")}</Button>
          </div>
        ) : null}
      </div>
      {feedback.length > 0 ? (
        <ul className="text-sm text-amber-900 bg-amber-50 rounded-lg p-3 space-y-1">
          {feedback.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      {id !== "new" ? (
        <div className="space-y-2">
          <PublisherPricingPanel templateId={id} />
          <HelpLink href="/guide/celeventic-creators" />
        </div>
      ) : null}
      <TemplateBuilder initialSchema={schema} onSave={handleSave} onDuplicate={id !== "new" ? handleDuplicate : undefined} saving={saving} />
    </div>
  );
}
