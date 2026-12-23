/**
 * A few catalogue SKUs share a generic reveal component.
 * These slugs keep their own opening without changing the stored experience id,
 * so the publication fingerprint stays the same.
 */
export function catalogueOpeningIdentity(
  experienceId: string,
  catalogSlug?: string | null,
  layoutSlug?: string | null
): "passport" | "kente-court" | "kente-heritage" | "shared" {
  const slug = catalogSlug || layoutSlug;
  if (experienceId === "flip-reveal" && (slug === "passport-luxe" || layoutSlug === "passport-luxe")) {
    return "passport";
  }
  if (experienceId === "pop-reveal" && slug === "kente-court") return "kente-court";
  if (
    experienceId === "swipe-reveal" &&
    (slug === "kente-heritage-union" || layoutSlug === "kente-heritage-union")
  ) {
    return "kente-heritage";
  }
  return "shared";
}

/** These openings are the catalogue promise. Do not put the shared name-seal in front of them. */
export function catalogueOpeningOwnsFirstTap(catalogSlug?: string | null): boolean {
  return (
    catalogSlug === "arch-green" ||
    catalogSlug === "floral-garden" ||
    catalogSlug === "glass-acrylic" ||
    catalogSlug === "kente-heritage-union" ||
    catalogSlug === "passport-luxe" ||
    catalogSlug === "gilded-vows" ||
    catalogSlug === "emerald-promise" ||
    catalogSlug === "kente-court"
  );
}
