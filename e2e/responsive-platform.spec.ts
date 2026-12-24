import { expect, test, type Page } from "@playwright/test";

const VIEWPORTS = [
  { name: "iphone-se", width: 320, height: 568 },
  { name: "android-compact", width: 360, height: 800 },
  { name: "iphone-8", width: 375, height: 667 },
  { name: "iphone-12", width: 390, height: 844 },
  { name: "pixel-7", width: 393, height: 852 },
  { name: "android-large", width: 412, height: 915 },
  { name: "iphone-14-pro-max", width: 430, height: 932 },
  { name: "ipad-portrait", width: 768, height: 1024 },
  { name: "ipad-air", width: 820, height: 1180 },
  { name: "ipad-landscape", width: 1024, height: 768 },
  { name: "laptop", width: 1280, height: 800 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "full-hd", width: 1920, height: 1080 },
] as const;

const PUBLIC_ROUTES = [
  "/",
  "/discover",
  "/pricing",
  "/shop",
  "/tickets/catalogue",
  "/guide",
  "/legal",
  "/auth/login",
  "/invitations/catalogue",
  "/digital-cards",
  "/marketplace",
  "/templates",
  "/venues",
  "/vendor-pass",
];

async function pageOverflow(page: Page) {
  return page.evaluate(() => {
    const doc = document.documentElement;
    const body = document.body;
    const widthOverflow = Math.max(doc.scrollWidth - doc.clientWidth, body.scrollWidth - body.clientWidth);
    const clippedButtons = [...document.querySelectorAll("button, a.inline-flex, [role='button']")]
      .filter((el) => {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") return false;
        const rect = el.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return false;
        let node: HTMLElement | null = el.parentElement;
        while (node && node !== document.body) {
          const overflowX = window.getComputedStyle(node).overflowX;
          if (overflowX === "auto" || overflowX === "scroll") return false;
          node = node.parentElement;
        }
        return rect.right > window.innerWidth + 2 || rect.left < -2;
      })
      .slice(0, 8)
      .map((el) => ({
        text: (el.textContent || "").trim().slice(0, 40),
        right: Math.round(el.getBoundingClientRect().right),
      }));
    return { widthOverflow, clippedButtons, innerWidth: window.innerWidth };
  });
}

test.describe("platform responsive overflow", () => {
  for (const viewport of VIEWPORTS) {
    test.describe(viewport.name, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      for (const route of PUBLIC_ROUTES) {
        test(`${route}`, async ({ page }) => {
          let response = null;
          for (let attempt = 0; attempt < 3; attempt++) {
            try {
              response = await page.goto(route, { waitUntil: "load", timeout: 30_000 });
              if (response) break;
            } catch {
              if (attempt === 2) throw new Error(`no response for ${route} after retries`);
              await page.waitForTimeout(800);
            }
          }
          expect(response, `no response for ${route}`).toBeTruthy();
          const status = response!.status();
          expect(status, `${route} status ${status}`).toBeLessThan(500);
          await page.evaluate(() => document.fonts?.ready ?? Promise.resolve());
          await page.waitForTimeout(150);
          const result = await pageOverflow(page);
          expect(
            result.widthOverflow,
            `${route} @ ${viewport.name} horizontal overflow ${result.widthOverflow}px`
          ).toBeLessThanOrEqual(1);
          expect(
            result.clippedButtons,
            `${route} @ ${viewport.name} clipped controls ${JSON.stringify(result.clippedButtons)}`
          ).toEqual([]);
        });
      }
    });
  }

  test("browser zoom remains enabled", async ({ page }) => {
    await page.goto("/");
    const meta = page.locator('meta[name="viewport"]');
    const content = (await meta.getAttribute("content")) || "";
    expect(content).not.toMatch(/user-scalable\s*=\s*no/i);
    expect(content).not.toMatch(/maximum-scale\s*=\s*1(\.0)?(\s|,|$)/i);
  });
});
