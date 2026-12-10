"use client";

import { YOU_HUB_LINKS } from "@/lib/ecosystem/shell-catalog";
import { SURFACE_ICON } from "@/lib/icons/registry";
import { ServiceTile } from "@/components/icons/service-tile";

export function YouHubShortcuts() {
  return (
    <section aria-label="Your account shortcuts" className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Your account</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          CeleYou identity, wallet, messaging and privacy — existing products, one place to open them.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {YOU_HUB_LINKS.map((link) => (
          <ServiceTile
            key={link.id}
            iconId={SURFACE_ICON[link.id] ?? "nav-you"}
            href={link.webPath}
            label={link.title}
            description={link.description}
            availability={
              link.id === "celepay" || link.id === "celewallet"
                ? "restricted"
                : link.id === "celepocket"
                  ? "preview"
                  : "available"
            }
            availabilityLabel={
              link.id === "celepay"
                ? "Gated — open for status"
                : link.id === "celewallet"
                  ? "Restricted"
                  : link.id === "celepocket"
                    ? "Preview"
                    : undefined
            }
          />
        ))}
      </div>
    </section>
  );
}
