/**
 * Creative DNA registry for original ticket templates.
 * Recolors are not original designs. Review status is human-gated.
 */

export type CreativeReviewStatus =
  | "draft"
  | "internal-review"
  | "pending-founder-approval"
  | "approved"
  | "rejected"
  | "archived";

export type CreativeDnaRecord = {
  templateId: string;
  artisticConcept: string;
  eventSuitability: string[];
  composition: string;
  typographySystem: string;
  colorPalette: string[];
  artworkDirection: string;
  ticketSilhouette: "portrait-stub" | "landscape-pass" | "compact-badge" | "editorial-cover" | "asymmetric";
  informationHierarchy: string[];
  materialTreatment: string;
  classVariationSystem: string;
  openingExperience: string;
  guestPresentation: string;
  exportTreatment: string;
  inspirationSources: string[];
  assetLicensing: string;
  reviewStatus: CreativeReviewStatus;
  qualityTarget: number;
  similarityNotes?: string;
};

export const ATELIER_CREATIVE_DNA: CreativeDnaRecord[] = [
  {
    templateId: "atelier-headliner-billboard",
    artisticConcept: "Artist-led billboard: performance photography owns the field; nameplate and stub carry admission.",
    eventSuitability: ["Concert", "Nightlife"],
    composition: "Full-bleed photo over editorial nameplate with perforated stub metaphor",
    typographySystem: "Oswald display + Inter meta",
    colorPalette: ["#0c0a12", "#f4efe6", "#ff5c39", "#1a1524"],
    artworkDirection: "Live concert photography, high contrast stage light",
    ticketSilhouette: "portrait-stub",
    informationHierarchy: ["Artist/title", "Venue/date", "Class/seat", "QR"],
    materialTreatment: "Matte night stock with warm orange accent rail",
    classVariationSystem: "atelier-headliner-billboard",
    openingExperience: "Artwork first, QR pin available immediately",
    guestPresentation: "cinematic",
    exportTreatment: "Designed PNG/PDF via TemplateCanvas capture",
    inspirationSources: ["Ryan J. Warner concert tickets", "Live photo posters"],
    assetLicensing: "Unsplash seed photo-1470229722913-7c0e2dbbafd3; replaceable in Studio",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-type-riot",
    artisticConcept: "Experimental typography concert pass — overlapping display type and Bauhaus bars.",
    eventSuitability: ["Concert", "Festival"],
    composition: "Stacked oversized type with geometric accent bars; photo inset",
    typographySystem: "Bebas Neue / Space Grotesk collision",
    colorPalette: ["#111111", "#f5f2ea", "#2d6cff", "#e11d48"],
    artworkDirection: "Cropped musician photography as secondary field",
    ticketSilhouette: "asymmetric",
    informationHierarchy: ["Display type mark", "Title", "Meta columns", "QR"],
    materialTreatment: "Print-brutalist ink on near-black",
    classVariationSystem: "atelier-type-riot",
    openingExperience: "Static type-first; optional reduced motion",
    guestPresentation: "collectible",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Swiss type posters", "Brutalist digital type"],
    assetLicensing: "Unsplash seed photo-1493225457124-a3eb161ffa5f",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-premiere-strip",
    artisticConcept: "Cinematic premiere — letterbox bars and still before seat strip.",
    eventSuitability: ["Cinema"],
    composition: "Horizontal letterbox with centered still and lower meta strip",
    typographySystem: "Playfair Display title + Inter meta",
    colorPalette: ["#0a0a0c", "#d9d2c6", "#c4a574", "#1c1418"],
    artworkDirection: "Cinema interior / screen still",
    ticketSilhouette: "landscape-pass",
    informationHierarchy: ["Film title", "Premiere mark", "Seat/row", "QR"],
    materialTreatment: "Noir projection stock with warm brass rules",
    classVariationSystem: "atelier-premiere-strip",
    openingExperience: "cinematic",
    guestPresentation: "cinematic",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Cinema Obscura identity", "Premiere letterbox"],
    assetLicensing: "Unsplash seed photo-1489599849927-2ee91cede3cf",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-match-collectible",
    artisticConcept: "Collectible football match ticket with diagonal identity fields.",
    eventSuitability: ["Sports"],
    composition: "Diagonal color split, crest circle, fixture meta, stub QR",
    typographySystem: "Oswald condensed + Inter",
    colorPalette: ["#07111c", "#f6c453", "#0e7a4b", "#f4f7fb"],
    artworkDirection: "Pitch photography under translucent identity field",
    ticketSilhouette: "landscape-pass",
    informationHierarchy: ["Fixture", "Section/row/seat/gate", "Class", "QR"],
    materialTreatment: "Stadium laminate with collectible crest seal",
    classVariationSystem: "atelier-match-collectible",
    openingExperience: "sporting",
    guestPresentation: "sporting",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Neftçi PFC ticket redesign", "Matchday memorabilia"],
    assetLicensing: "Unsplash seed photo-1431324155629-1a6deb1dec8d",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-race-lane",
    artisticConcept: "Modern sporting lane graphics — timing stripes and athletic sans.",
    eventSuitability: ["Sports", "Technology"],
    composition: "Vertical lane stripes with session clock meta and photo panel",
    typographySystem: "Space Grotesk + Inter",
    colorPalette: ["#0b1220", "#f4f7fb", "#ff6b2c", "#49e0ff"],
    artworkDirection: "Athletics / motorsport action crop",
    ticketSilhouette: "portrait-stub",
    informationHierarchy: ["Event mark", "Title", "Session/gate", "QR"],
    materialTreatment: "Technical matte with fluorescent lane accents",
    classVariationSystem: "atelier-race-lane",
    openingExperience: "sporting",
    guestPresentation: "sporting",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Sports Fest systems", "Timing graphics"],
    assetLicensing: "Unsplash seed photo-1461896836934-ffe607ba6851",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-editorial-vip",
    artisticConcept: "Luxury editorial VIP — teal, cream, coral; not black/gold exclusive.",
    eventSuitability: ["Luxury", "Fashion", "Celebration"],
    composition: "Magazine masthead, photo column, cream information panel",
    typographySystem: "Cormorant Garamond + Libre Franklin",
    colorPalette: ["#0d3d4a", "#f6f1e8", "#e07a5f", "#1c2a2e"],
    artworkDirection: "Architectural / venue editorial photography",
    ticketSilhouette: "editorial-cover",
    informationHierarchy: ["Masthead", "Title", "Guest/class", "QR"],
    materialTreatment: "Soft paper cream with teal ink",
    classVariationSystem: "atelier-editorial-vip",
    openingExperience: "luxury",
    guestPresentation: "luxury",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Fashion editorial spreads", "Luxury magazines"],
    assetLicensing: "Unsplash seed photo-1519677100203-a0e668c92439",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-runway-minimal",
    artisticConcept: "Minimalist fashion show pass — white space, thin rules, vertical type.",
    eventSuitability: ["Fashion", "Exhibition"],
    composition: "Asymmetric white field, vertical season mark, runway photo band",
    typographySystem: "Syne + Inter",
    colorPalette: ["#f7f5f2", "#161616", "#9a8f84", "#ffffff"],
    artworkDirection: "Runway photography, restrained crop",
    ticketSilhouette: "portrait-stub",
    informationHierarchy: ["Season mark", "Show title", "Seat/row", "QR"],
    materialTreatment: "Uncoated fashion stock",
    classVariationSystem: "atelier-runway-minimal",
    openingExperience: "classic",
    guestPresentation: "classic",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Runway invites", "Swiss white space"],
    assetLicensing: "Unsplash seed photo-1469334031218-e382a71b716b",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-ankara-field",
    artisticConcept: "Contemporary African cultural festival — geometric pattern field + indigo/earth.",
    eventSuitability: ["Festival", "Community", "Celebration"],
    composition: "Abstract geometric pattern band with photography and festival title",
    typographySystem: "Fraunces + Inter",
    colorPalette: ["#1b1630", "#f3e6c8", "#c45c26", "#2f5d50"],
    artworkDirection: "Cultural celebration photography; pattern from original shapes",
    ticketSilhouette: "portrait-stub",
    informationHierarchy: ["Festival mark", "Title", "Gate/class", "QR"],
    materialTreatment: "Warm textile-inspired print field (original geometry)",
    classVariationSystem: "atelier-ankara-field",
    openingExperience: "cinematic",
    guestPresentation: "cinematic",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Seytou Africa energy", "Cinemafrica pattern studies — abstracted"],
    assetLicensing: "Unsplash seed photo-1523805009345-7448845a9e53; patterns original",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-carnival-ink",
    artisticConcept: "Expressive illustrated festival — bold print blocks and playful type.",
    eventSuitability: ["Festival", "Nightlife"],
    composition: "Color block collage with illustrated accent shapes and photo window",
    typographySystem: "Abril Fatface + Oswald",
    colorPalette: ["#141833", "#ff4d6d", "#ffd166", "#06d6a0"],
    artworkDirection: "Festival crowd photography inside ink window",
    ticketSilhouette: "asymmetric",
    informationHierarchy: ["Festival wordmark", "Title", "Day/gate", "QR"],
    materialTreatment: "Screen-print ink blocks",
    classVariationSystem: "atelier-carnival-ink",
    openingExperience: "collectible",
    guestPresentation: "collectible",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Carnival posters", "Pop print"],
    assetLicensing: "Unsplash seed photo-1533174072545-7a4b6ad7a6c3",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-delegate-grid",
    artisticConcept: "Professional corporate conference pass on a Swiss grid.",
    eventSuitability: ["Conference", "Education", "Exhibition"],
    composition: "Strict columns, badge photo, session meta, QR quiet zone",
    typographySystem: "IBM Plex Sans + Inter",
    colorPalette: ["#f4f7fa", "#0c4a5e", "#12343c", "#d7e3ea"],
    artworkDirection: "Conference hall photography as badge inset",
    ticketSilhouette: "compact-badge",
    informationHierarchy: ["Delegate name", "Session", "Access class", "QR"],
    materialTreatment: "Laminate badge stock",
    classVariationSystem: "atelier-delegate-grid",
    openingExperience: "professional",
    guestPresentation: "professional",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Swiss grid", "Corporate badge systems"],
    assetLicensing: "Unsplash seed photo-1540575467063-178a50c2df87",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-vinyl-retro",
    artisticConcept: "Retro entertainment stub — cream stock, mid-century condensed type.",
    eventSuitability: ["Concert", "Theatre", "Nightlife"],
    composition: "Horizontal stub with perforation line and vintage meta columns",
    typographySystem: "Bebas Neue + Cormorant Garamond",
    colorPalette: ["#f3e8d4", "#1c140e", "#b33a3a", "#2c4a6e"],
    artworkDirection: "Vintage-feeling live entertainment photography",
    ticketSilhouette: "landscape-pass",
    informationHierarchy: ["Show title", "Venue/date", "Admit class", "QR"],
    materialTreatment: "Letterpress cream stock illusion",
    classVariationSystem: "atelier-vinyl-retro",
    openingExperience: "classic",
    guestPresentation: "classic",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Physical stubs", "Mid-century entertainment print"],
    assetLicensing: "Unsplash seed photo-1514525253161-7a46d19cd819",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
  {
    templateId: "atelier-gallery-slash",
    artisticConcept: "Avant-garde art exhibition — asymmetric slash and experimental type.",
    eventSuitability: ["Exhibition", "Fashion"],
    composition: "Diagonal slash crop, oversized exhibition title, quiet meta",
    typographySystem: "Syne display + Inter",
    colorPalette: ["#f8f6f2", "#111111", "#6b5b95", "#c0c0c0"],
    artworkDirection: "Gallery interior photography under slash mask shapes",
    ticketSilhouette: "asymmetric",
    informationHierarchy: ["Exhibition title", "Gallery mark", "Admit", "QR"],
    materialTreatment: "Gallery white with graphite ink",
    classVariationSystem: "atelier-gallery-slash",
    openingExperience: "collectible",
    guestPresentation: "collectible",
    exportTreatment: "Designed PNG/PDF",
    inspirationSources: ["Gallery programmes", "Avant-garde exhibition print"],
    assetLicensing: "Unsplash seed photo-1561214115-f2f760019780",
    reviewStatus: "pending-founder-approval",
    qualityTarget: 90,
  },
];

export function creativeDnaFor(templateId: string): CreativeDnaRecord | null {
  return ATELIER_CREATIVE_DNA.find((item) => item.templateId === templateId) ?? null;
}

export function listCreativeDna(status?: CreativeReviewStatus): CreativeDnaRecord[] {
  if (!status) return [...ATELIER_CREATIVE_DNA];
  return ATELIER_CREATIVE_DNA.filter((item) => item.reviewStatus === status);
}
