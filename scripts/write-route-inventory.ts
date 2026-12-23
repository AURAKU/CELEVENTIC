import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { discoverApplicationRoutes, routeInventorySummary } from "@/quality/discover-routes";

const appDir = join(process.cwd(), "src/app");
const routes = discoverApplicationRoutes(appDir);
const document = {
  acceptance: "inventory_only",
  note: "Discovery from src/app. A row is not a passed test. Acceptance stays not_verified until a purpose check is recorded.",
  summary: routeInventorySummary(routes),
  routes,
};

writeFileSync(
  join(process.cwd(), "src/quality/route-inventory.json"),
  `${JSON.stringify(document, null, 2)}\n`
);
console.log(JSON.stringify(document.summary));
