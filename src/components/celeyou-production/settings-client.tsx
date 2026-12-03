"use client";

import { Settings, ShieldCheck } from "lucide-react";
import { ProductionHubShell } from "./production-hub-shell";

export function ProductionSettingsClient(props: {
  simulatorEnabled: boolean;
  publicHost: string;
  nodeEnv: string;
  desktopSigningConfigured: boolean;
}) {
  return (
    <ProductionHubShell
      title="Production Hub Settings & Safety Gates"
      subtitle="Runtime safety policies, permanent destination rules, simulator isolation, and release readiness indicators."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Settings className="h-4 w-4 text-[#0B8A83]" />
            Runtime Policy Configuration
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span className="text-slate-600">Environment</span>
            <strong className="font-mono">{props.nodeEnv}</strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span className="text-slate-600">Approved Physical NFC Host</span>
            <strong className="font-mono">{props.publicHost}/n/&#123;publicToken&#125;</strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span className="text-slate-600">Standard ID-1 Card Spec</span>
            <strong>85.60 × 53.98 mm (R 3.18 mm)</strong>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-600">Workstation Command TTL</span>
            <strong>180 seconds (HMAC-SHA256 + Single-Use Nonce)</strong>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-[#0B8A83]" />
            Deployment &amp; Hardware Safety Gates
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span className="text-slate-600">Simulator Mode</span>
            <strong>
              {props.simulatorEnabled
                ? "Available in Non-Production Only (Labeled SIMULATED)"
                : "DISABLED IN PRODUCTION"}
            </strong>
          </div>
          <div className="flex justify-between border-b border-slate-100 py-1.5">
            <span className="text-slate-600">macOS/Windows Desktop Signing</span>
            <strong className={props.desktopSigningConfigured ? "text-emerald-700" : "text-amber-700"}>
              {props.desktopSigningConfigured
                ? "Configured"
                : "BLOCKED (Developer ID / EV Certificate Pending)"}
            </strong>
          </div>
          <div className="flex justify-between py-1.5">
            <span className="text-slate-600">Cache-Control on /n/*</span>
            <strong className="font-mono">private, no-store, max-age=0</strong>
          </div>
        </div>
      </div>
    </ProductionHubShell>
  );
}
