"use client";

import { useEffect } from "react";

const SKIP_CLOSEST =
  "[data-canvas], [data-ticket-canvas], .invite-viewport-root, .celecard-stage, [data-responsive='matrix']";

function labelTables(root: ParentNode) {
  root.querySelectorAll("table").forEach((table) => {
    if (!(table instanceof HTMLTableElement)) return;
    if (table.closest(SKIP_CLOSEST)) return;
    if (table.dataset.responsive === "matrix") return;
    if (table.dataset.responsive === "off") return;

    table.dataset.responsive = table.dataset.responsive || "cards";
    const headers = [...table.querySelectorAll("thead th")].map((th) => th.textContent?.trim() ?? "");
    if (headers.length === 0) return;
    table.querySelectorAll("tbody tr").forEach((row) => {
      [...row.children].forEach((cell, index) => {
        if (!(cell instanceof HTMLElement)) return;
        if (cell.dataset.label) return;
        const label = headers[index];
        if (label) cell.dataset.label = label;
      });
    });
  });
}

function markDialogs(root: ParentNode) {
  root.querySelectorAll("[role='dialog']").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    if (node.dataset.overlay === "preserve") return;
    node.setAttribute("data-overlay-sheet", "");
  });
}

function markChipRows(root: ParentNode) {
  root.querySelectorAll("div,nav,ul").forEach((node) => {
    if (!(node instanceof HTMLElement)) return;
    if (node.closest(SKIP_CLOSEST)) return;
    if (node.dataset.chipRow === "off") return;
    const kids = [...node.children].filter((child) =>
      child.matches("a,button,[role='tab'],[role='button']")
    );
    if (kids.length < 4) return;
    if (node.scrollWidth > node.clientWidth + 8 || node.scrollWidth > window.innerWidth) {
      node.dataset.chipRow = "";
    }
  });
}

/**
 * Applies shared responsive behaviour to existing tables and dialogs
 * without forking every page. Artwork canvases are skipped.
 */
export function ResponsiveEnhancer() {
  useEffect(() => {
    const run = () => {
      labelTables(document);
      markDialogs(document);
      markChipRows(document);
    };
    run();
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);
  return null;
}
