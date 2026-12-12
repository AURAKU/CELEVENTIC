/** Standard PDF fonts encode WinAnsi. Map common punctuation, then drop the rest. */
export function sanitizePdfText(input: string): string {
  const replaced = input
    .replace(/\u2018|\u2019|\u2032/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ");
  let out = "";
  for (const char of replaced) {
    const code = char.charCodeAt(0);
    if (char === "\n" || char === "\r" || char === "\t") {
      out += char === "\t" ? " " : char;
      continue;
    }
    if (code >= 32 && code <= 126) out += char;
    else out += "?";
  }
  return out;
}

export function parseHexColor(hex: string | undefined): { r: number; g: number; b: number } | null {
  if (!hex) return null;
  const match = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!match) return null;
  const value = Number.parseInt(match[1], 16);
  return {
    r: ((value >> 16) & 255) / 255,
    g: ((value >> 8) & 255) / 255,
    b: (value & 255) / 255,
  };
}
