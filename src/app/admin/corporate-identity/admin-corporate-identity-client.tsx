"use client";

import { useCallback, useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import type {
  CorporateIdentityDocument,
  CorporateLeadershipProfile,
  CorporateProfessionalLink,
  CorporateSocialLink,
  LocalizedCorporateText,
} from "@/lib/corporate-identity/types";

type Props = { isSuperAdmin: boolean };

function newLinkId() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID().slice(0, 12)
    : `lnk-${Date.now()}`;
}

export function AdminCorporateIdentityClient({ isSuperAdmin }: Props) {
  const [doc, setDoc] = useState<CorporateIdentityDocument | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/corporate-identity");
    const json = await res.json();
    if (json.success) setDoc(json.data);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const founder = doc?.leadership.find((p) => p.id === doc.founderProfileId) ?? doc?.leadership[0];

  async function savePatch(patch: Partial<CorporateIdentityDocument>) {
    setSaving(true);
    setMessage(null);
    const res = await fetch("/api/admin/corporate-identity", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
    const json = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMessage(json.error ?? "Save failed");
      return;
    }
    setDoc(json.data);
    setMessage("Saved.");
  }

  function updateFounder(updater: (profile: CorporateLeadershipProfile) => CorporateLeadershipProfile) {
    if (!doc || !founder) return;
    const leadership = doc.leadership.map((p) => (p.id === founder.id ? updater(p) : p));
    void savePatch({ leadership });
  }

  async function uploadPortrait(file: File) {
    if (!founder) return;
    const form = new FormData();
    form.set("file", file);
    form.set("profileId", founder.id);
    form.set("purpose", "portrait");
    const res = await fetch("/api/admin/corporate-identity", { method: "POST", body: form });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error ?? "Upload failed");
      return;
    }
    void load();
    setMessage("Portrait uploaded.");
  }

  async function uploadPress(kind: "press-primary" | "press-icon", file: File) {
    const form = new FormData();
    form.set("file", file);
    form.set("purpose", kind);
    const res = await fetch("/api/admin/corporate-identity", { method: "POST", body: form });
    const json = await res.json();
    if (!res.ok) {
      setMessage(json.error ?? "Upload failed");
      return;
    }
    void load();
    setMessage("Brand asset uploaded.");
  }

  if (!doc || !founder) {
    return <p className="text-sm text-slate-600">Loading corporate identity…</p>;
  }

  return (
    <div className="space-y-6">
      {message ? <p className="text-sm text-slate-700">{message}</p> : null}
      {saving ? <p className="text-xs text-slate-500">Saving…</p> : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Honesty & confirmation flags</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <p className="text-slate-600">
            Public pages and JSON-LD only assert parent ownership and formal appointments (including Group CEO
            titles) after super-admin confirmation. Never enable without legal evidence on file.
          </p>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="font-medium text-slate-800">Legal parent relationship confirmed</label>
            <Switch
              checked={doc.confirmation.legalRelationshipConfirmed}
              disabled={!isSuperAdmin || saving}
              onCheckedChange={(checked) =>
                void savePatch({ confirmation: { legalRelationshipConfirmed: checked } })
              }
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="font-medium text-slate-800">Founder / executive appointments confirmed</label>
            <Switch
              checked={doc.confirmation.founderAppointmentsConfirmed}
              disabled={!isSuperAdmin || saving}
              onCheckedChange={(checked) =>
                void savePatch({ confirmation: { founderAppointmentsConfirmed: checked } })
              }
            />
          </div>
          {!isSuperAdmin ? (
            <Badge variant="secondary">Only SUPER_ADMIN can toggle confirmation flags</Badge>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Celeventic company copy (public About)</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <LocalizedField
            label="Mission"
            value={doc.celeventic.mission}
            onSave={(mission) => void savePatch({ celeventic: { ...doc.celeventic, mission } })}
          />
          <LocalizedField
            label="Vision"
            value={doc.celeventic.vision}
            onSave={(vision) => void savePatch({ celeventic: { ...doc.celeventic, vision } })}
          />
          <LocalizedField
            label="Services overview (markdown list OK)"
            value={doc.celeventic.servicesOverview}
            rows={8}
            onSave={(servicesOverview) =>
              void savePatch({ celeventic: { ...doc.celeventic, servicesOverview } })
            }
          />
          <LocalizedField
            label="Corporate background"
            value={doc.celeventic.corporateBackground}
            rows={6}
            onSave={(corporateBackground) =>
              void savePatch({ celeventic: { ...doc.celeventic, corporateBackground } })
            }
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Proposed parent company (draft — not public ownership claim)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div>
            <Label>Legal name</Label>
            <Input
              defaultValue={doc.parentCompany.proposedLegalName}
              onBlur={(e) =>
                void savePatch({
                  parentCompany: { ...doc.parentCompany, proposedLegalName: e.target.value },
                })
              }
            />
          </div>
          <div>
            <Label>Short name</Label>
            <Input
              defaultValue={doc.parentCompany.proposedShortName}
              onBlur={(e) =>
                void savePatch({
                  parentCompany: { ...doc.parentCompany, proposedShortName: e.target.value },
                })
              }
            />
          </div>
          <div className="sm:col-span-2">
            <Label>Public website (https only — used in JSON-LD when relationship confirmed)</Label>
            <Input
              defaultValue={doc.parentCompany.proposedPublicWebsiteUrl ?? ""}
              placeholder="https://"
              onBlur={(e) => {
                const v = e.target.value.trim();
                void savePatch({
                  parentCompany: {
                    ...doc.parentCompany,
                    proposedPublicWebsiteUrl: v.startsWith("https://") ? v : null,
                  },
                });
              }}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Founder — {founder.fullName}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <LocalizedField
            label="Role title (proposed until appointments confirmed)"
            value={founder.roleTitle}
            onSave={(roleTitle) => updateFounder((p) => ({ ...p, roleTitle }))}
          />
          <LocalizedField
            label="Biography (no private addresses, phones, or IDs)"
            value={founder.biography}
            rows={8}
            onSave={(biography) => updateFounder((p) => ({ ...p, biography }))}
          />
          <div>
            <Label>Portrait (upload-first — no URL-only field)</Label>
            <Input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void uploadPortrait(f);
              }}
            />
            {founder.portraitMediaUrl ? (
              <p className="mt-2 text-xs text-slate-500">Current: {founder.portraitMediaUrl}</p>
            ) : null}
          </div>

          <ProfessionalLinksEditor
            links={founder.professionalLinks}
            onChange={(professionalLinks) => updateFounder((p) => ({ ...p, professionalLinks }))}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Official social profiles (Organization sameAs)</CardTitle>
        </CardHeader>
        <CardContent>
          <SocialLinksEditor
            links={doc.officialSocialLinks}
            onChange={(officialSocialLinks) => void savePatch({ officialSocialLinks })}
          />
          <p className="mt-3 text-xs text-slate-500">
            Only links marked verified appear on public pages and in JSON-LD. Do not add personal profiles unless
            they are official company channels.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Press kit copy & assets</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <LocalizedField
            label="Short description"
            value={doc.pressKit.shortDescription}
            rows={4}
            onSave={(shortDescription) => void savePatch({ pressKit: { ...doc.pressKit, shortDescription } })}
          />
          <LocalizedField
            label="Long description"
            value={doc.pressKit.longDescription}
            rows={6}
            onSave={(longDescription) => void savePatch({ pressKit: { ...doc.pressKit, longDescription } })}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <PressAssetUpload label="Primary logo upload" purpose="press-primary" onPick={uploadPress} />
            <PressAssetUpload label="Icon logo upload" purpose="press-icon" onPick={uploadPress} />
          </div>
          <p className="text-xs text-slate-500">
            Primary: {doc.pressKit.primaryLogoPath} · Icon: {doc.pressKit.iconLogoPath}
          </p>
          <motionPressEmail
            value={doc.pressKit.mediaContactEmail ?? ""}
            onBlur={(email) => void savePatch({ pressKit: { ...doc.pressKit, mediaContactEmail: email || null } })}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recent audit (file-backed)</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-xs text-slate-600">
            {doc.auditTrail.length === 0 ? (
              <li>No edits recorded yet.</li>
            ) : (
              doc.auditTrail
                .slice()
                .reverse()
                .slice(0, 15)
                .map((row, i) => (
                  <li key={`${row.at}-${i}`}>
                    {row.at} — {row.summary}
                  </li>
                ))
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function LocalizedField({
  label,
  value,
  rows = 4,
  onSave,
}: {
  label: string;
  value: LocalizedCorporateText;
  rows?: number;
  onSave: (next: LocalizedCorporateText) => void;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);

  return (
    <div className="space-y-3 rounded-lg border border-slate-100 p-3">
      <p className="text-sm font-medium text-slate-800">{label}</p>
      {(["en", "fr", "zh"] as const).map((loc) => (
        <div key={loc}>
          <Label className="text-xs uppercase text-slate-500">{loc}</Label>
          <Textarea
            rows={rows}
            value={draft[loc]}
            onChange={(e) => setDraft({ ...draft, [loc]: e.target.value })}
          />
        </div>
      ))}
      <Button type="button" size="sm" variant="secondary" onClick={() => onSave(draft)}>
        Save {label}
      </Button>
    </div>
  );
}

function ProfessionalLinksEditor({
  links,
  onChange,
}: {
  links: CorporateProfessionalLink[];
  onChange: (links: CorporateProfessionalLink[]) => void;
}) {
  return (
    <div className="space-y-3">
      <p className="text-sm font-medium text-slate-800">Professional links (https, verified = public)</p>
      {links.map((link, index) => (
        <div key={link.id} className="grid gap-2 rounded-lg border border-slate-100 p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <Input
            placeholder="Label"
            defaultValue={link.label}
            onBlur={(e) => {
              const next = [...links];
              next[index] = { ...link, label: e.target.value };
              onChange(next);
            }}
          />
          <Input
            placeholder="https://"
            defaultValue={link.url}
            onBlur={(e) => {
              const next = [...links];
              next[index] = { ...link, url: e.target.value.trim() };
              onChange(next);
            }}
          />
          <label className="flex items-center gap-2 text-xs">
            <Switch
              checked={link.verified}
              onCheckedChange={(verified) => {
                const next = [...links];
                next[index] = { ...link, verified };
                onChange(next);
              }}
            />
            Verified
          </label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange(links.filter((l) => l.id !== link.id))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() =>
          onChange([
            ...links,
            { id: newLinkId(), label: "LinkedIn", url: "https://", verified: false },
          ])
        }
      >
        Add professional link
      </Button>
    </div>
  );
}

function SocialLinksEditor({
  links,
  onChange,
}: {
  links: CorporateSocialLink[];
  onChange: (links: CorporateSocialLink[]) => void;
}) {
  return (
    <div className="space-y-3">
      {links.map((link, index) => (
        <div key={link.id} className="grid gap-2 rounded-lg border border-slate-100 p-3 sm:grid-cols-[1fr_1fr_auto_auto]">
          <Input
            placeholder="Platform"
            defaultValue={link.platform}
            onBlur={(e) => {
              const next = [...links];
              next[index] = { ...link, platform: e.target.value };
              onChange(next);
            }}
          />
          <Input
            placeholder="https://"
            defaultValue={link.url}
            onBlur={(e) => {
              const next = [...links];
              next[index] = { ...link, url: e.target.value.trim() };
              onChange(next);
            }}
          />
          <label className="flex items-center gap-2 text-xs">
            <Switch
              checked={link.verified}
              onCheckedChange={(verified) => {
                const next = [...links];
                next[index] = { ...link, verified };
                onChange(next);
              }}
            />
            Verified
          </label>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => onChange(links.filter((l) => l.id !== link.id))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        type="button"
        size="sm"
        variant="outline"
        onClick={() =>
          onChange([...links, { id: newLinkId(), platform: "Website", url: "https://", verified: false }])
        }
      >
        Add social profile
      </Button>
    </div>
  );
}

function PressAssetUpload({
  label,
  purpose,
  onPick,
}: {
  label: string;
  purpose: "press-primary" | "press-icon";
  onPick: (kind: "press-primary" | "press-icon", file: File) => void;
}) {
  return (
    <div>
      <Label>{label}</Label>
      <Input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(purpose, f);
        }}
      />
    </div>
  );
}

function motionPressEmail({ value, onBlur }: { value: string; onBlur: (v: string) => void }) {
  return (
    <div>
      <Label>Media contact email (company only — not personal inboxes)</Label>
      <Input defaultValue={value} onBlur={(e) => onBlur(e.target.value.trim())} />
    </div>
  );
}