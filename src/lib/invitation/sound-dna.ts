/**
 * Catalogue sound identity.
 * A curated default may use a recording only once. Renames, trims, and the
 * canonical aliases in CANONICAL_BUNDLED_MUSIC count as the same recording.
 * When no unused licensed recording remains, the catalogue default is silent.
 * Organizer-selected music and already published event tracks are not rewritten here.
 */
import {
  CATALOG_MUSIC_IDENTITY,
  canonicalBundledMusicFile,
  getCatalogMusicProfile,
} from "@/lib/invitation/catalog-music-identity";
import { musicProfileUrl, type LayoutMusicProfile } from "@/lib/invitation/layout-music-identity";
import type { MusicSelection } from "@/lib/music/music-types";

export type CatalogueSoundStatus = "owner" | "withheld";

export interface CatalogueSoundAssignment {
  slug: string;
  recordingKey: string;
  status: CatalogueSoundStatus;
  ownerSlug: string;
  reason: string;
}

export function catalogueRecordingKey(profile: LayoutMusicProfile): string {
  return canonicalBundledMusicFile(profile.url ?? profile.bundledFile);
}

function ownerForGroup(slugs: string[]): string {
  const funeral = slugs.find((slug) => CATALOG_MUSIC_IDENTITY[slug]?.category === "funeral");
  return funeral ?? slugs[0];
}

export function catalogueSoundAssignments(): CatalogueSoundAssignment[] {
  const groups = new Map<string, string[]>();
  for (const [slug, profile] of Object.entries(CATALOG_MUSIC_IDENTITY)) {
    const key = catalogueRecordingKey(profile);
    const list = groups.get(key) ?? [];
    list.push(slug);
    groups.set(key, list);
  }

  const assignments: CatalogueSoundAssignment[] = [];
  for (const [recordingKey, slugs] of groups) {
    const ownerSlug = ownerForGroup(slugs);
    for (const slug of slugs) {
      const owns = slug === ownerSlug;
      assignments.push({
        slug,
        recordingKey,
        status: owns ? "owner" : "withheld",
        ownerSlug,
        reason: owns
          ? "This template owns the catalogue default for this recording."
          : `The recording is already the catalogue default for ${ownerSlug}. This template stays silent until a distinct licensed track exists.`,
      });
    }
  }
  return assignments.sort((a, b) => a.slug.localeCompare(b.slug));
}

const assignmentBySlug = new Map<string, CatalogueSoundAssignment>();

function assignments(): Map<string, CatalogueSoundAssignment> {
  if (assignmentBySlug.size === 0) {
    for (const row of catalogueSoundAssignments()) assignmentBySlug.set(row.slug, row);
  }
  return assignmentBySlug;
}

export function catalogueSoundAssignment(slug: string): CatalogueSoundAssignment | null {
  return assignments().get(slug) ?? null;
}

/** Playback profile for a catalogue default. Null means honest silence. */
export function exclusiveCatalogMusicProfile(slug: string | null | undefined): LayoutMusicProfile | null {
  if (!slug) return null;
  const profile = getCatalogMusicProfile(slug);
  const assignment = catalogueSoundAssignment(slug);
  if (!profile || !assignment || assignment.status !== "owner") return null;
  return profile;
}

export function buildExclusiveCatalogueMusicSelection(
  catalogSlug: string,
  options?: Partial<MusicSelection>
): MusicSelection | null {
  const profile = exclusiveCatalogMusicProfile(catalogSlug);
  if (!profile) return null;
  return {
    source: "library",
    libraryTrackId: profile.trackId,
    url: musicProfileUrl(profile),
    title: profile.title,
    startSec: profile.startSec,
    endSec: profile.endSec,
    originalDurationSec: profile.originalDurationSec ?? 260,
    autoPlay: true,
    loop: true,
    volume: profile.volume,
    fadeInSec: profile.fadeInSec,
    fadeOutSec: profile.fadeOutSec,
    ...options,
  };
}

export function sharedCatalogueRecordings(): Array<{
  recordingKey: string;
  ownerSlug: string;
  withheld: string[];
}> {
  const groups = new Map<string, CatalogueSoundAssignment[]>();
  for (const row of catalogueSoundAssignments()) {
    const list = groups.get(row.recordingKey) ?? [];
    list.push(row);
    groups.set(row.recordingKey, list);
  }
  return [...groups.entries()]
    .map(([recordingKey, rows]) => ({
      recordingKey,
      ownerSlug: rows.find((row) => row.status === "owner")?.slug ?? rows[0].slug,
      withheld: rows.filter((row) => row.status === "withheld").map((row) => row.slug),
    }))
    .filter((group) => group.withheld.length > 0);
}
