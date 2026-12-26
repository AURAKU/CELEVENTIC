"use client";

import { useEffect, useState } from "react";
import { useLocale } from "@/components/i18n/locale-provider";

type FooterApi = {
  footerAttribution?: {
    mode: "none" | "independent" | "parent_confirmed";
    parentShortName?: string;
    parentLegalName?: string;
  };
};

export function FooterAttribution() {
  const { t } = useLocale();
  const [attribution, setAttribution] = useState<FooterApi["footerAttribution"] | null>(null);

  useEffect(() => {
    fetch("/api/corporate-identity/public")
      .then((r) => r.json())
      .then((payload: { success?: boolean; data?: FooterApi }) => {
        setAttribution(payload.data?.footerAttribution ?? { mode: "independent" });
      })
      .catch(() => {
        setAttribution({ mode: "independent" });
      });
  }, []);

  if (!attribution || attribution.mode === "none") return null;

  let label: string;
  if (attribution.mode === "parent_confirmed" && attribution.parentLegalName) {
    label = t("footer.parent_attribution_confirmed").replace("{parent}", attribution.parentLegalName);
  } else {
    label = t("footer.independent_product");
  }

  return (
    <p className="mt-4 flex justify-center">
      <span className="inline-flex max-w-xl items-center rounded-full bg-slate-800/60 px-3 py-1 text-center text-xs font-medium tracking-wide text-slate-200 ring-1 ring-white/10">
        {label}
      </span>
    </p>
  );
}