/**
 * Quality Guardian route discovery.
 * Reads the Next.js app tree. It does not crawl links and it does not
 * mark any route accepted.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

export type RouteKind = "page" | "handler";
export type RouteSurface =
  | "public"
  | "authenticated-dashboard"
  | "administrative"
  | "vendor"
  | "api"
  | "development";

export interface DiscoveredRoute {
  id: string;
  path: string;
  kind: RouteKind;
  surface: RouteSurface;
  dynamic: boolean;
  methods: string[];
  source: string;
  authExpectation: "public" | "authenticated" | "admin" | "development";
  acceptance: "not_verified";
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"] as const;

function walk(dir: string, files: string[]) {
  for (const entry of readdirSync(dir)) {
    if (entry.startsWith("_") || entry.startsWith("@") || entry === "node_modules") continue;
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      walk(full, files);
      continue;
    }
    if (entry === "page.tsx" || entry === "route.ts") files.push(full);
  }
}

function toPath(appDir: string, file: string): string {
  const rel = relative(appDir, file).replaceAll("\\", "/");
  const parts = rel
    .split("/")
    .slice(0, -1)
    .filter((part) => !(part.startsWith("(") && part.endsWith(")")));
  if (parts.length === 0) return "/";
  return `/${parts.join("/")}`;
}

function surfaceFor(path: string): RouteSurface {
  if (path.startsWith("/admin") || path.startsWith("/api/admin")) return "administrative";
  if (path === "/vendor-pass" || path.startsWith("/vendor-pass/") || path.startsWith("/api/vendor-pass")) {
    return path.startsWith("/api/") ? "api" : "public";
  }
  if (
    path.startsWith("/vendor") ||
    path.startsWith("/api/vendor") ||
    path.startsWith("/dashboard/vendor")
  ) {
    return "vendor";
  }
  if (path.startsWith("/dashboard")) return "authenticated-dashboard";
  if (path.startsWith("/dev")) return "development";
  if (path.startsWith("/api")) return "api";
  return "public";
}

function authFor(surface: RouteSurface): DiscoveredRoute["authExpectation"] {
  if (surface === "administrative") return "admin";
  if (surface === "development") return "development";
  if (surface === "public") return "public";
  return "authenticated";
}

function methodsFor(file: string, kind: RouteKind): string[] {
  if (kind === "page") return ["GET"];
  const source = readFileSync(file, "utf8");
  const found = new Set<string>();
  for (const method of METHODS) {
    const pattern = new RegExp(`export\\s+(?:async\\s+function|function|const)\\s+${method}\\b`);
    if (pattern.test(source)) found.add(method);
  }
  return found.size > 0 ? [...found] : ["GET"];
}

export function discoverApplicationRoutes(appDir: string): DiscoveredRoute[] {
  const files: string[] = [];
  walk(appDir, files);
  return files
    .map((file) => {
      const kind: RouteKind = file.endsWith("page.tsx") ? "page" : "handler";
      const path = toPath(appDir, file);
      const surface = surfaceFor(path);
      const route: DiscoveredRoute = {
        id: `${kind}:${path}`,
        path,
        kind,
        surface,
        dynamic: path.includes("["),
        methods: methodsFor(file, kind),
        source: relative(join(appDir, "..", ".."), file).replaceAll("\\", "/"),
        authExpectation: authFor(surface),
        acceptance: "not_verified",
      };
      return route;
    })
    .sort((a, b) => a.path.localeCompare(b.path) || a.kind.localeCompare(b.kind));
}

export function routeInventorySummary(routes: DiscoveredRoute[]) {
  const summary = {
    total: routes.length,
    pages: routes.filter((route) => route.kind === "page").length,
    handlers: routes.filter((route) => route.kind === "handler").length,
    dynamic: routes.filter((route) => route.dynamic).length,
    verified: routes.filter((route) => route.acceptance !== "not_verified").length,
    bySurface: {} as Record<string, number>,
  };
  for (const route of routes) {
    summary.bySurface[route.surface] = (summary.bySurface[route.surface] ?? 0) + 1;
  }
  return summary;
}
