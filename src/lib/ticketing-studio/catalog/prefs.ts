const PREFS_KEY = "celeventic-ticket-studio-template-prefs";
const RECENT_LIMIT = 8;

export interface TemplatePrefs {
  favorites: string[];
  recent: string[];
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function clean(ids: unknown, allowed: Set<string>): string[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const next: string[] = [];
  for (const id of ids) {
    if (typeof id !== "string" || !allowed.has(id) || seen.has(id)) continue;
    seen.add(id);
    next.push(id);
  }
  return next;
}

export function readTemplatePrefs(storage: StorageLike | null, allowedIds: string[]): TemplatePrefs {
  const allowed = new Set(allowedIds);
  if (!storage) return { favorites: [], recent: [] };
  try {
    const raw = storage.getItem(PREFS_KEY);
    if (!raw) return { favorites: [], recent: [] };
    const parsed = JSON.parse(raw) as Partial<TemplatePrefs>;
    return {
      favorites: clean(parsed.favorites, allowed),
      recent: clean(parsed.recent, allowed).slice(0, RECENT_LIMIT),
    };
  } catch {
    return { favorites: [], recent: [] };
  }
}

export function writeTemplatePrefs(storage: StorageLike, prefs: TemplatePrefs, allowedIds: string[]): TemplatePrefs {
  const allowed = new Set(allowedIds);
  const next = {
    favorites: clean(prefs.favorites, allowed),
    recent: clean(prefs.recent, allowed).slice(0, RECENT_LIMIT),
  };
  storage.setItem(PREFS_KEY, JSON.stringify(next));
  return next;
}

export function toggleFavorite(prefs: TemplatePrefs, id: string): TemplatePrefs {
  const favorites = prefs.favorites.includes(id) ? prefs.favorites.filter((item) => item !== id) : [...prefs.favorites, id];
  return { ...prefs, favorites };
}

export function rememberTemplate(prefs: TemplatePrefs, id: string): TemplatePrefs {
  return { ...prefs, recent: [id, ...prefs.recent.filter((item) => item !== id)].slice(0, RECENT_LIMIT) };
}

export { PREFS_KEY };
