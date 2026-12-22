/** Curated profile avatars — human portraits first, then abstract styles. */
export type PresetAvatarKind = "people" | "style";

export type PresetAvatar = {
  id: string;
  label: string;
  url: string;
  primary: string;
  secondary: string;
  kind: PresetAvatarKind;
};

export const HUMAN_AVATARS: PresetAvatar[] = [
  {
    "id": "person-ama",
    "label": "Ama",
    "url": "/avatars/people/person-ama.svg",
    "primary": "#0B8A83",
    "secondary": "#D4A63A",
    "kind": "people"
  },
  {
    "id": "person-kwame",
    "label": "Kwame",
    "url": "/avatars/people/person-kwame.svg",
    "primary": "#1E3A5F",
    "secondary": "#38BDF8",
    "kind": "people"
  },
  {
    "id": "person-efua",
    "label": "Efua",
    "url": "/avatars/people/person-efua.svg",
    "primary": "#BE123C",
    "secondary": "#FECDD3",
    "kind": "people"
  },
  {
    "id": "person-yaw",
    "label": "Yaw",
    "url": "/avatars/people/person-yaw.svg",
    "primary": "#0F766E",
    "secondary": "#99F6E4",
    "kind": "people"
  },
  {
    "id": "person-akua",
    "label": "Akua",
    "url": "/avatars/people/person-akua.svg",
    "primary": "#7C3AED",
    "secondary": "#DDD6FE",
    "kind": "people"
  },
  {
    "id": "person-kofi",
    "label": "Kofi",
    "url": "/avatars/people/person-kofi.svg",
    "primary": "#C2410C",
    "secondary": "#FDBA74",
    "kind": "people"
  },
  {
    "id": "person-adwoa",
    "label": "Adwoa",
    "url": "/avatars/people/person-adwoa.svg",
    "primary": "#9F1239",
    "secondary": "#FB7185",
    "kind": "people"
  },
  {
    "id": "person-mensah",
    "label": "Mensah",
    "url": "/avatars/people/person-mensah.svg",
    "primary": "#1D4ED8",
    "secondary": "#93C5FD",
    "kind": "people"
  },
  {
    "id": "person-serwaa",
    "label": "Serwaa",
    "url": "/avatars/people/person-serwaa.svg",
    "primary": "#A16207",
    "secondary": "#FEF08A",
    "kind": "people"
  },
  {
    "id": "person-nana",
    "label": "Nana",
    "url": "/avatars/people/person-nana.svg",
    "primary": "#155E75",
    "secondary": "#67E8F9",
    "kind": "people"
  },
  {
    "id": "person-afi",
    "label": "Afi",
    "url": "/avatars/people/person-afi.svg",
    "primary": "#831843",
    "secondary": "#F9A8D4",
    "kind": "people"
  },
  {
    "id": "person-kojo",
    "label": "Kojo",
    "url": "/avatars/people/person-kojo.svg",
    "primary": "#166534",
    "secondary": "#86EFAC",
    "kind": "people"
  },
  {
    "id": "person-esi",
    "label": "Esi",
    "url": "/avatars/people/person-esi.svg",
    "primary": "#6B21A8",
    "secondary": "#E9D5FF",
    "kind": "people"
  },
  {
    "id": "person-ibrahim",
    "label": "Ibrahim",
    "url": "/avatars/people/person-ibrahim.svg",
    "primary": "#0E7490",
    "secondary": "#A5F3FC",
    "kind": "people"
  },
  {
    "id": "person-maame",
    "label": "Maame",
    "url": "/avatars/people/person-maame.svg",
    "primary": "#B91C1C",
    "secondary": "#FCA5A5",
    "kind": "people"
  },
  {
    "id": "person-samuel",
    "label": "Samuel",
    "url": "/avatars/people/person-samuel.svg",
    "primary": "#1E40AF",
    "secondary": "#60A5FA",
    "kind": "people"
  },
  {
    "id": "person-akosua",
    "label": "Akosua",
    "url": "/avatars/people/person-akosua.svg",
    "primary": "#9A3412",
    "secondary": "#FDBA74",
    "kind": "people"
  },
  {
    "id": "person-daniel",
    "label": "Daniel",
    "url": "/avatars/people/person-daniel.svg",
    "primary": "#134E4A",
    "secondary": "#5EEAD4",
    "kind": "people"
  },
  {
    "id": "person-abena",
    "label": "Abena",
    "url": "/avatars/people/person-abena.svg",
    "primary": "#86198F",
    "secondary": "#F0ABFC",
    "kind": "people"
  },
  {
    "id": "person-joseph",
    "label": "Joseph",
    "url": "/avatars/people/person-joseph.svg",
    "primary": "#312E81",
    "secondary": "#A5B4FC",
    "kind": "people"
  },
  {
    "id": "person-fatima",
    "label": "Fatima",
    "url": "/avatars/people/person-fatima.svg",
    "primary": "#78350F",
    "secondary": "#FBBF24",
    "kind": "people"
  },
  {
    "id": "person-michael",
    "label": "Michael",
    "url": "/avatars/people/person-michael.svg",
    "primary": "#075985",
    "secondary": "#7DD3FC",
    "kind": "people"
  },
  {
    "id": "person-grace",
    "label": "Grace",
    "url": "/avatars/people/person-grace.svg",
    "primary": "#881337",
    "secondary": "#FDA4AF",
    "kind": "people"
  },
  {
    "id": "person-emmanuel",
    "label": "Emmanuel",
    "url": "/avatars/people/person-emmanuel.svg",
    "primary": "#3F6212",
    "secondary": "#BEF264",
    "kind": "people"
  }
];

