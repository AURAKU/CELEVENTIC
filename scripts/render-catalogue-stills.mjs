/**
 * Renders dedicated catalogue stills for templates that had no local hero.
 * These are designed invitation cards, not photographs and not signature publication.
 */
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import sharp from "sharp";

const root = new URL("..", import.meta.url).pathname;

const cards = {
  "arch-green": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#0c2f26"/>
      <path d="M120 1040 C180 620 280 280 450 160 C620 280 720 620 780 1040" fill="none" stroke="#e7d7b1" stroke-width="8"/>
      <path d="M180 1040 C230 700 310 390 450 250 C590 390 670 700 720 1040" fill="none" stroke="#1f6b4a" stroke-width="18"/>
      <path d="M250 980 C300 760 360 520 450 390" fill="none" stroke="#d7e7c8" stroke-width="3"/>
      <circle cx="450" cy="390" r="7" fill="#e7d7b1"/>
      <text x="450" y="560" text-anchor="middle" fill="#f4efe2" font-family="Georgia, serif" font-size="64">The Arch</text>
      <text x="450" y="620" text-anchor="middle" fill="#c9b27a" font-family="Georgia, serif" font-size="22" letter-spacing="8">VINE CATHEDRAL</text>
    </svg>`,
  "floral-garden": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#f7e7ea"/>
      <rect x="48" y="48" width="804" height="1104" fill="none" stroke="#c96b84" stroke-width="3"/>
      <circle cx="140" cy="180" r="36" fill="none" stroke="#d98aa0" stroke-width="4"/>
      <circle cx="760" cy="980" r="48" fill="none" stroke="#e7b7c4" stroke-width="4"/>
      <path d="M120 1040 C220 860 300 900 390 760" fill="none" stroke="#7d9a62" stroke-width="4"/>
      <text x="450" y="560" text-anchor="middle" fill="#7a3148" font-family="Georgia, serif" font-size="62">Garden</text>
      <text x="450" y="630" text-anchor="middle" fill="#a85b73" font-family="Georgia, serif" font-size="22" letter-spacing="6">BLUSH BOTANICAL</text>
    </svg>`,
  "passport-luxe": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#0e3c46"/>
      <rect x="90" y="120" width="720" height="960" rx="18" fill="#123f4a" stroke="#d4b483" stroke-width="6"/>
      <circle cx="450" cy="430" r="92" fill="none" stroke="#d4b483" stroke-width="4"/>
      <text x="450" y="438" text-anchor="middle" fill="#f3e6cf" font-family="ui-monospace, monospace" font-size="28">VISA</text>
      <text x="450" y="620" text-anchor="middle" fill="#f3e6cf" font-family="ui-monospace, monospace" font-size="40" letter-spacing="10">PASSPORT</text>
      <text x="450" y="680" text-anchor="middle" fill="#d4b483" font-family="ui-monospace, monospace" font-size="18" letter-spacing="6">DESTINATION FOLIO</text>
    </svg>`,
  "glass-acrylic": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stop-color="#16343a"/>
          <stop offset="1" stop-color="#8fd0d6"/>
        </linearGradient>
      </defs>
      <rect width="900" height="1200" fill="url(#g)"/>
      <rect x="150" y="220" width="600" height="760" rx="28" fill="rgba(255,255,255,0.16)" stroke="#f4fbff" stroke-width="3"/>
      <text x="450" y="520" text-anchor="middle" fill="#f7ffff" font-family="Georgia, serif" font-size="92">3</text>
      <text x="450" y="600" text-anchor="middle" fill="#e7f7f8" font-family="ui-sans-serif, sans-serif" font-size="24" letter-spacing="8">PREMIERE</text>
    </svg>`,
  "kente-heritage-union": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#1a120c"/>
      <g>
        <rect x="0" y="80" width="900" height="36" fill="#7a1f2b"/>
        <rect x="0" y="124" width="900" height="18" fill="#e0b44a"/>
        <rect x="0" y="150" width="900" height="28" fill="#1f6b45"/>
        <rect x="0" y="980" width="900" height="28" fill="#1f6b45"/>
        <rect x="0" y="1016" width="900" height="18" fill="#e0b44a"/>
        <rect x="0" y="1042" width="900" height="36" fill="#7a1f2b"/>
      </g>
      <text x="450" y="560" text-anchor="middle" fill="#f6edd8" font-family="Georgia, serif" font-size="58">Covenant</text>
      <text x="450" y="620" text-anchor="middle" fill="#e0b44a" font-family="Georgia, serif" font-size="20" letter-spacing="7">WOVEN HERITAGE</text>
    </svg>`,
  "gilded-vows": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#f6f1e6"/>
      <rect x="70" y="80" width="760" height="1040" fill="none" stroke="#b7a06a" stroke-width="2"/>
      <circle cx="450" cy="360" r="54" fill="none" stroke="#8d8f97" stroke-width="6"/>
      <text x="450" y="590" text-anchor="middle" fill="#3d3424" font-family="Georgia, serif" font-size="68">Vows</text>
      <text x="450" y="650" text-anchor="middle" fill="#8a7340" font-family="Georgia, serif" font-size="20" letter-spacing="8">SEALED LETTER</text>
    </svg>`,
  "emerald-promise": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#06281f"/>
      <circle cx="180" cy="160" r="2" fill="#f4efe2"/>
      <circle cx="720" cy="220" r="2" fill="#f4efe2"/>
      <circle cx="640" cy="140" r="1.5" fill="#f4efe2"/>
      <circle cx="450" cy="390" r="46" fill="none" stroke="#d7a08a" stroke-width="5"/>
      <text x="450" y="580" text-anchor="middle" fill="#f4efe2" font-family="Georgia, serif" font-size="58">Promise</text>
      <text x="450" y="640" text-anchor="middle" fill="#d7a08a" font-family="Georgia, serif" font-size="20" letter-spacing="6">STARLIT EMERALD</text>
    </svg>`,
  "kente-court": `
    <svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
      <rect width="900" height="1200" fill="#6b1d2a"/>
      <rect x="54" y="54" width="792" height="1092" fill="none" stroke="#e0b44a" stroke-width="10"/>
      <path d="M450 240 L490 330 L450 300 L410 330 Z" fill="#e0b44a"/>
      <text x="450" y="580" text-anchor="middle" fill="#f8efe0" font-family="Georgia, serif" font-size="64">Court</text>
      <text x="450" y="640" text-anchor="middle" fill="#e0b44a" font-family="Georgia, serif" font-size="20" letter-spacing="8">MAROON AND GOLD</text>
    </svg>`,
};

for (const [slug, svg] of Object.entries(cards)) {
  const file = join(root, "public/demo-media", slug, "hero.jpg");
  mkdirSync(dirname(file), { recursive: true });
  await sharp(Buffer.from(svg)).jpeg({ quality: 86 }).toFile(file);
  const meta = await sharp(file).metadata();
  console.log(slug, meta.width, meta.height, meta.format);
}
