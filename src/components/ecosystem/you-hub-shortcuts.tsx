"use client";

import Link from "next/link";
import { YOU_HUB_LINKS } from "@/lib/ecosystem/shell-catalog";

export function YouHubShortcuts() {
  return (
    <section aria-label="Your account shortcuts" className="space-y-3">
      <div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">Your account</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          CeleYou identity, wallet, messaging and privacy — existing products, one place to open them.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {YOU_HUB_LINKS.map((link) => (
          <Link
            key={link.id}
            href={link.webPath}
            className="flex min-h-[64px] flex-col justify-center rounded-2xl border border-slate-200 bg-white px-3 py-2.5 transition-colors hover:border-[#0B8A83]/40 hover:bg-teal-50/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B8A83] dark:border-slate-800 dark:bg-slate-950"
          >
            <span className="text-[13px] font-semibold text-slate-900 dark:text-white">{link.title}</span>
            <span className="line-clamp-2 text-[11px] text-slate-600 dark:text-slate-400">{link.description}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
