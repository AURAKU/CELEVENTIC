import type { MemorybookMessageKey } from "@/lib/i18n/memorybook-messages";
import { MEMORYBOOK_CATALOGUE_STATUS } from "@/lib/memorybook-templates/types";
import type {
  AccessPolicy,
  Block,
  CatalogueStatus,
  CoverStructure,
  DesignTokens,
  FontId,
  MasterPage,
  MemoryBookDocument,
  MemoryChapter,
  MemoryPage,
  PageType,
  ReadingExperience,
  TextureId,
} from "@/lib/memorybook-templates/types";

export interface MemoryBookTemplate {
  id: string;
  catalogueStatus: CatalogueStatus;
  readingExperience: ReadingExperience;
  coverStructure: CoverStructure;
  nameKey: MemorybookMessageKey;
  descriptionKey: MemorybookMessageKey;
  document: MemoryBookDocument;
}

interface Palette {
  ink: string;
  paper: string;
  accent: string;
  muted: string;
  coverInk: string;
  coverPaper: string;
  texture: TextureId;
}

interface TypeSpec {
  displayFont: FontId;
  bodyFont: FontId;
  bodySizePt: number;
  headingSizePt: number;
  lineHeight: number;
  trackingEm: number;
  pageNumberStyle: "arabic" | "roman";
  pageNumberAnchor: "center" | "outside";
  preferredSpread: boolean;
}

function tokens(
  templateId: string,
  coverStructure: CoverStructure,
  palette: Palette,
  type: TypeSpec,
  masters: MasterPage[]
): DesignTokens {
  return {
    templateId,
    coverStructure,
    ...palette,
    ...type,
    masters,
    audioAssignments: [],
  };
}

function master(id: string, name: string, layout: MasterPage["layout"]): MasterPage {
  return { id, name, layout };
}

function page(
  id: string,
  sortOrder: number,
  pageType: PageType,
  chapterId: string | null,
  masterPageId: string,
  blocks: Block[],
  layout?: MemoryPage["layoutJson"]
): MemoryPage {
  return {
    id,
    sortOrder,
    pageType,
    chapterId,
    layoutJson: { masterPageId, ...layout },
    blocksJson: blocks,
  };
}

function heading(id: string, content: string, role?: Block["role"]): Block {
  return { id, type: "heading", content, role };
}

function text(id: string, content: string, extra?: Partial<Block>): Block {
  return { id, type: "text", content, ...extra };
}

function book(
  id: string,
  experience: ReadingExperience,
  format: MemoryBookDocument["format"],
  widthMm: number,
  heightMm: number,
  designTokensJson: DesignTokens,
  access: AccessPolicy,
  chapters: MemoryChapter[],
  pages: MemoryPage[]
): MemoryBookDocument {
  return {
    id: `seed-${id}`,
    eventId: "",
    publicId: `seed-${id}`,
    title: "Remembrance book",
    format,
    widthMm,
    heightMm,
    readingExperience: experience,
    designTokensJson,
    accessPolicyJson: access,
    publishedRevisionId: null,
    status: "DRAFT",
    chapters,
    pages,
    media: [],
  };
}

const closed: AccessPolicy = { slideshow: false, linkOnly: true };
const manualAccess: AccessPolicy = { slideshow: true, linkOnly: true };

const linenMasters: MasterPage[] = [
  master("linen-cover", "Cover", {
    columns: 1,
    marginMm: { top: 18, right: 16, bottom: 18, left: 16 },
    background: { texture: "linen", color: "#f4efe6" },
    decorations: [],
    showPageNumber: false,
    align: "center",
  }),
  master("linen-body", "Body", {
    columns: 1,
    marginMm: { top: 16, right: 16, bottom: 18, left: 16 },
    background: { texture: "linen", color: "#f4efe6" },
    decorations: [{ kind: "corner-marks" }],
    showPageNumber: true,
    align: "left",
  }),
];

const clothMasters: MasterPage[] = [
  master("cloth-cover", "Cover", {
    columns: 1,
    marginMm: { top: 18, right: 16, bottom: 20, left: 22 },
    background: { texture: "cloth", color: "#1c2744" },
    decorations: [],
    showPageNumber: false,
    align: "left",
  }),
  master("cloth-body", "Body", {
    columns: 1,
    marginMm: { top: 18, right: 16, bottom: 20, left: 24 },
    background: { texture: "laid", color: "#f3ecdf" },
    decorations: [{ kind: "gutter-rule" }],
    showPageNumber: true,
    align: "left",
  }),
];