export const STYLE_AVATARS: PresetAvatar[] = [
  {
    "id": "avatar-01",
    "label": "Teal Softie",
    "url": "/avatars/presets/avatar-01.svg",
    "primary": "#0B8A83",
    "secondary": "#D4A63A",
    "kind": "style"
  },
  {
    "id": "avatar-02",
    "label": "Blue Spark",
    "url": "/avatars/presets/avatar-02.svg",
    "primary": "#1D4ED8",
    "secondary": "#93C5FD",
    "kind": "style"
  },
  {
    "id": "avatar-03",
    "label": "Rose Bloom",
    "url": "/avatars/presets/avatar-03.svg",
    "primary": "#BE123C",
    "secondary": "#FECDD3",
    "kind": "style"
  },
  {
    "id": "avatar-04",
    "label": "Violet Mist",
    "url": "/avatars/presets/avatar-04.svg",
    "primary": "#7C3AED",
    "secondary": "#DDD6FE",
    "kind": "style"
  },
  {
    "id": "avatar-05",
    "label": "Amber Ember",
    "url": "/avatars/presets/avatar-05.svg",
    "primary": "#C2410C",
    "secondary": "#FDBA74",
    "kind": "style"
  },
  {
    "id": "avatar-06",
    "label": "Lagoon Glow",
    "url": "/avatars/presets/avatar-06.svg",
    "primary": "#0F766E",
    "secondary": "#99F6E4",
    "kind": "style"
  },
  {
    "id": "avatar-07",
    "label": "Golden Seed",
    "url": "/avatars/presets/avatar-07.svg",
    "primary": "#A16207",
    "secondary": "#FEF08A",
    "kind": "style"
  },
  {
    "id": "avatar-08",
    "label": "Navy Pulse",
    "url": "/avatars/presets/avatar-08.svg",
    "primary": "#1E3A5F",
    "secondary": "#38BDF8",
    "kind": "style"
  },
  {
    "id": "avatar-09",
    "label": "Crimson Petal",
    "url": "/avatars/presets/avatar-09.svg",
    "primary": "#9F1239",
    "secondary": "#FB7185",
    "kind": "style"
  },
  {
    "id": "avatar-10",
    "label": "Lime Grove",
    "url": "/avatars/presets/avatar-10.svg",
    "primary": "#365314",
    "secondary": "#A3E635",
    "kind": "style"
  },
  {
    "id": "avatar-11",
    "label": "Amethyst Mark",
    "url": "/avatars/presets/avatar-11.svg",
    "primary": "#4C1D95",
    "secondary": "#C4B5FD",
    "kind": "style"
  },
  {
    "id": "avatar-12",
    "label": "Copper Flame",
    "url": "/avatars/presets/avatar-12.svg",
    "primary": "#9A3412",
    "secondary": "#FDBA74",
    "kind": "style"
  },
  {
    "id": "avatar-13",
    "label": "Cyan Drift",
    "url": "/avatars/presets/avatar-13.svg",
    "primary": "#155E75",
    "secondary": "#67E8F9",
    "kind": "style"
  },
  {
    "id": "avatar-14",
    "label": "Magenta Dawn",
    "url": "/avatars/presets/avatar-14.svg",
    "primary": "#831843",
    "secondary": "#F9A8D4",
    "kind": "style"
  },
  {
    "id": "avatar-15",
    "label": "Cobalt Beam",
    "url": "/avatars/presets/avatar-15.svg",
    "primary": "#1E40AF",
    "secondary": "#60A5FA",
    "kind": "style"
  },
  {
    "id": "avatar-16",
    "label": "Forest Badge",
    "url": "/avatars/presets/avatar-16.svg",
    "primary": "#166534",
    "secondary": "#86EFAC",
    "kind": "style"
  },
  {
    "id": "avatar-17",
    "label": "Honey Crest",
    "url": "/avatars/presets/avatar-17.svg",
    "primary": "#B45309",
    "secondary": "#FCD34D",
    "kind": "style"
  },
  {
    "id": "avatar-18",
    "label": "Orchid Ring",
    "url": "/avatars/presets/avatar-18.svg",
    "primary": "#6B21A8",
    "secondary": "#E9D5FF",
    "kind": "style"
  },
  {
    "id": "avatar-19",
    "label": "Aqua Wave",
    "url": "/avatars/presets/avatar-19.svg",
    "primary": "#0E7490",
    "secondary": "#A5F3FC",
    "kind": "style"
  },
  {
    "id": "avatar-20",
    "label": "Scarlet Dot",
    "url": "/avatars/presets/avatar-20.svg",
    "primary": "#B91C1C",
    "secondary": "#FCA5A5",
    "kind": "style"
  },
  {
    "id": "avatar-21",
    "label": "Olive Peak",
    "url": "/avatars/presets/avatar-21.svg",
    "primary": "#3F6212",
    "secondary": "#BEF264",
    "kind": "style"
  },
  {
    "id": "avatar-22",
    "label": "Sky Capsule",
    "url": "/avatars/presets/avatar-22.svg",
    "primary": "#075985",
    "secondary": "#7DD3FC",
    "kind": "style"
  },
  {
    "id": "avatar-23",
    "label": "Fuchsia Halo",
    "url": "/avatars/presets/avatar-23.svg",
    "primary": "#86198F",
    "secondary": "#F0ABFC",
    "kind": "style"
  },
  {
    "id": "avatar-24",
    "label": "Bronze Star",
    "url": "/avatars/presets/avatar-24.svg",
    "primary": "#78350F",
    "secondary": "#FBBF24",
    "kind": "style"
  },
  {
    "id": "avatar-25",
    "label": "Jade Orbit",
    "url": "/avatars/presets/avatar-25.svg",
    "primary": "#134E4A",
    "secondary": "#5EEAD4",
    "kind": "style"
  },
  {
    "id": "avatar-26",
    "label": "Sand Temple",
    "url": "/avatars/presets/avatar-26.svg",
    "primary": "#713F12",
    "secondary": "#FDE68A",
    "kind": "style"
  },
  {
    "id": "avatar-27",
    "label": "Indigo Gem",
    "url": "/avatars/presets/avatar-27.svg",
    "primary": "#1E3A8A",
    "secondary": "#818CF8",
    "kind": "style"
  },
  {
    "id": "avatar-28",
    "label": "Blush Drop",
    "url": "/avatars/presets/avatar-28.svg",
    "primary": "#881337",
    "secondary": "#FDA4AF",
    "kind": "style"
  },
  {
    "id": "avatar-29",
    "label": "Emerald Face",
    "url": "/avatars/presets/avatar-29.svg",
    "primary": "#14532D",
    "secondary": "#4ADE80",
    "kind": "style"
  },
  {
    "id": "avatar-30",
    "label": "Ocean Frame",
    "url": "/avatars/presets/avatar-30.svg",
    "primary": "#0C4A6E",
    "secondary": "#38BDF8",
    "kind": "style"
  },
  {
    "id": "avatar-31",
    "label": "Lilac Twin",
    "url": "/avatars/presets/avatar-31.svg",
    "primary": "#5B21B6",
    "secondary": "#A78BFA",
    "kind": "style"
  },
  {
    "id": "avatar-32",
    "label": "Midnight Cluster",
    "url": "/avatars/presets/avatar-32.svg",
    "primary": "#312E81",
    "secondary": "#A5B4FC",
    "kind": "style"
  }
];

/** People first so the branding picker opens on relatable faces. */
export const PRESET_AVATARS: PresetAvatar[] = [...HUMAN_AVATARS, ...STYLE_AVATARS];

export function isPresetAvatarUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return PRESET_AVATARS.some((a) => a.url === url);
}

export function isUploadedAvatarUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^\/(uploads|api\/uploads)\//.test(url) || /^https?:\/\//i.test(url);
}

export function findPresetAvatar(url: string | null | undefined): PresetAvatar | undefined {
  if (!url) return undefined;
  return PRESET_AVATARS.find((a) => a.url === url);
}

/** Resolve the account avatar for chrome that expects a displayable URL. */
export function resolveAccountAvatarUrl(
  avatarUrl?: string | null,
  sessionImage?: string | null
): string | null {
  return avatarUrl || sessionImage || null;
}
