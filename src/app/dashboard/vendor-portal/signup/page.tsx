"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { VENDOR_TYPES } from "@/lib/vendor-os/constants";
import { localizeVendorSignupType } from "@/lib/dashboard/organizer-chrome-i18n";
import { useLocale } from "@/components/i18n/locale-provider";
import { Store } from "lucide-react";

export default function VendorSignupPage() {
  const router = useRouter();
  const { t } = useLocale();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [form, setForm] = useState({
    businessName: "", ownerName: "", email: "", phone: "", whatsapp: "",
    vendorType: "individual", category: "Photographers", city: "", region: "", bio: "",
    yearsExperience: "", instagram: "", website: "",
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const socialLinks = [
      form.instagram ? { platform: "instagram", url: form.instagram.startsWith("http") ? form.instagram : `https://instagram.com/${form.instagram}` } : null,
      form.website ? { platform: "website", url: form.website.startsWith("http") ? form.website : `https://${form.website}` } : null,
    ].filter(Boolean);

    const res = await fetch("/api/vendor-os/profile", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        yearsExperience: form.yearsExperience ? Number(form.yearsExperience) : undefined,
        socialLinks,
      }),
    });
    const d = await res.json();
    setLoading(false);
    if (res.ok) {
      router.push("/dashboard/vendor-portal");
    } else {
      setError(d.error || t("dashboard.vos_signup_fail"));
    }
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2"><Store className="h-6 w-6 text-[#0B8A83]" /> {t("dashboard.vos_join")}</h1>
        <p className="page-subtitle">{t("dashboard.vos_lede")}</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">{t("dashboard.vos_details")}</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submit} className="space-y-4">
            {error && <p className="text-sm text-red-600">{error}</p>}
            <div><Label>{t("dashboard.vos_name")}</Label><Input value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} required /></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>{t("dashboard.vos_owner")}</Label><Input value={form.ownerName} onChange={(e) => setForm({ ...form, ownerName: e.target.value })} /></div>
              <div>
                <Label>{t("dashboard.vos_type")}</Label>
                <select className="w-full rounded-lg border px-3 py-2 text-sm" value={form.vendorType} onChange={(e) => setForm({ ...form, vendorType: e.target.value })}>
                  {VENDOR_TYPES.map((item) => <option key={item.value} value={item.value}>{localizeVendorSignupType(item.value, item.label, t)}</option>)}
                </select>
              </div>
            </div>
            <div><Label>{t("dashboard.vos_category")}</Label><Input value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required placeholder={t("dashboard.vos_category_ph")} /></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>{t("dashboard.vos_email")}</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
              <div><Label>{t("dashboard.vos_phone")}</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>{t("dashboard.vos_whatsapp")}</Label><Input value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} /></div>
              <div><Label>{t("dashboard.vos_years")}</Label><Input type="number" value={form.yearsExperience} onChange={(e) => setForm({ ...form, yearsExperience: e.target.value })} /></div>
            </div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>{t("dashboard.vos_city")}</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} placeholder="Accra" /></div>
              <div><Label>{t("dashboard.vos_region")}</Label><Input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder={t("dashboard.vos_region_ph")} /></div>
            </div>
            <div><Label>{t("dashboard.vos_bio")}</Label><Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} /></div>
            <div className="grid sm:grid-cols-2 gap-3">
              <div><Label>{t("dashboard.vos_instagram")}</Label><Input value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} placeholder={t("dashboard.vos_instagram_ph")} /></div>
              <div><Label>{t("dashboard.vos_website")}</Label><Input value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
            </div>
            <Button type="submit" className="w-full bg-[#0B8A83]" disabled={loading}>
              {loading ? t("dashboard.vos_creating") : t("dashboard.vos_create")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
