const CREATOR_USERNAME_PATTERN = /^[a-z0-9]+(?:[._][a-z0-9]+)*$/;

export const CREATOR_RESERVED_USERNAMES = [
  "admin",
  "celeventic",
  "creators",
  "official",
  "studio",
  "support",
  "www",
] as const;

export function normalizeCreatorUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/\s+/g, "");
}

export function parseCreatorUsername(raw: string): { ok: true; username: string } | { ok: false; reason: string } {
  const username = normalizeCreatorUsername(raw);
  if (username.length < 3 || username.length > 30) {
    return { ok: false, reason: "username_length" };
  }
  if (!CREATOR_USERNAME_PATTERN.test(username)) {
    return { ok: false, reason: "username_format" };
  }
  if ((CREATOR_RESERVED_USERNAMES as readonly string[]).includes(username)) {
    return { ok: false, reason: "username_reserved" };
  }
  return { ok: true, username };
}

export function creatorPublicPath(username: string): string {
  return `/creators/${username}`;
}