const folioMasters: MasterPage[] = [
  master("folio-cover", "Cover", {
    columns: 2,
    marginMm: { top: 16, right: 14, bottom: 16, left: 14 },
    background: { texture: "plain", color: "#f7f4ef" },
    decorations: [],
    showPageNumber: false,
    align: "left",
  }),
  master("folio-spread", "Spread", {
    columns: 2,
    marginMm: { top: 14, right: 14, bottom: 16, left: 14 },
    background: { texture: "plain", color: "#f7f4ef" },
    decorations: [{ kind: "top-rule" }],
    showPageNumber: true,
    align: "left",
  }),
  master("folio-three", "Three columns", {
    columns: 3,
    marginMm: { top: 16, right: 12, bottom: 16, left: 12 },
    background: { texture: "plain", color: "#f7f4ef" },
    decorations: [{ kind: "top-rule" }],
    showPageNumber: true,
    align: "left",
  }),
];

const reelMasters: MasterPage[] = [
  master("reel-cover", "Title card", {
    columns: 1,
    marginMm: { top: 22, right: 18, bottom: 22, left: 18 },
    background: { texture: "night", color: "#0e0e10" },
    decorations: [],
    showPageNumber: false,
    align: "center",
  }),
  master("reel-scene", "Scene", {
    columns: 1,
    marginMm: { top: 22, right: 18, bottom: 20, left: 18 },
    background: { texture: "plain", color: "#f3eee6" },
    decorations: [{ kind: "letterbox", thicknessPercent: 4.5 }],
    showPageNumber: true,
    align: "left",
  }),
];

const parishMasters: MasterPage[] = [
  master("parish-cover", "Register", {
    columns: 1,
    marginMm: { top: 16, right: 12, bottom: 16, left: 12 },
    background: { texture: "laid", color: "#f3ead7" },
    decorations: [],
    showPageNumber: false,
    align: "center",
  }),
  master("parish-body", "Entry", {
    columns: 1,
    marginMm: { top: 16, right: 12, bottom: 16, left: 12 },
    background: { texture: "laid", color: "#f3ead7" },
    decorations: [{ kind: "double-frame", insetMm: 6 }],
    showPageNumber: true,
    align: "center",
  }),
];

const plateMasters: MasterPage[] = [
  master("plate-cover", "Plate", {
    columns: 1,
    marginMm: { top: 10, right: 10, bottom: 10, left: 10 },
    background: { texture: "grain", color: "#d5d8dc" },
    decorations: [],
    showPageNumber: false,
    align: "left",
  }),
  master("plate-body", "Caption", {
    columns: 1,
    marginMm: { top: 12, right: 12, bottom: 14, left: 12 },
    background: { texture: "plain", color: "#f7f7f5" },
    decorations: [{ kind: "hairline" }],
    showPageNumber: true,
    align: "left",
  }),
];

const yearMasters: MasterPage[] = [
  master("year-cover", "Spine", {
    columns: 1,
    marginMm: { top: 16, right: 16, bottom: 16, left: 28 },
    background: { texture: "plain", color: "#e7e1d6" },
    decorations: [],
    showPageNumber: false,
    align: "left",
  }),
  master("year-body", "Chronicle", {
    columns: 1,
    marginMm: { top: 16, right: 14, bottom: 18, left: 26 },
    background: { texture: "plain", color: "#e7e1d6" },
    decorations: [{ kind: "year-rule", xPercent: 12 }],
    showPageNumber: true,
    align: "left",
  }),
];

const quietMasters: MasterPage[] = [
  master("quiet-cover", "Quiet", {
    columns: 1,
    marginMm: { top: 28, right: 22, bottom: 28, left: 22 },
    background: { texture: "plain", color: "#f6f5f3" },
    decorations: [],
    showPageNumber: false,
    align: "center",
  }),
  master("quiet-body", "Manual", {
    columns: 1,
    marginMm: { top: 26, right: 22, bottom: 26, left: 22 },
    background: { texture: "plain", color: "#f6f5f3" },
    decorations: [{ kind: "diamond" }],
    showPageNumber: true,
    align: "center",
  }),
];

const marginMasters: MasterPage[] = [
  master("margin-cover", "Open", {
    columns: 1,
    marginMm: { top: 22, right: 18, bottom: 22, left: 18 },
    background: { texture: "plain", color: "#ffffff" },
    decorations: [],
    showPageNumber: false,
    align: "left",
  }),
  master("margin-body", "Margin", {
    columns: 1,
    marginMm: { top: 22, right: 20, bottom: 22, left: 20 },
    background: { texture: "plain", color: "#ffffff" },
    decorations: [],
    showPageNumber: true,
    align: "left",
  }),
];

const archMasters: MasterPage[] = [
  master("arch-cover", "Arch", {
    columns: 1,
    marginMm: { top: 16, right: 16, bottom: 18, left: 16 },
    background: { texture: "laid", color: "#f6f1e4" },
    decorations: [],
    showPageNumber: false,
    align: "center",
  }),
  master("arch-prayer", "Prayer", {
    columns: 1,
    marginMm: { top: 18, right: 16, bottom: 18, left: 16 },
    background: { texture: "laid", color: "#f6f1e4" },
    decorations: [{ kind: "arch" }],
    showPageNumber: true,
    align: "center",
  }),
  master("arch-body", "Reading", {
    columns: 1,
    marginMm: { top: 18, right: 16, bottom: 18, left: 16 },
    background: { texture: "laid", color: "#f6f1e4" },
    decorations: [{ kind: "hairline" }],
    showPageNumber: true,
    align: "center",
  }),
];

function define(template: MemoryBookTemplate): MemoryBookTemplate {
  return template;
}

export const MEMORYBOOK_TEMPLATES: MemoryBookTemplate[] = [
  define({
    id: "linen-signature",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "page-flip-book",
    coverStructure: "centered-medallion",
    nameKey: "template.linen.name",
    descriptionKey: "template.linen.description",
    document: book(
      "linen-signature",
      "page-flip-book",
      "PORTRAIT",
      148,
      210,
      tokens(
        "linen-signature",
        "centered-medallion",
        { ink: "#2a241c", paper: "#f4efe6", accent: "#8a6a3b", muted: "#7a6e60", coverInk: "#2a241c", coverPaper: "#f4efe6", texture: "linen" },
        { displayFont: "playfair", bodyFont: "cormorant", bodySizePt: 11.5, headingSizePt: 28, lineHeight: 1.45, trackingEm: 0.04, pageNumberStyle: "arabic", pageNumberAnchor: "outside", preferredSpread: false },
        linenMasters
      ),
      closed,
      [
        { id: "linen-service", title: "The service", sortOrder: 0 },
        { id: "linen-life", title: "A life", sortOrder: 1 },
        { id: "linen-family", title: "Family", sortOrder: 2 },
      ],
      [
        page("linen-cover", 0, "COVER", null, "linen-cover", [
          heading("linen-cover-kicker", "In remembrance", "kicker"),
          heading("linen-cover-title", "Their name", "title"),
          text("linen-cover-sub", "A line the family chooses", { role: "subtitle" }),
          text("linen-cover-dates", "Year — Year", { role: "dates" }),
          { id: "linen-cover-image", type: "image" },
        ]),
        page("linen-dedication", 1, "DEDICATION", "linen-service", "linen-body", [
          heading("linen-ded-h", "Dedication"),
          text("linen-ded-t", "A few words set apart, before the service begins."),
        ]),
        page("linen-programme", 2, "PROGRAMME", "linen-service", "linen-body", [
          heading("linen-prog-h", "Order of service"),
          { id: "linen-prog-1", type: "row", time: "Morning", content: "Gathering" },
          { id: "linen-prog-2", type: "row", time: "—", content: "Opening words" },
          { id: "linen-prog-3", type: "row", time: "—", content: "Tributes" },
          { id: "linen-prog-4", type: "row", time: "—", content: "Farewell" },
        ]),
        page("linen-bio", 3, "BIOGRAPHY", "linen-life", "linen-body", [
          heading("linen-bio-h", "Biography"),
          text("linen-bio-t", "Write the life here, in the words the family wants kept. This column shows the measure of a single page in a book that turns."),
        ]),
        page("linen-family", 4, "FAMILY", "linen-family", "linen-body", [
          heading("linen-fam-h", "Family"),
          text("linen-fam-t", "Names and a short note the family is ready to share."),
        ]),
        page("linen-gallery", 5, "GALLERY", "linen-family", "linen-body", [
          { id: "linen-g1", type: "image" },
          { id: "linen-g2", type: "image" },
          { id: "linen-g3", type: "caption", content: "A caption, only if you want one." },
        ]),
        page("linen-thanks", 6, "ACKNOWLEDGEMENT", "linen-family", "linen-body", [
          heading("linen-ack-h", "Acknowledgement"),
          text("linen-ack-t", "Thank the people who carried the day."),
        ]),
        page("linen-back", 7, "BACK_COVER", null, "linen-cover", [
          text("linen-back-c", "Kept for the family.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "clothbound-life",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "hardcover-biography",
    coverStructure: "cloth-spine-block",
    nameKey: "template.cloth.name",
    descriptionKey: "template.cloth.description",
    document: book(
      "clothbound-life",
      "hardcover-biography",
      "PORTRAIT",
      170,
      240,
      tokens(
        "clothbound-life",
        "cloth-spine-block",
        { ink: "#1c2744", paper: "#f3ecdf", accent: "#b08d57", muted: "#8d8374", coverInk: "#f3ecdf", coverPaper: "#1c2744", texture: "cloth" },
        { displayFont: "cinzel", bodyFont: "garamond", bodySizePt: 12, headingSizePt: 32, lineHeight: 1.5, trackingEm: 0.08, pageNumberStyle: "arabic", pageNumberAnchor: "outside", preferredSpread: false },
        clothMasters
      ),
      closed,
      [
        { id: "cloth-early", title: "Early years", sortOrder: 0 },
        { id: "cloth-study", title: "Education", sortOrder: 1 },
        { id: "cloth-work", title: "Work", sortOrder: 2 },
        { id: "cloth-voices", title: "Family voices", sortOrder: 3 },
      ],
      [
        page("cloth-cover", 0, "COVER", null, "cloth-cover", [
          heading("cloth-kicker", "A life", "kicker"),
          heading("cloth-title", "Their name", "title"),
          text("cloth-sub", "Hardcover biography", { role: "subtitle" }),
          text("cloth-dates", "Year — Year", { role: "dates" }),
        ]),
        page("cloth-toc", 1, "CUSTOM", null, "cloth-body", [
          heading("cloth-toc-h", "Contents", "title"),
          { id: "cloth-toc-block", type: "toc" },
        ]),
        page("cloth-early", 2, "EARLY_LIFE", "cloth-early", "cloth-body", [
          heading("cloth-early-h", "Early life"),
          text("cloth-early-t", "The opening chapter of a bound biography. Write what the family wants the first pages to hold."),
        ]),
        page("cloth-edu", 3, "EDUCATION", "cloth-study", "cloth-body", [
          heading("cloth-edu-h", "Education"),
          text("cloth-edu-t", "Schools, teachers, and the learning the family chooses to name."),
        ]),
        page("cloth-career", 4, "CAREER", "cloth-work", "cloth-body", [
          heading("cloth-car-h", "Work"),
          text("cloth-car-t", "A working life, told in the register of a biography rather than a notice."),
        ]),
        page("cloth-tribute", 5, "FAMILY_TRIBUTE", "cloth-voices", "cloth-body", [
          heading("cloth-trib-h", "From the family"),
          { id: "cloth-quote", type: "quote", content: "A sentence someone in the family wants kept." },
          text("cloth-trib-t", "The name of the person speaking can sit beneath it."),
        ]),
        page("cloth-close", 6, "CLOSING", "cloth-voices", "cloth-body", [
          heading("cloth-close-h", "Closing"),
          text("cloth-close-t", "The last page of the biography, before the board."),
        ]),
        page("cloth-back", 7, "BACK_COVER", null, "cloth-cover", [
          text("cloth-colo", "Bound for the family.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "folio-spread",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "editorial-spreads",
    coverStructure: "asymmetric-folio",
    nameKey: "template.folio.name",
    descriptionKey: "template.folio.description",
    document: book(
      "folio-spread",
      "editorial-spreads",
      "LANDSCAPE",
      297,
      210,
      tokens(
        "folio-spread",
        "asymmetric-folio",
        { ink: "#141414", paper: "#f7f4ef", accent: "#9c3b2e", muted: "#5c5854", coverInk: "#141414", coverPaper: "#f7f4ef", texture: "plain" },
        { displayFont: "marcellus", bodyFont: "jost", bodySizePt: 11, headingSizePt: 40, lineHeight: 1.35, trackingEm: 0, pageNumberStyle: "arabic", pageNumberAnchor: "outside", preferredSpread: true },
        folioMasters
      ),
      closed,
      [
        { id: "folio-portrait", title: "Portrait", sortOrder: 0 },
        { id: "folio-work", title: "Work", sortOrder: 1 },
      ],
      [
        page("folio-cover", 0, "COVER", null, "folio-cover", [
          heading("folio-kicker", "In remembrance", "kicker"),
          heading("folio-title", "Their name", "title"),
          text("folio-sub", "An editorial life", { role: "subtitle" }),
          text("folio-dates", "Year — Year", { role: "dates" }),
        ]),
        page("folio-bio", 1, "BIOGRAPHY", "folio-portrait", "folio-spread", [
          heading("folio-bio-h", "Biography", undefined),
          text("folio-bio-t", "The left column carries the life. Keep the measure wide and the sentences the family's own.", { column: 0 }),
          { id: "folio-pull", type: "quote", column: 1, content: "A short line set apart in the second column." },
        ]),
        page("folio-pro", 2, "PROFESSIONAL_TRIBUTE", "folio-work", "folio-three", [
          heading("folio-pro-h", "Colleagues"),
          text("folio-pro-a", "A first voice, in its own column.", { column: 0 }),
          text("folio-pro-b", "A second voice, beside it.", { column: 1 }),
          text("folio-pro-c", "A third voice, completing the spread.", { column: 2 }),
        ]),
        page("folio-gallery", 3, "GALLERY", "folio-portrait", "folio-spread", [
          { id: "folio-g1", type: "image", column: 0 },
          { id: "folio-g2", type: "image", column: 1 },
          { id: "folio-cap", type: "caption", content: "Captions stay short on an editorial spread." },
        ]),
        page("folio-ack", 4, "ACKNOWLEDGEMENT", "folio-work", "folio-spread", [
          heading("folio-ack-h", "Acknowledgement"),
          text("folio-ack-t", "Names the family wants thanked, set in the wide measure."),
        ]),
        page("folio-back", 5, "BACK_COVER", null, "folio-cover", [
          text("folio-colo", "End of the folio.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "night-reel",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "cinematic-storytelling",
    coverStructure: "letterbox-card",
    nameKey: "template.reel.name",
    descriptionKey: "template.reel.description",
    document: book(
      "night-reel",
      "cinematic-storytelling",
      "LANDSCAPE",
      297,
      167,
      tokens(
        "night-reel",
        "letterbox-card",
        { ink: "#1a1814", paper: "#f3eee6", accent: "#c9853a", muted: "#a3988c", coverInk: "#f3eee6", coverPaper: "#0e0e10", texture: "night" },
        { displayFont: "jost", bodyFont: "cormorant", bodySizePt: 12, headingSizePt: 22, lineHeight: 1.4, trackingEm: 0.22, pageNumberStyle: "arabic", pageNumberAnchor: "center", preferredSpread: true },
        reelMasters
      ),
      closed,
      [
        { id: "reel-motion", title: "Pictures in motion", sortOrder: 0 },
        { id: "reel-years", title: "The years", sortOrder: 1 },
      ],
      [
        page("reel-cover", 0, "COVER", null, "reel-cover", [
          heading("reel-kicker", "A life in scenes", "kicker"),
          heading("reel-title", "Their name", "title"),
          text("reel-sub", "Turn when you are ready", { role: "subtitle" }),
          text("reel-dates", "Year — Year", { role: "dates" }),
        ]),
        page("reel-video", 1, "VIDEO", "reel-motion", "reel-scene", [
          { id: "reel-film", type: "video" },
          { id: "reel-audio", type: "audio" },
        ]),
        page("reel-early", 2, "EARLY_LIFE", "reel-years", "reel-scene", [
          heading("reel-early-h", "Early life"),
          text("reel-early-t", "A scene, not a scroll. One passage, then the reader turns."),
        ]),
        page("reel-time", 3, "TIMELINE", "reel-years", "reel-scene", [
          heading("reel-time-h", "Scenes"),
          { id: "reel-m1", type: "marker", content: "Year" },
          text("reel-m1-t", "What that year held."),
          { id: "reel-m2", type: "marker", content: "Year" },
          text("reel-m2-t", "The next scene the family wants named."),
        ]),
        page("reel-family", 4, "FAMILY", "reel-motion", "reel-scene", [
          heading("reel-fam-h", "Family"),
          text("reel-fam-t", "The people in the frame, named by the family."),
        ]),
        page("reel-close", 5, "CLOSING", "reel-years", "reel-scene", [
          heading("reel-close-h", "Last scene"),
          text("reel-close-t", "A closing line. The picture fades only when the page turns."),
        ]),
        page("reel-back", 6, "BACK_COVER", null, "reel-cover", [
          text("reel-colo", "End of the reel.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "parish-register",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "heritage-booklet",
    coverStructure: "double-rule-register",
    nameKey: "template.parish.name",
    descriptionKey: "template.parish.description",
    document: book(
      "parish-register",
      "heritage-booklet",
      "PORTRAIT",
      120,
      186,
      tokens(
        "parish-register",
        "double-rule-register",
        { ink: "#3d2b1f", paper: "#f3ead7", accent: "#6e2c2c", muted: "#8a735c", coverInk: "#3d2b1f", coverPaper: "#f3ead7", texture: "laid" },
        { displayFont: "garamond", bodyFont: "garamond", bodySizePt: 12.5, headingSizePt: 26, lineHeight: 1.45, trackingEm: 0.06, pageNumberStyle: "roman", pageNumberAnchor: "center", preferredSpread: false },
        parishMasters
      ),
      closed,
      [
        { id: "parish-faith", title: "Faith", sortOrder: 0 },
        { id: "parish-rite", title: "The rite", sortOrder: 1 },
        { id: "parish-family", title: "Family", sortOrder: 2 },
      ],
      [
        page("parish-cover", 0, "COVER", null, "parish-cover", [
          heading("parish-kicker", "In remembrance", "kicker"),
          heading("parish-title", "Their name", "title"),
          text("parish-sub", "Entered with care", { role: "subtitle" }),
          text("parish-dates", "Year — Year", { role: "dates" }),
        ]),
        page("parish-ded", 1, "DEDICATION", "parish-faith", "parish-body", [
          heading("parish-ded-h", "Dedication"),
          text("parish-ded-t", "A short entry, centred, as in a register."),
        ]),
        page("parish-faith", 2, "FAITH", "parish-faith", "parish-body", [
          heading("parish-faith-h", "Faith"),
          text("parish-faith-t", "A reading chosen by the family. Do not paste words you do not have permission to share."),
        ]),
        page("parish-hymn", 3, "HYMN", "parish-rite", "parish-body", [
          heading("parish-hymn-h", "Hymn"),
          text("parish-hymn-t", "The family may place a hymn title here, and only words they have permission to share."),
        ]),
        page("parish-burial", 4, "BURIAL", "parish-rite", "parish-body", [
          heading("parish-bur-h", "Burial"),
          text("parish-bur-t", "Place, hour, and the words the family wants read at the graveside."),
        ]),
        page("parish-family", 5, "FAMILY", "parish-family", "parish-body", [
          heading("parish-fam-h", "Family"),
          text("parish-fam-t", "The household, written as the family wishes it recorded."),
        ]),
        page("parish-ack", 6, "ACKNOWLEDGEMENT", "parish-family", "parish-body", [
          heading("parish-ack-h", "Acknowledgement"),
          text("parish-ack-t", "Thanks, set inside the same double rule."),
        ]),
        page("parish-back", 7, "BACK_COVER", null, "parish-cover", [
          text("parish-colo", "Entered in the family book.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "plate-memoir",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "photographic-memoir",
    coverStructure: "caption-band-plate",
    nameKey: "template.plate.name",
    descriptionKey: "template.plate.description",
    document: book(
      "plate-memoir",
      "photographic-memoir",
      "LANDSCAPE",
      254,
      203,
      tokens(
        "plate-memoir",
        "caption-band-plate",
        { ink: "#1f2428", paper: "#fbfbfb", accent: "#5e666c", muted: "#5e666c", coverInk: "#1f2428", coverPaper: "#fbfbfb", texture: "grain" },
        { displayFont: "playfair", bodyFont: "jost", bodySizePt: 10.5, headingSizePt: 30, lineHeight: 1.4, trackingEm: 0.02, pageNumberStyle: "arabic", pageNumberAnchor: "outside", preferredSpread: true },
        plateMasters
      ),
      closed,
      [
        { id: "plate-pictures", title: "Photographs", sortOrder: 0 },
        { id: "plate-words", title: "In words", sortOrder: 1 },
      ],
      [
        page("plate-cover", 0, "COVER", null, "plate-cover", [
          heading("plate-kicker", "Photographs", "kicker"),
          heading("plate-title", "Their name", "title"),
          text("plate-sub", "A plate and a caption", { role: "subtitle" }),
          text("plate-dates", "Year — Year", { role: "dates" }),
          { id: "plate-cover-image", type: "image" },
        ]),
        page("plate-g1", 1, "GALLERY", "plate-pictures", "plate-body", [
          { id: "plate-i1", type: "image" },
          { id: "plate-c1", type: "caption", content: "First plate. The caption stays in the band." },
        ]),
        page("plate-g2", 2, "GALLERY", "plate-pictures", "plate-body", [
          { id: "plate-i2", type: "image" },
          { id: "plate-i3", type: "image" },
          { id: "plate-c2", type: "caption", content: "Two plates, one quiet line." },
        ]),
        page("plate-bio", 3, "BIOGRAPHY", "plate-words", "plate-body", [
          heading("plate-bio-h", "Beside the pictures"),
          text("plate-bio-t", "A short life, set after the plates, in a smaller sans-serif measure."),
        ]),
        page("plate-family", 4, "FAMILY", "plate-words", "plate-body", [
          heading("plate-fam-h", "Family"),
          text("plate-fam-t", "Who is in the photographs, if the family wants that said."),
        ]),
        page("plate-back", 5, "BACK_COVER", null, "plate-cover", [
          text("plate-colo", "Plates returned to the family.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "year-spine",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "chronological-journey",
    coverStructure: "vertical-year-spine",
    nameKey: "template.year.name",
    descriptionKey: "template.year.description",
    document: book(
      "year-spine",
      "chronological-journey",
      "PORTRAIT",
      156,
      240,
      tokens(
        "year-spine",
        "vertical-year-spine",
        { ink: "#1e2420", paper: "#e7e1d6", accent: "#8d5a3b", muted: "#6d675e", coverInk: "#1e2420", coverPaper: "#e7e1d6", texture: "plain" },
        { displayFont: "jost", bodyFont: "cormorant", bodySizePt: 12, headingSizePt: 26, lineHeight: 1.45, trackingEm: 0.12, pageNumberStyle: "arabic", pageNumberAnchor: "outside", preferredSpread: false },
        yearMasters
      ),
      closed,
      [
        { id: "year-years", title: "The years", sortOrder: 0 },
        { id: "year-learn", title: "Learning", sortOrder: 1 },
        { id: "year-work", title: "Work", sortOrder: 2 },
      ],
      [
        page("year-cover", 0, "COVER", null, "year-cover", [
          heading("year-kicker", "A chronology", "kicker"),
          heading("year-title", "Their name", "title"),
          text("year-start", "Year", { role: "year-start" }),
          text("year-end", "Year", { role: "year-end" }),
          text("year-dates", "Year — Year", { role: "dates" }),
        ]),
        page("year-time", 1, "TIMELINE", "year-years", "year-body", [
          heading("year-time-h", "Along the rule"),
          { id: "year-m1", type: "marker", content: "Year" },
          text("year-m1-t", "The first year the family wants marked."),
          { id: "year-m2", type: "marker", content: "Year" },
          text("year-m2-t", "A later year, still on the same rule."),
        ]),
        page("year-early", 2, "EARLY_LIFE", "year-years", "year-body", [
          heading("year-early-h", "Early life"),
          text("year-early-t", "Childhood, told in order, beside the year rule."),
        ]),
        page("year-edu", 3, "EDUCATION", "year-learn", "year-body", [
          heading("year-edu-h", "Education"),
          text("year-edu-t", "What was learned, and when."),
        ]),
        page("year-career", 4, "CAREER", "year-work", "year-body", [
          heading("year-car-h", "Work"),
          text("year-car-t", "The working years, kept in sequence."),
        ]),
        page("year-close", 5, "CLOSING", "year-work", "year-body", [
          heading("year-close-h", "After the last year"),
          text("year-close-t", "A closing note once the chronology has been walked."),
        ]),
        page("year-back", 6, "BACK_COVER", null, "year-cover", [
          text("year-colo", "The years, kept in order.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "quiet-manual",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "manual-slideshow",
    coverStructure: "stacked-quiet",
    nameKey: "template.quiet.name",
    descriptionKey: "template.quiet.description",
    document: book(
      "quiet-manual",
      "manual-slideshow",
      "PORTRAIT",
      154,
      216,
      tokens(
        "quiet-manual",
        "stacked-quiet",
        { ink: "#2c2c2c", paper: "#f6f5f3", accent: "#6e7f71", muted: "#8a8a86", coverInk: "#2c2c2c", coverPaper: "#f6f5f3", texture: "plain" },
        { displayFont: "cormorant", bodyFont: "jost", bodySizePt: 12, headingSizePt: 24, lineHeight: 1.5, trackingEm: 0.04, pageNumberStyle: "arabic", pageNumberAnchor: "center", preferredSpread: false },
        quietMasters
      ),
      manualAccess,
      [
        { id: "quiet-order", title: "Order of service", sortOrder: 0 },
        { id: "quiet-life", title: "Life", sortOrder: 1 },
      ],
      [
        page("quiet-cover", 0, "COVER", null, "quiet-cover", [
          heading("quiet-kicker", "In remembrance", "kicker"),
          heading("quiet-title", "Their name", "title"),
          text("quiet-sub", "One page at a time", { role: "subtitle" }),
          text("quiet-dates", "Year — Year", { role: "dates" }),
        ]),
        page("quiet-prog", 1, "PROGRAMME", "quiet-order", "quiet-body", [
          heading("quiet-prog-h", "Order"),
          { id: "quiet-r1", type: "row", time: "—", content: "Gathering" },
          { id: "quiet-r2", type: "row", time: "—", content: "Words" },
          { id: "quiet-r3", type: "row", time: "—", content: "Farewell" },
        ]),
        page("quiet-bio", 2, "BIOGRAPHY", "quiet-life", "quiet-body", [
          heading("quiet-bio-h", "Life"),
          text("quiet-bio-t", "A short life, with room around it. The slideshow stays off until someone starts it."),
        ]),
        page("quiet-gallery", 3, "GALLERY", "quiet-life", "quiet-body", [
          { id: "quiet-img", type: "image" },
          { id: "quiet-cap", type: "caption", content: "One picture, if the family wants it." },
        ]),
        page("quiet-ack", 4, "ACKNOWLEDGEMENT", "quiet-order", "quiet-body", [
          heading("quiet-ack-h", "Thanks"),
          text("quiet-ack-t", "A few names. Nothing more is required."),
        ]),
        page("quiet-back", 5, "BACK_COVER", null, "quiet-cover", [
          text("quiet-colo", "Read slowly.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "open-margin",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "minimal-remembrance",
    coverStructure: "single-hairline",
    nameKey: "template.margin.name",
    descriptionKey: "template.margin.description",
    document: book(
      "open-margin",
      "minimal-remembrance",
      "PORTRAIT",
      180,
      180,
      tokens(
        "open-margin",
        "single-hairline",
        { ink: "#111111", paper: "#ffffff", accent: "#111111", muted: "#111111", coverInk: "#111111", coverPaper: "#ffffff", texture: "plain" },
        { displayFont: "jost", bodyFont: "jost", bodySizePt: 11, headingSizePt: 18, lineHeight: 1.55, trackingEm: 0.14, pageNumberStyle: "arabic", pageNumberAnchor: "center", preferredSpread: false },
        marginMasters
      ),
      closed,
      [
        { id: "margin-life", title: "Life", sortOrder: 0 },
        { id: "margin-family", title: "Family", sortOrder: 1 },
      ],
      [
        page("margin-cover", 0, "COVER", null, "margin-cover", [
          heading("margin-title", "Their name", "title"),
          text("margin-dates", "Year — Year", { role: "dates" }),
        ]),
        page("margin-bio", 1, "BIOGRAPHY", "margin-life", "margin-body", [
          heading("margin-bio-h", "Life"),
          text("margin-bio-t", "A few sentences. Leave the rest of the page empty."),
        ]),
        page("margin-family", 2, "FAMILY", "margin-family", "margin-body", [
          heading("margin-fam-h", "Family"),
          text("margin-fam-t", "Names only, if that is enough."),
        ]),
        page("margin-close", 3, "CLOSING", "margin-life", "margin-body", [
          text("margin-close-t", "One closing line."),
        ]),
        page("margin-back", 4, "BACK_COVER", null, "margin-cover", [
          text("margin-colo", "Their name", { role: "colophon" }),
        ]),
      ]
    ),
  }),
  define({
    id: "sanctuary-arch",
    catalogueStatus: MEMORYBOOK_CATALOGUE_STATUS,
    readingExperience: "faith-remembrance",
    coverStructure: "arched-window",
    nameKey: "template.arch.name",
    descriptionKey: "template.arch.description",
    document: book(
      "sanctuary-arch",
      "faith-remembrance",
      "PORTRAIT",
      140,
      216,
      tokens(
        "sanctuary-arch",
        "arched-window",
        { ink: "#2f3a2a", paper: "#f6f1e4", accent: "#c6a15b", muted: "#7d7464", coverInk: "#2f3a2a", coverPaper: "#f6f1e4", texture: "laid" },
        { displayFont: "cinzel", bodyFont: "garamond", bodySizePt: 12.5, headingSizePt: 28, lineHeight: 1.5, trackingEm: 0.16, pageNumberStyle: "roman", pageNumberAnchor: "center", preferredSpread: false },
        archMasters
      ),
      closed,
      [
        { id: "arch-prayer", title: "Prayer", sortOrder: 0 },
        { id: "arch-farewell", title: "The farewell", sortOrder: 1 },
      ],
      [
        page("arch-cover", 0, "COVER", null, "arch-cover", [
          heading("arch-kicker", "In remembrance", "kicker"),
          heading("arch-title", "Their name", "title"),
          text("arch-sub", "A place for a prayer", { role: "subtitle" }),
          text("arch-dates", "Year — Year", { role: "dates" }),
        ]),
        page("arch-ded", 1, "DEDICATION", "arch-prayer", "arch-prayer", [
          heading("arch-ded-h", "Dedication"),
          text("arch-ded-t", "Words the family offers before the readings."),
        ]),
        page("arch-faith", 2, "FAITH", "arch-prayer", "arch-prayer", [
          heading("arch-faith-h", "Prayer"),
          text("arch-faith-t", "A prayer in the family's own words. This page does not supply a hymn or a scripture text."),
        ]),
        page("arch-hymn", 3, "HYMN", "arch-prayer", "arch-body", [
          heading("arch-hymn-h", "Hymn"),
          text("arch-hymn-t", "The family may place a hymn title here, and only words they have permission to share."),
        ]),
        page("arch-burial", 4, "BURIAL", "arch-farewell", "arch-body", [
          heading("arch-bur-h", "Farewell"),
          text("arch-bur-t", "The place of burial or committal, and the hour."),
        ]),
        page("arch-ack", 5, "ACKNOWLEDGEMENT", "arch-farewell", "arch-body", [
          heading("arch-ack-h", "Acknowledgement"),
          text("arch-ack-t", "Thanks to those who stood with the family."),
        ]),
        page("arch-custom", 6, "CUSTOM", "arch-farewell", "arch-body", [
          heading("arch-custom-h", "A note"),
          text("arch-custom-t", "Anything else the family wants kept with the rite."),
        ]),
        page("arch-back", 7, "BACK_COVER", null, "arch-cover", [
          text("arch-colo", "Held in prayer by the family.", { role: "colophon" }),
        ]),
      ]
    ),
  }),
];

export function getMemorybookTemplate(id: string): MemoryBookTemplate | undefined {
  return MEMORYBOOK_TEMPLATES.find((template) => template.id === id);
}
