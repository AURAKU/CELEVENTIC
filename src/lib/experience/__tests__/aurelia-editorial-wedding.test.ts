import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";
import {
  AURELIA_CATALOG_SLUG,
  AURELIA_INTRO_ID,
  AURELIA_LAYOUT_SLUG,
  AURELIA_OPENING_ID,
  AURELIA_TRADITIONAL_ISO,
  AURELIA_TRADITIONAL_MAPS,
  AURELIA_WEDDING_DEFAULTS,
  AURELIA_WHITE_ISO,
  AURELIA_WHITE_MAPS,
  AURELIA_COUPLE_GALLERY,
  AURELIA_QR_CENTER,
  AURELIA_STORY_FALLBACK,
  SERAPHINE_CATALOG_SLUG,
  SERAPHINE_COUPLE_GALLERY,
  SERAPHINE_LOOKBOOK_GALLERY,
  SERAPHINE_GUEST_OUTFITS,
  SERAPHINE_GUEST_OUTFITS_PAIRS,
  SERAPHINE_GUEST_OUTFITS_GENTLEMEN,
  SERAPHINE_GUEST_OUTFIT_SLIDES,
  SERAPHINE_HERO_FALLBACK,
  SERAPHINE_INTRO_ID,
  SERAPHINE_LAYOUT_SLUG,
  SERAPHINE_MONOGRAM_PNG,
  SERAPHINE_OPENING_ID,
  SERAPHINE_THEME_DEFAULTS,
  SERAPHINE_TRADITIONAL_ISO,
  SERAPHINE_TRADITIONAL_MAP_IMAGE,
  SERAPHINE_TRADITIONAL_MAPS,
  SERAPHINE_WEDDING_DEFAULTS,
  SERAPHINE_WHITE_ISO,
  SERAPHINE_WHITE_MAP_IMAGE,
  SERAPHINE_WHITE_MAPS,
  aureliaGuestPhoneLinks,
  aureliaNavItems,
  aureliaSectionVisible,
  mergeAureliaWedding,
  resolveAureliaCountdownIso,
  resolveAureliaHeroImage,
  withAureliaAlbumQrCenter,
  withoutInvitationPauseDashes,
} from "@/lib/experience/aurelia-editorial";
import { getCatalogTemplate } from "@/lib/invitation-mvp/catalogue";
import { getDefaultDesignConfig } from "@/lib/invitation-templates";
import { getTemplateExperienceDNA } from "@/lib/experience/experience-engine-v2";
import { CATALOG_DEMO_IDENTITIES } from "@/lib/invitation-mvp/catalog-public-copy";
import { buildDirectionsUrl, toGoogleMapsDirectionsHref } from "@/lib/invitation/maps-utils";
import { calendarEventLocation, toMapsEmbedUrl } from "@/lib/invitation/calendar-utils";
import { getCatalogMusicProfile } from "@/lib/invitation/catalog-music-identity";
import { getLayoutMusicProfile, musicProfileUrl } from "@/lib/invitation/layout-music-identity";
import {
  AURELIA_INVITE_MUSIC,
  AURELIA_INVITE_MUSIC_DURATION_SEC,
  AURELIA_INVITE_MUSIC_TITLE,
  AURELIA_TRADITIONAL_PALETTE,
  SERAPHINE_INVITE_MUSIC,
  SERAPHINE_INVITE_MUSIC_DURATION_SEC,
  SERAPHINE_INVITE_MUSIC_TITLE,
} from "@/lib/experience/aurelia-editorial/preset";

const FORBIDDEN = /kofi|kamilia|\bk\s*&\s*k\b|anagkazo|bride'?s home|lovable\.app/i;

test("Aurelia couple, dates and venues stay original", () => {
  assert.equal(AURELIA_WEDDING_DEFAULTS.partnerOneName, "Enock");
  assert.equal(AURELIA_WEDDING_DEFAULTS.partnerTwoName, "Ruth");
  assert.equal(AURELIA_WEDDING_DEFAULTS.monogram, "E & R");
  assert.equal(AURELIA_WEDDING_DEFAULTS.heroTagline, "");
  assert.equal(AURELIA_WEDDING_DEFAULTS.storyEyebrow, "Our Beginning");
  assert.equal(AURELIA_WEDDING_DEFAULTS.storyTitle, "Our Story");
  assert.match(AURELIA_WEDDING_DEFAULTS.storyParagraphs[0] ?? "", /unexpected ways/);
  assert.equal(AURELIA_WEDDING_DEFAULTS.storySignature, "Enock & Ruth");
  assert.equal(AURELIA_WEDDING_DEFAULTS.dateDisplay, "October 2026");
  assert.equal(AURELIA_WEDDING_DEFAULTS.rsvpByLabel, "");
  assert.deepEqual(
    (AURELIA_WEDDING_DEFAULTS.rsvpContacts ?? []).map((item) => [item.name, item.phone]),
    [
      ["Ohene", "0246502998"],
      ["Prince", "0242547213"],
    ]
  );
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[0]?.weekday, "Thursday");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[0]?.dateLabel, "22 October 2026");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[0]?.timeLabel, "11:00 AM");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[0]?.venueName, "TLPCI, Solution Centre");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[0]?.startAtIso, "2026-10-22T11:00:00+00:00");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[1]?.weekday, "Saturday");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[1]?.dateLabel, "24 October 2026");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[1]?.timeLabel, "1:00 PM");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[1]?.venueName, "Ultimate Christian Ministry Tse-Addo");
  assert.equal(AURELIA_WEDDING_DEFAULTS.ceremonies[1]?.startAtIso, "2026-10-24T13:00:00+00:00");
  assert.equal(AURELIA_WEDDING_DEFAULTS.venues[1]?.venueName, "Ultimate Christian Ministry Tse-Addo");
  assert.equal(AURELIA_WEDDING_DEFAULTS.dressCodes[0]?.dateLabel, "Thursday, 22 October");
  assert.equal(AURELIA_WEDDING_DEFAULTS.dressCodes[1]?.dateLabel, "Saturday, 24 October");
  assert.match(AURELIA_TRADITIONAL_MAPS, /^https:\/\/maps\.app\.goo\.gl\//);
  assert.match(AURELIA_WHITE_MAPS, /^https:\/\/maps\.app\.goo\.gl\//);
  assert.ok(buildDirectionsUrl({ mapsLink: AURELIA_TRADITIONAL_MAPS }));
  assert.match(
    toMapsEmbedUrl(AURELIA_TRADITIONAL_MAPS, "TLPCI, Solution Centre") ?? "",
    /output=embed/
  );
  assert.equal(FORBIDDEN.test(JSON.stringify(AURELIA_WEDDING_DEFAULTS)), false);
});

test("Aurelia keeps October 2026 ceremony details even if stored copy says 2027", () => {
  const merged = mergeAureliaWedding({
    dateDisplay: "APRIL 2027",
    heroTagline: "The Covenant",
    partnerOneName: "Elorm",
    partnerTwoName: "Dansowaa",
    monogram: "E & D",
    storySignature: "Elorm & Dansowaa",
    ceremonies: [
      {
        id: "traditional",
        kicker: "Ceremony one",
        title: "The Traditional Ceremony",
        weekday: "Wednesday",
        dateLabel: "10 March 2027",
        timeLabel: "9:00 AM",
        venueName: "Placeholder Hall",
        address: "",
        mapsUrl: "https://maps.google.com",
        startAtIso: "2027-03-10T09:00:00.000Z",
      },
      {
        id: "white",
        kicker: "Ceremony two",
        title: "The White Wedding",
        weekday: "Friday",
        dateLabel: "12 March 2027",
        timeLabel: "4:00 PM",
        venueName: "Placeholder Chapel",
        address: "",
        mapsUrl: "https://maps.google.com",
        startAtIso: "2027-03-12T16:00:00.000Z",
      },
    ],
    venues: [
      {
        id: "white",
        eventLabel: "White Wedding",
        venueName: "Placeholder Chapel",
        mapsUrl: "https://maps.google.com",
      },
    ],
    dressCodes: [
      {
        id: "traditional",
        eventLabel: "Traditional Wedding",
        dateLabel: "Wednesday, 10 March",
        title: "Traditional Wedding",
        palette: [
          { name: "Champagne", hex: "#D8C09C" },
          { name: "Blush", hex: "#DDA8A0" },
          { name: "Terracotta", hex: "#B65A37" },
        ],
      },
    ],
  });
  assert.equal(merged.dateDisplay, "October 2026");
  assert.equal(merged.ceremonies[0]?.dateLabel, "22 October 2026");
  assert.equal(merged.ceremonies[0]?.timeLabel, "11:00 AM");
  assert.equal(merged.ceremonies[0]?.venueName, "TLPCI, Solution Centre");
  assert.equal(merged.ceremonies[0]?.startAtIso, AURELIA_TRADITIONAL_ISO);
  assert.match(merged.ceremonies[0]?.mapsUrl ?? "", /yMfDDtTU6BgxPrUaA/);
  assert.equal(merged.ceremonies[1]?.dateLabel, "24 October 2026");
  assert.equal(merged.ceremonies[1]?.timeLabel, "1:00 PM");
  assert.equal(merged.ceremonies[1]?.venueName, "Ultimate Christian Ministry Tse-Addo");
  assert.equal(merged.ceremonies[1]?.startAtIso, AURELIA_WHITE_ISO);
  assert.match(merged.ceremonies[1]?.mapsUrl ?? "", /F7wWqsUF7aH2efU96/);
  assert.equal(merged.venues[0]?.venueName, "Ultimate Christian Ministry Tse-Addo");
  assert.equal(merged.dressCodes[0]?.dateLabel, "Thursday, 22 October");
  assert.deepEqual(
    (merged.dressCodes[0]?.palette ?? []).map((swatch) => swatch.name),
    ["Chamoisee", "Kobicha", "Black Bean", "Licorice", "Smoky Black"]
  );
  assert.equal(
    (merged.dressCodes[0]?.palette ?? []).some((swatch) => /champagne|blush|terracotta/i.test(swatch.name)),
    false
  );
  assert.doesNotMatch(JSON.stringify(merged.ceremonies), /2027/);
  assert.doesNotMatch(merged.dateDisplay, /2027/);
  assert.equal(merged.heroTagline, "");
  assert.equal(merged.partnerOneName, "Enock");
  assert.equal(merged.partnerTwoName, "Ruth");
  assert.equal(merged.monogram, "E & R");
  assert.equal(merged.storySignature, "Enock & Ruth");
  const inviteSrc = readFileSync(
    "src/components/invitation/templates/aurelia-editorial-wedding.tsx",
    "utf8"
  );
  assert.doesNotMatch(inviteSrc, /heroTagline/);
});

test("Aurelia resolver hides empty sections and keeps defaults", () => {
  const hidden = mergeAureliaWedding({
    storyParagraphs: [],
    ceremonies: [],
    venues: [],
    dressCodes: [],
    journey: [],
    faqs: [],
    giftsTitle: "",
    giftsLede: "",
    giftsDetails: "",
    sections: { story: { visible: false } },
  });
  assert.equal(aureliaSectionVisible(hidden, "story"), false);
  assert.equal(aureliaSectionVisible(hidden, "celebrations"), false);
  assert.equal(aureliaSectionVisible(hidden, "gifts"), false);
  const merged = mergeAureliaWedding({ partnerOneName: "  " });
  assert.equal(merged.partnerOneName, "Enock");
  assert.equal(merged.ceremonies.length, 2);
  assert.equal(aureliaSectionVisible(mergeAureliaWedding(), "venues"), false);
  assert.equal(aureliaSectionVisible(mergeAureliaWedding(), "journey"), false);
  assert.equal(
    aureliaSectionVisible(
      mergeAureliaWedding({
        sections: { journey: { visible: true } },
        journey: [{ id: "x", title: "Growing together", imageUrl: "/templates/aurelia/journey-02.jpg" }],
      }),
      "journey"
    ),
    true
  );
  assert.equal(
    aureliaSectionVisible(
      mergeAureliaWedding({
        venues: [
          {
            id: "hotel",
            eventLabel: "Guest stay",
            venueName: "The Oak Hotel",
            address: "Airport City, Accra",
          },
        ],
      }),
      "venues"
    ),
    true
  );
});

test("Aurelia catalog DNA is unique and wired into default design", () => {
  const catalog = getCatalogTemplate(AURELIA_CATALOG_SLUG);
  assert.ok(catalog);
  assert.equal(catalog?.layoutSlug, AURELIA_LAYOUT_SLUG);
  assert.equal(catalog?.experienceOverrides?.introVariant, AURELIA_INTRO_ID);
  assert.equal(catalog?.experienceOverrides?.openingExperience, AURELIA_OPENING_ID);
  const dna = getTemplateExperienceDNA(AURELIA_LAYOUT_SLUG);
  assert.equal(dna.openingExperience, AURELIA_OPENING_ID);
  const design = getDefaultDesignConfig(AURELIA_CATALOG_SLUG);
  assert.equal(design.layout, AURELIA_LAYOUT_SLUG);
  assert.equal(design.experience?.aureliaWedding?.partnerOneName, "Enock");
  assert.equal(design.experience?.introVariant, AURELIA_INTRO_ID);
  assert.equal(design.experience?.openingExperience, AURELIA_OPENING_ID);
  const demo = CATALOG_DEMO_IDENTITIES[AURELIA_CATALOG_SLUG];
  assert.match(demo.hostName, /Selene Addae/);
  assert.match(demo.hostName, /Raphael Quaye/);
  assert.equal(/enock|\bruth\b/i.test(JSON.stringify(demo)), false);
  assert.equal(FORBIDDEN.test(JSON.stringify(demo)), false);
});

test("Aurelia files never import Forever Afaris or screenshot assets", () => {
  const files = [
    "src/components/invitation/templates/aurelia-editorial-wedding.tsx",
    "src/components/experience/aurelia-editorial/aurelia-editorial-opening.tsx",
    "src/lib/experience/aurelia-editorial/preset.ts",
  ];
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    assert.doesNotMatch(src, /forever-afaris/);
    assert.doesNotMatch(src, /lovable\.app/);
    assert.doesNotMatch(src, /kofi|kamilia/i);
  }
});

test("Aurelia guest invitations omit the shared place card", () => {
  const src = readFileSync("src/components/invitation/invitation-renderer.tsx", "utf8");
  assert.match(src, /isAureliaEditorialLayout/);
  assert.match(src, /templateOmitsSharedPlaceCard/);
  assert.match(src, /!templateOmitsSharedPlaceCard/);
});

test("Aurelia hero prefers host photo and falls back to dummy photograph", () => {
  assert.match(AURELIA_WEDDING_DEFAULTS.heroImageUrl ?? "", /\/templates\/aurelia\/hero\.jpg$/);
  assert.equal(
    resolveAureliaHeroImage({
      heroImageUrl: AURELIA_WEDDING_DEFAULTS.heroImageUrl,
      coverImageUrl: "https://cdn.example.com/ethan-amara-cover.jpg",
    }),
    "https://cdn.example.com/ethan-amara-cover.jpg"
  );
  assert.equal(
    resolveAureliaHeroImage({
      heroImageUrl: AURELIA_WEDDING_DEFAULTS.heroImageUrl,
      mediaHeroUrl: "https://cdn.example.com/studio-hero.jpg",
      coverImageUrl: "https://cdn.example.com/cover.jpg",
    }),
    "https://cdn.example.com/studio-hero.jpg"
  );
  assert.equal(
    resolveAureliaHeroImage({
      heroImageUrl: "/templates/aurelia/hero.svg",
    }),
    "/templates/aurelia/hero.jpg"
  );
  assert.equal(
    resolveAureliaHeroImage({
      heroImageUrl: "/templates/seraphine/hero.jpg",
      coverImageUrl: "/templates/aurelia/hero.jpg",
      fallback: "/templates/seraphine/hero.jpg",
    }),
    "/templates/seraphine/hero.jpg"
  );
  assert.equal(
    resolveAureliaHeroImage({
      heroImageUrl: "/templates/seraphine/hero.jpg",
      mediaHeroUrl: "/templates/seraphine/hero.jpg",
      coverImageUrl: "https://cdn.example.com/event-hero.jpg",
      fallback: "/templates/seraphine/hero.jpg",
    }),
    "https://cdn.example.com/event-hero.jpg"
  );
  const heroStat = statSync("public/templates/aurelia/hero.jpg");
  const storyStat = statSync("public/templates/aurelia/story.jpg");
  assert.equal(heroStat.size, 112938, "hero photograph must stay the original unprocessed file");
  assert.equal(storyStat.size, 139599, "story photograph must stay the original unprocessed file");
  for (const name of ["journey-01.jpg", "journey-02.jpg", "journey-03.jpg", "journey-04.jpg"]) {
    assert.ok(statSync(`public/templates/aurelia/${name}`).size > 150_000);
  }
  assert.equal(AURELIA_WEDDING_DEFAULTS.journey.length, 0);
  assert.equal(AURELIA_WEDDING_DEFAULTS.sections?.journey?.visible, false);
});

test("Aurelia guest wishes use an editorial skin, not the shared rose card", () => {
  const wishesSrc = readFileSync("src/components/guest-portal/guest-wishes-card.tsx", "utf8");
  assert.match(wishesSrc, /isAureliaEditorialLayout/);
  assert.match(wishesSrc, /aurelia-guest-wishes/);
  assert.match(wishesSrc, /invite\.wishes_aurelia_submit/);
  assert.match(wishesSrc, /aureliaFamilyDefaults/);
  assert.match(wishesSrc, /SERAPHINE_LAYOUT_SLUG/);
  const css = readFileSync("src/components/guest-portal/aurelia-guest-wishes.module.css", "utf8");
  assert.match(css, /--font-cinzel/);
  assert.match(css, /--font-playfair/);
  assert.match(css, /--font-cormorant/);
  assert.match(css, /\.seraphine/);
  assert.match(css, /#4a6350|#4A6350/);
});

test("Aurelia plays Ordinary as the invitation score", () => {
  const catalog = getCatalogMusicProfile(AURELIA_CATALOG_SLUG);
  const layout = getLayoutMusicProfile(AURELIA_LAYOUT_SLUG);
  assert.equal(catalog?.title, AURELIA_INVITE_MUSIC_TITLE);
  assert.equal(catalog?.url, AURELIA_INVITE_MUSIC);
  assert.equal(musicProfileUrl(catalog!), AURELIA_INVITE_MUSIC);
  assert.equal(catalog?.startSec, 0);
  assert.equal(catalog?.endSec, AURELIA_INVITE_MUSIC_DURATION_SEC);
  assert.equal(layout.title, AURELIA_INVITE_MUSIC_TITLE);
  assert.equal(musicProfileUrl(layout), AURELIA_INVITE_MUSIC);
  assert.equal(existsSync("public/templates/aurelia/ordinary.mp3"), true);
  assert.equal(AURELIA_COUPLE_GALLERY.length, 6);
  assert.equal(AURELIA_COUPLE_GALLERY[0], AURELIA_STORY_FALLBACK);
  for (const url of AURELIA_COUPLE_GALLERY) {
    assert.equal(existsSync(`public${url}`), true, url);
  }
  assert.equal(existsSync(`public${AURELIA_QR_CENTER}`), true);
  assert.ok(statSync(`public${AURELIA_QR_CENTER}`).size > 10_000);
  assert.ok(statSync("public/templates/aurelia/ordinary.mp3").size > 1_000_000);
  assert.equal(readFileSync("public/templates/aurelia/ordinary.mp3").subarray(0, 3).toString("ascii"), "ID3");
  const runtimeSrc = readFileSync(
    "src/app/dev/aurelia-editorial-wedding/aurelia-editorial-runtime-client.tsx",
    "utf8"
  );
  assert.match(runtimeSrc, /musicAutoplay:\s*true/);
  assert.match(runtimeSrc, /musicAutoplay\n/);
  const wrapperSrc = readFileSync(
    "src/components/invitation-os/premium-invite-wrapper.tsx",
    "utf8"
  );
  assert.match(wrapperSrc, /if \(next === "portal"\) \{\s*void startAudio\(\);/);
});

test("Seraphine plays Canon in D as the invitation score", () => {
  const catalog = getCatalogMusicProfile(SERAPHINE_CATALOG_SLUG);
  const layout = getLayoutMusicProfile(SERAPHINE_LAYOUT_SLUG);
  assert.equal(catalog?.title, SERAPHINE_INVITE_MUSIC_TITLE);
  assert.equal(catalog?.url, SERAPHINE_INVITE_MUSIC);
  assert.equal(musicProfileUrl(catalog!), SERAPHINE_INVITE_MUSIC);
  assert.equal(catalog?.startSec, 0);
  assert.equal(catalog?.endSec, SERAPHINE_INVITE_MUSIC_DURATION_SEC);
  assert.equal(layout.title, SERAPHINE_INVITE_MUSIC_TITLE);
  assert.equal(musicProfileUrl(layout), SERAPHINE_INVITE_MUSIC);
  assert.notEqual(SERAPHINE_INVITE_MUSIC, AURELIA_INVITE_MUSIC);
  assert.equal(existsSync("public/templates/seraphine/canon-in-d.mp3"), true);
  assert.ok(statSync("public/templates/seraphine/canon-in-d.mp3").size > 1_000_000);
  assert.equal(readFileSync("public/templates/seraphine/canon-in-d.mp3").subarray(0, 3).toString("ascii"), "ID3");
});

test("Aurelia traditional color option uses the approved brown palette", () => {
  const palette = AURELIA_WEDDING_DEFAULTS.dressCodes[0]?.palette ?? [];
  assert.deepEqual(
    palette.map((swatch) => [swatch.name, swatch.hex.toUpperCase()]),
    AURELIA_TRADITIONAL_PALETTE.map((swatch) => [swatch.name, swatch.hex.toUpperCase()])
  );
  assert.deepEqual(
    palette.map((swatch) => swatch.hex.toUpperCase()),
    ["#A7795E", "#6E3C19", "#34170D", "#230F08", "#110703"]
  );
  const mergedPalette = mergeAureliaWedding({
    dressCodes: [
      {
        id: "traditional",
        eventLabel: "Traditional Wedding",
        dateLabel: "Friday, 9 April",
        title: "Traditional Wedding",
        palette: [
          { name: "Champagne", hex: "#D8C09C" },
          { name: "Blush", hex: "#DDA8A0" },
          { name: "Terracotta", hex: "#B65A37" },
        ],
      },
    ],
  }).dressCodes[0]?.palette ?? [];
  assert.deepEqual(
    mergedPalette.map((swatch) => swatch.name),
    ["Chamoisee", "Kobicha", "Black Bean", "Licorice", "Smoky Black"]
  );
});

test("Aurelia invitation hosts Memory Vault as The Album", () => {
  assert.equal(AURELIA_WEDDING_DEFAULTS.albumEyebrow, "From your lens");
  assert.equal(AURELIA_WEDDING_DEFAULTS.albumTitle, "The Album");
  assert.match(AURELIA_WEDDING_DEFAULTS.albumLede, /shared album/i);
  assert.equal(AURELIA_WEDDING_DEFAULTS.albumUploadCta, "Open the lens");
  assert.equal(AURELIA_WEDDING_DEFAULTS.albumViewCta, "View the album");
  assert.equal(aureliaSectionVisible(mergeAureliaWedding(), "album"), true);
  assert.equal(
    aureliaSectionVisible(mergeAureliaWedding({ sections: { album: { visible: false } } }), "album"),
    false
  );
  const nav = aureliaNavItems(mergeAureliaWedding());
  assert.deepEqual(
    nav.map((item) => item.id),
    ["home", "story", "celebrations", "dress", "album", "gifts", "rsvp"]
  );
  const templateSrc = readFileSync(
    "src/components/invitation/templates/aurelia-editorial-wedding.tsx",
    "utf8"
  );
  assert.match(templateSrc, /AureliaMemoryAlbum/);
  assert.match(templateSrc, /memoryUploadUrl/);
  assert.match(templateSrc, /id="aurelia-album"/);
  const albumSrc = readFileSync(
    "src/components/invitation/templates/aurelia-memory-album.tsx",
    "utf8"
  );
  assert.doesNotMatch(albumSrc, /forever-afaris/);
  assert.match(albumSrc, /liveAlbumPaths/);
  assert.match(albumSrc, /resolvedAlbum/);
  assert.match(albumSrc, /live\.album/);
  assert.match(albumSrc, /href=\{resolvedAlbum\}/);
  assert.match(albumSrc, /<a\s+className=\{styles\.albumGhost\}/);
  assert.match(albumSrc, /target="_top"/);
  assert.match(albumSrc, /window\.open\(resolvedAlbum, "_self"\)/);
  assert.doesNotMatch(albumSrc, /openAlbum/);
  assert.doesNotMatch(albumSrc, /className=\{styles\.albumGhost\}[\s\S]*aria-expanded/);
  assert.match(albumSrc, /CELEVENTIC_OFFICIAL_LOGO/);
  assert.doesNotMatch(albumSrc, /templates\/aurelia\/hero\.jpg/);
  assert.doesNotMatch(albumSrc, /Album QR activates when this invitation is published/);
  assert.doesNotMatch(
    readFileSync("src/components/guest-portal/guest-wishes-card.tsx", "utf8"),
    /#aurelia-album/
  );
  const liveAlbumUi = readFileSync("src/components/memory/live-album-experience.tsx", "utf8");
  assert.match(liveAlbumUi, /canModerate/);
  assert.match(liveAlbumUi, /method: "DELETE"/);
  assert.match(liveAlbumUi, /\{canModerate \?/);
  assert.match(liveAlbumUi, /stageRemove/);
  assert.match(liveAlbumUi, /invite\.album_confirm_remove/);
  assert.match(liveAlbumUi, /setOpenId\(item\.id\)/);
  assert.match(liveAlbumUi, /invite\.album_close_photo/);
  assert.match(liveAlbumUi, /role="dialog"/);
  assert.match(
    readFileSync("src/components/memory/live-album-experience.module.css", "utf8"),
    /minmax\(9\.75rem, 1fr\)/
  );
  const liveAlbumRoute = readFileSync("src/app/api/memory/live-album/[key]/[itemId]/route.ts", "utf8");
  assert.match(liveAlbumRoute, /canRemoveLiveAlbumMedia/);
  assert.match(liveAlbumRoute, /Only an admin or the organizer/);
  assert.match(
    readFileSync("src/lib/memory/live-album-store.ts", "utf8"),
    /storeUploadFile\("memory-live"/
  );
});

test("Seraphine is an isolated Aurelia-family duplicate for Kojo and Fafa", () => {
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.partnerOneName, "Kojo");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.partnerTwoName, "Fafa");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.monogram, "K & F");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dateDisplay, "13 | 14 November 2026");
  assert.equal(
    resolveAureliaCountdownIso(SERAPHINE_WEDDING_DEFAULTS.ceremonies, SERAPHINE_WHITE_ISO),
    SERAPHINE_TRADITIONAL_ISO
  );
  assert.equal(
    resolveAureliaCountdownIso(
      [
        SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]!,
        SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]!,
      ],
      SERAPHINE_WHITE_ISO
    ),
    SERAPHINE_TRADITIONAL_ISO
  );
  assert.equal(SERAPHINE_TRADITIONAL_ISO, "2026-11-13T10:00:00+00:00");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.heroTagline, "");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.rsvpTitle, "RSVP");
  assert.deepEqual(
    (SERAPHINE_WEDDING_DEFAULTS.rsvpContacts ?? []).map((item) => [item.name, item.phone]),
    [
      ["Esther", "+233 54 943 6196"],
      ["Vivian", "+233 54 556 3915"],
      ["Ella", "+233 24 769 0263"],
    ]
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.rsvpShowPhone, false);
  assert.equal(
    mergeAureliaWedding({ rsvpShowPhone: true }, SERAPHINE_WEDDING_DEFAULTS).rsvpShowPhone,
    false
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.title, "Traditional Ceremony");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.weekday, "Friday");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.dateLabel, "13 November 2026");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.timeLabel, "10:00 AM");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.venueName, "Westville Homes");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.address, "20 Onyasia Street, West Legon");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.mapsUrl, SERAPHINE_TRADITIONAL_MAPS);
  assert.match(SERAPHINE_TRADITIONAL_MAPS, /Westville|Onyasia/);
  assert.equal(
    mergeAureliaWedding(
      {
        ceremonies: [
          {
            id: "traditional",
            kicker: "Ceremony one",
            title: "Traditional Ceremony",
            weekday: "Friday",
            dateLabel: "13 November 2026",
            timeLabel: "10:00 AM",
            venueName: "Westville Homes",
            address: "20 Onyasia Street, West Legon",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).ceremonies.find((item) => item.id === "traditional")?.mapsUrl,
    SERAPHINE_TRADITIONAL_MAPS
  );
  assert.ok(buildDirectionsUrl({ mapsLink: SERAPHINE_TRADITIONAL_MAPS }));
  assert.match(
    toMapsEmbedUrl(SERAPHINE_TRADITIONAL_MAPS, "Westville Homes") ?? "",
    /5\.653355/
  );
  assert.match(
    toGoogleMapsDirectionsHref(SERAPHINE_TRADITIONAL_MAPS) ?? "",
    /destination=5\.653355/
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.venues[0]?.mapsUrl, SERAPHINE_TRADITIONAL_MAPS);
  assert.equal(SERAPHINE_TRADITIONAL_MAP_IMAGE, "/templates/seraphine/westville-homes-map.jpg");
  assert.equal(existsSync("public/templates/seraphine/westville-homes-map.jpg"), true);
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /SERAPHINE_TRADITIONAL_MAP_IMAGE/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /SERAPHINE_WHITE_MAP_IMAGE/
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.mapsUrl, SERAPHINE_WHITE_MAPS);
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.address, "Adjacent to 335 Place, Dzorwulu");
  assert.match(SERAPHINE_WHITE_MAPS, /Forest Grove|Dzorwulu|335/);
  assert.match(SERAPHINE_WHITE_MAPS, /5\.621568/);
  assert.match(
    toMapsEmbedUrl(SERAPHINE_WHITE_MAPS, "The Forest Grove Event") ?? "",
    /5\.621568/
  );
  assert.match(
    toGoogleMapsDirectionsHref(SERAPHINE_WHITE_MAPS) ?? "",
    /destination=5\.621568/
  );
  assert.equal(
    calendarEventLocation(
      SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.venueName,
      SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.address
    ),
    "The Forest Grove Event, Adjacent to 335 Place, Dzorwulu"
  );
  assert.equal(
    calendarEventLocation(
      SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.venueName,
      SERAPHINE_WEDDING_DEFAULTS.ceremonies[0]?.address
    ),
    "Westville Homes, 20 Onyasia Street, West Legon"
  );
  assert.equal(SERAPHINE_WHITE_MAP_IMAGE, "/templates/seraphine/forest-grove-map.jpg");
  assert.equal(existsSync("public/templates/seraphine/forest-grove-map.jpg"), true);
  assert.ok(buildDirectionsUrl({ mapsLink: SERAPHINE_WHITE_MAPS }));
  assert.equal(
    mergeAureliaWedding(
      {
        ceremonies: [
          {
            id: "white",
            kicker: "Ceremony two",
            title: "Wedding Ceremony",
            weekday: "Saturday",
            dateLabel: "14 November 2026",
            timeLabel: "Details to be announced",
            venueName: "The Forest Grove Event",
            address: "",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).ceremonies.find((item) => item.id === "white")?.mapsUrl,
    SERAPHINE_WHITE_MAPS
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.title, "Wedding Ceremony");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.dateLabel, "14 November 2026");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.timeLabel, "3:00 PM");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.venueName, "The Forest Grove Event");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.ceremonies[1]?.startAtIso, SERAPHINE_WHITE_ISO);
  assert.equal(SERAPHINE_WHITE_ISO, "2026-11-14T15:00:00+00:00");
  assert.equal(
    mergeAureliaWedding(
      {
        ceremonies: [
          {
            id: "white",
            kicker: "Ceremony two",
            title: "Wedding Ceremony",
            weekday: "Saturday",
            dateLabel: "14 November 2026",
            timeLabel: "Details to be announced",
            venueName: "The Forest Grove Event",
            address: "Adjacent to 335 Place, Dzorwulu",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).ceremonies.find((item) => item.id === "white")?.startAtIso,
    SERAPHINE_WHITE_ISO
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /SetReminderButton/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /countdownDates[\s\S]*13[\s\S]*14 November 2026/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /data-testid="seraphine-countdown"/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8"),
    /SeraphineHourglass/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/seraphine-hourglass.tsx", "utf8"),
    /SERAPHINE_HOURGLASS_MS/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/seraphine-hourglass.tsx", "utf8"),
    /invite\.seraphine_hour_come/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/seraphine-hourglass.tsx", "utf8"),
    /invite\.seraphine_glass_promise/
  );
  assert.equal(existsSync("src/components/invitation/templates/seraphine-hourglass.module.css"), true);
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.module.css", "utf8"),
    /--seraphine-portrait/
  );
  assert.match(
    readFileSync("src/hooks/use-countdown.ts", "utf8"),
    /remainingMs/
  );
  assert.equal(
    mergeAureliaWedding(
      {
        ceremonies: [
          {
            id: "white",
            kicker: "Ceremony two",
            title: "The White Wedding",
            weekday: "Sunday",
            dateLabel: "1 January 2030",
            timeLabel: "Noon",
            venueName: "Placeholder Chapel",
            address: "",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).ceremonies.find((item) => item.id === "white")?.title,
    "Wedding Ceremony"
  );
  assert.equal(
    mergeAureliaWedding(
      {
        ceremonies: [
          {
            id: "white",
            kicker: "Ceremony two",
            title: "The White Wedding",
            weekday: "Sunday",
            dateLabel: "1 January 2030",
            timeLabel: "Noon",
            venueName: "Placeholder Chapel",
            address: "",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).ceremonies.find((item) => item.id === "white")?.venueName,
    "The Forest Grove Event"
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[0]?.title, "Traditional Dress Code");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[0]?.scriptLine, "Tropical Theme");
  assert.deepEqual(SERAPHINE_WEDDING_DEFAULTS.dressCodes[0]?.palette, []);
  assert.deepEqual(
    mergeAureliaWedding(
      {
        dressCodes: [
          {
            id: "traditional",
            eventLabel: "Traditional Ceremony",
            dateLabel: "Friday, 13 November",
            title: "Traditional Dress Code",
            palette: [
              { name: "Deep Leafy Green", hex: "#1F4D32" },
              { name: "Berry Wine", hex: "#8B1E4A" },
            ],
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).dressCodes[0]?.palette,
    []
  );
  assert.equal(
    SERAPHINE_WEDDING_DEFAULTS.dressCodes.some((item) => item.title === "Wedding Colour Theme"),
    false
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.id, "outfits");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.title, "Wedding Guest Outfits");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.scriptLine, "Dress Code: Garden Soirée");
  assert.match(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.note ?? "", /Ladies. Florals & Fascinators/);
  assert.match(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.note ?? "", /Gentlemen. Suited & Sophisticated/);
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.imageUrl, SERAPHINE_GUEST_OUTFITS);
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.dressCodes[1]?.gentlemenImageUrl, SERAPHINE_GUEST_OUTFITS_GENTLEMEN);
  assert.equal(SERAPHINE_GUEST_OUTFITS_GENTLEMEN, "/templates/seraphine/guest-outfits-gentlemen.jpg");
  assert.equal(SERAPHINE_GUEST_OUTFITS_PAIRS, "/templates/seraphine/guest-outfits-pairs.jpg");
  assert.deepEqual(
    SERAPHINE_GUEST_OUTFIT_SLIDES.map((slide) => slide.id),
    ["ladies", "gentlemen"]
  );
  assert.equal(existsSync("public/templates/seraphine/guest-outfits-pairs.jpg"), true);
  assert.equal(existsSync("public/templates/seraphine/guest-outfits-gentlemen.jpg"), true);
  assert.equal(
    mergeAureliaWedding({}, SERAPHINE_WEDDING_DEFAULTS).dressCodes[1]?.scriptLine,
    "Dress Code: Garden Soirée"
  );
  assert.match(
    mergeAureliaWedding({}, SERAPHINE_WEDDING_DEFAULTS).dressCodes[1]?.note ?? "",
    /Ladies. Florals & Fascinators/
  );
  assert.equal(
    mergeAureliaWedding({}, SERAPHINE_WEDDING_DEFAULTS).dressCodes[1]?.imageUrl,
    SERAPHINE_GUEST_OUTFITS
  );
  assert.equal(
    mergeAureliaWedding(
      {
        dressCodes: [
          {
            id: "white",
            eventLabel: "Wedding Ceremony",
            dateLabel: "Saturday, 14 November",
            title: "Wedding Colour Theme",
          },
        ],
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).dressCodes.some((item) => item.id === "white" || item.title === "Wedding Colour Theme"),
    false
  );
  assert.equal(existsSync("public/templates/seraphine/guest-outfits-board.jpg"), true);
  assert.equal(AURELIA_WEDDING_DEFAULTS.partnerOneName, "Enock");
  assert.equal(AURELIA_WEDDING_DEFAULTS.monogram, "E & R");
  assert.notEqual(AURELIA_WEDDING_DEFAULTS.storyEyebrow, SERAPHINE_WEDDING_DEFAULTS.storyEyebrow);
  assert.equal(AURELIA_WEDDING_DEFAULTS.storyEyebrow, "Our Beginning");
  assert.equal(AURELIA_WEDDING_DEFAULTS.storyTitle, "Our Story");
  assert.equal(aureliaSectionVisible(mergeAureliaWedding(null, SERAPHINE_WEDDING_DEFAULTS), "gifts"), true);
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.giftsTitle, "Gift the Couple");
  assert.match(SERAPHINE_WEDDING_DEFAULTS.giftsLede, /cash gift/i);
  assert.equal(
    mergeAureliaWedding(
      {
        giftsTitle: "",
        giftsLede: "",
        giftsDetails: "",
        sections: { gifts: { visible: false } },
      },
      SERAPHINE_WEDDING_DEFAULTS
    ).giftsTitle,
    "Gift the Couple"
  );
  assert.equal(
    aureliaSectionVisible(
      mergeAureliaWedding(
        {
          giftsTitle: "",
          giftsLede: "",
          giftsDetails: "",
          sections: { gifts: { visible: false } },
        },
        SERAPHINE_WEDDING_DEFAULTS
      ),
      "gifts"
    ),
    true
  );
  assert.ok(
    aureliaNavItems(mergeAureliaWedding(null, SERAPHINE_WEDDING_DEFAULTS)).some((item) => item.id === "gifts")
  );
  const seraphineNav = aureliaNavItems(mergeAureliaWedding(null, SERAPHINE_WEDDING_DEFAULTS));
  assert.equal(seraphineNav.find((item) => item.id === "story")?.label, "Our Journey");
  assert.equal(seraphineNav.some((item) => item.id === "journey"), false);
  assert.equal(
    aureliaNavItems(mergeAureliaWedding()).find((item) => item.id === "story")?.label,
    "Our Story"
  );

  const catalog = getCatalogTemplate(SERAPHINE_CATALOG_SLUG);
  assert.ok(catalog);
  assert.equal(catalog?.layoutSlug, SERAPHINE_LAYOUT_SLUG);
  assert.equal(catalog?.name, "Seraphine Champagne Wedding");
  assert.equal(catalog?.listed, false);
  assert.notEqual(catalog?.layoutSlug, AURELIA_LAYOUT_SLUG);

  const seraphineDesign = getDefaultDesignConfig(SERAPHINE_CATALOG_SLUG);
  const aureliaDesign = getDefaultDesignConfig(AURELIA_CATALOG_SLUG);
  assert.equal(seraphineDesign.layout, SERAPHINE_LAYOUT_SLUG);
  assert.equal(aureliaDesign.layout, AURELIA_LAYOUT_SLUG);
  assert.equal(seraphineDesign.experience?.aureliaWedding?.partnerOneName, "Kojo");
  assert.equal(aureliaDesign.experience?.aureliaWedding?.partnerOneName, "Enock");
  assert.equal(seraphineDesign.experience?.introVariant, SERAPHINE_INTRO_ID);
  assert.equal(seraphineDesign.experience?.openingExperience, SERAPHINE_OPENING_ID);
  assert.equal(aureliaDesign.experience?.introVariant, AURELIA_INTRO_ID);
  assert.equal(aureliaDesign.experience?.openingExperience, AURELIA_OPENING_ID);

  const demo = CATALOG_DEMO_IDENTITIES[SERAPHINE_CATALOG_SLUG];
  assert.match(demo.hostName, /Nhyira Owusu/);
  assert.match(demo.hostName, /Elikem Tetteh/);
  assert.equal(/kojo|\bfafa\b/i.test(JSON.stringify(demo)), false);
  assert.equal(FORBIDDEN.test(JSON.stringify(demo)), false);
  assert.equal(FORBIDDEN.test(JSON.stringify(SERAPHINE_WEDDING_DEFAULTS)), false);
  assert.doesNotMatch(JSON.stringify(SERAPHINE_WEDDING_DEFAULTS), /Enock|Ruth|TLPCI|Tse-Addo|Ohene|Prince/i);
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.monogramImageUrl, "/templates/seraphine/monogram-lockup.jpg");
  assert.equal(
    mergeAureliaWedding(
      { monogramImageUrl: "/templates/seraphine/monogram.svg" },
      SERAPHINE_WEDDING_DEFAULTS
    ).monogramImageUrl,
    "/templates/seraphine/monogram-lockup.jpg"
  );
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.storyEyebrow, "Moments");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.storyTitle, "Our Journey");
  assert.equal(existsSync("public/templates/seraphine/monogram-lockup.jpg"), true);
  assert.equal(existsSync("public/templates/seraphine/monogram-qr.png"), true);
  assert.equal(existsSync("public/templates/seraphine/hero.jpg"), true);
  assert.ok(statSync("public/templates/seraphine/hero.jpg").size > 50_000);
  assert.equal(
    SERAPHINE_LOOKBOOK_GALLERY.includes("/templates/seraphine/couple/11-studio-black.jpg"),
    true
  );
  assert.notEqual(SERAPHINE_HERO_FALLBACK, SERAPHINE_LOOKBOOK_GALLERY[0]);
  assert.equal(SERAPHINE_LOOKBOOK_GALLERY.length, 6);
  assert.equal(SERAPHINE_LOOKBOOK_GALLERY[0], "/templates/seraphine/couple/11-studio-black.jpg");
  assert.equal(SERAPHINE_LOOKBOOK_GALLERY.at(-1), "/templates/seraphine/couple/16-ivory-steps.jpg");
  assert.equal(SERAPHINE_LOOKBOOK_GALLERY.filter((url) => url.endsWith(".mp4")).length, 0);
  assert.equal(SERAPHINE_COUPLE_GALLERY.length, 11);
  assert.equal(SERAPHINE_COUPLE_GALLERY.filter((url) => /\.(jpe?g)$/i.test(url)).length, 11);
  assert.equal(
    SERAPHINE_LOOKBOOK_GALLERY.some((url) => /01-chambers|02-beach|03-dinner|04-boat|05-lounge/i.test(url)),
    false
  );
  assert.equal(
    SERAPHINE_COUPLE_GALLERY.some((url) => /standing|gold-laugh|black-and-white|chair|gold-gaze/i.test(url)),
    false
  );
  for (const url of SERAPHINE_LOOKBOOK_GALLERY) {
    assert.equal(existsSync(`public${url}`), true, url);
  }
  for (const url of SERAPHINE_COUPLE_GALLERY) {
    assert.equal(existsSync(`public${url}`), true, url);
  }
  assert.equal(SERAPHINE_MONOGRAM_PNG, "/templates/seraphine/monogram-qr.png");
  const templateSrc = readFileSync(
    "src/components/invitation/templates/aurelia-editorial-wedding.tsx",
    "utf8"
  );
  assert.match(templateSrc, /SERAPHINE_LOOKBOOK_GALLERY/);
  assert.match(templateSrc, /resolveAureliaJourneyMoments/);
  assert.match(templateSrc, /AureliaJourneyMoments/);
  assert.match(templateSrc, /styles\.storySplit/);
  assert.match(templateSrc, /look=\{isSeraphine \? "lookbook" : "flush"\}/);
  assert.match(templateSrc, /isSeraphine \? \[\] : props\.design\.media/);
  assert.match(templateSrc, /journey: isSeraphine \? \[\] : config\.journey/);
  assert.match(templateSrc, /monogramMark/);
  assert.match(templateSrc, /familyMonogram/);
  assert.doesNotMatch(templateSrc, /styles\.heroMonogram/);
  assert.match(templateSrc, /styles\.seraphine/);
  assert.match(templateSrc, /outfitLookbook/);
  assert.match(templateSrc, /outfitToggle/);
  assert.match(templateSrc, /invite\.aurelia_view_lookbook/);
  assert.match(templateSrc, /outfitBoard/);
  assert.match(templateSrc, /OutfitLookbookDeck/);
  assert.match(templateSrc, /SERAPHINE_GUEST_OUTFIT_SLIDES/);
  assert.match(templateSrc, /invite\.aurelia_look_progress/);
  assert.match(templateSrc, /seraphine-outfit-deck/);
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.module.css", "utf8"),
    /\.outfitViewport[\s\S]*\.outfitTrack[\s\S]*\.outfitNav/
  );
  assert.match(templateSrc, /id="aurelia-gifts"/);
  assert.match(templateSrc, /AureliaGiftCheckout/);
  assert.match(templateSrc, /AureliaCoupleAlbum/);
  assert.match(templateSrc, /AureliaJourneyMoments/);
  assert.match(templateSrc, /variant="story"/);
  assert.match(templateSrc, /id="aurelia-story"/);
  assert.match(templateSrc, /AURELIA_COUPLE_GALLERY/);
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-couple-album.tsx", "utf8"),
    /storyGalleryNav/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-couple-album.tsx", "utf8"),
    /storyLookbook/
  );
  assert.doesNotMatch(
    readFileSync("src/components/invitation/templates/aurelia-couple-album.tsx", "utf8"),
    /storyGalleryPlate/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.module.css", "utf8"),
    /\.storyLookbook \.storyGalleryFrame/
  );
  assert.match(
    readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.module.css", "utf8"),
    /\.journeySlideshow/
  );
  assert.doesNotMatch(
    readFileSync("src/components/invitation/templates/aurelia-journey-moments.tsx", "utf8"),
    /Play Music|momentPlay|seraphine-journey-play-music|momentTitle|momentHead|momentCount/
  );
  assert.doesNotMatch(
    readFileSync("public/templates/seraphine/monogram.svg", "utf8"),
    /Kojo and Fafa|14\.11\.2026/i
  );
});

test("Seraphine invitation chrome is Sage and White, not Aurelia brown", () => {
  assert.equal(SERAPHINE_THEME_DEFAULTS.ivory.toUpperCase(), "#FAFAF5");
  assert.equal(SERAPHINE_THEME_DEFAULTS.cream.toUpperCase(), "#F5F0E4");
  assert.equal(SERAPHINE_THEME_DEFAULTS.champagne.toUpperCase(), "#C0C8A8");
  assert.equal(SERAPHINE_THEME_DEFAULTS.terracotta.toUpperCase(), "#5F7A58");
  assert.equal(SERAPHINE_THEME_DEFAULTS.blush.toUpperCase(), "#A8C0A0");
  assert.equal(SERAPHINE_THEME_DEFAULTS.gold.toUpperCase(), "#C5B48A");
  assert.equal(SERAPHINE_THEME_DEFAULTS.text.toUpperCase(), "#2F3D32");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.theme.ivory.toUpperCase(), "#FAFAF5");
  assert.equal(SERAPHINE_WEDDING_DEFAULTS.heroOverlay, 0.16);
  assert.equal(AURELIA_WEDDING_DEFAULTS.theme.ivory.toUpperCase(), "#F8F4EA");
  assert.equal(AURELIA_WEDDING_DEFAULTS.theme.terracotta.toUpperCase(), "#B65A37");
  assert.equal(AURELIA_WEDDING_DEFAULTS.heroOverlay, 0.26);

  const merged = mergeAureliaWedding({ theme: { gold: "#C5B48A" } }, SERAPHINE_WEDDING_DEFAULTS);
  assert.equal(merged.theme.ivory.toUpperCase(), "#FAFAF5");
  assert.equal(merged.theme.terracotta.toUpperCase(), "#5F7A58");
  assert.equal(merged.theme.text.toUpperCase(), "#2F3D32");
  assert.equal(merged.heroOverlay, 0.16);

  const aurelia = mergeAureliaWedding();
  assert.equal(aurelia.theme.ivory.toUpperCase(), "#F8F4EA");
  assert.equal(aurelia.theme.terracotta.toUpperCase(), "#B65A37");

  const css = readFileSync(
    "src/components/invitation/templates/aurelia-editorial-wedding.module.css",
    "utf8"
  );
  assert.match(css, /\.seraphine \.heroScrim/);
  assert.match(css, /\.seraphine \.heroDate/);
  assert.match(css, /#8ba888|#8BA888/);
  assert.match(css, /#4a6350|#4A6350/);
  assert.doesNotMatch(css, /\.seraphine \.heroScrim[\s\S]{0,280}#24150d/);
  assert.match(css, /--aurelia-readable: var\(--font-eb-garamond\)/);
  assert.match(css, /\.metaPrimary \{\n  font-family: var\(--aurelia-readable\);/);
  assert.match(css, /\.metaSecondary \{\n  font-family: var\(--aurelia-readable\);/);
  assert.doesNotMatch(css, /\.metaPrimary \{\n  font-family: var\(--aurelia-serif\);/);
  assert.match(css, /\[data-testid="rsvp-party-label"\]/);
  assert.match(css, /\.seraphine \.rsvpPanel :global\(\[data-testid="rsvp-party-label"\]\) \{\n  color: #fafaf5/i);
  assert.match(css, /\[data-testid="rsvp-guest-feedback"\]/);
  assert.match(css, /background-color: #fffdf8 !important;/);
});

test("Aurelia guest copy has no pause dashes between clauses", () => {
  const merged = mergeAureliaWedding();
  assert.equal(
    merged.dressLede,
    "Come dressed to be photographed. We would love the day to look as beautiful as it feels."
  );
  assert.equal(
    merged.journeyLede,
    "From our earliest memories to the promise of forever. Every chapter led us here."
  );
  assert.match(merged.albumLede, /photos\. Then find them together/i);
  assert.equal(
    merged.faqs.find((item) => item.id === "dress")?.answer,
    "Yes. Please see Dress to Celebrate for each ceremony, including palette guidance."
  );
  assert.match(
    merged.faqs.find((item) => item.id === "album")?.answer ?? "",
    /photos\. Everyone can enjoy them/i
  );
  assert.equal(merged.ceremonies[1]?.venueName, "Ultimate Christian Ministry Tse-Addo");
  assert.match(merged.venuesLede, /turn-by-turn/);
  assert.match(merged.faqs.find((item) => item.id === "park")?.answer ?? "", /On-site/);
  const pauseDash = /[—–‒―]|(\w)\s+-\s+(\w)/;
  for (const text of [merged.dressLede, merged.journeyLede, merged.albumLede, merged.venuesLede]) {
    assert.equal(pauseDash.test(text), false, text);
  }
  assert.match(merged.dressLede, /\bto\b/);
  assert.equal(pauseDash.test("Tse-Addo"), false);
  assert.equal(pauseDash.test("turn-by-turn"), false);
  assert.equal(
    mergeAureliaWedding({
      dressLede: "Come dressed to be photographed. We would love the day to look as beautiful as it feels.",
    }).dressLede,
    "Come dressed to be photographed. We would love the day to look as beautiful as it feels."
  );
  assert.equal(
    withoutInvitationPauseDashes("Yes - please see Dress to Celebrate."),
    "Yes. Please see Dress to Celebrate."
  );
});

test("Aurelia album QR pins the looking-back couple portrait; Seraphine pins the hero photograph", () => {
  const url = withAureliaAlbumQrCenter(
    "/api/qr/image?data=https%3A%2F%2Fexample.com%2Fmemory-upload%2Ftok&eventId=evt_1&size=512"
  );
  assert.ok(url);
  const parsed = new URL(url!, "https://www.celeventic.com");
  assert.equal(parsed.searchParams.get("center"), AURELIA_QR_CENTER);
  assert.equal(parsed.searchParams.get("logoSize"), "hero");
  assert.equal(parsed.searchParams.get("eventId"), "evt_1");
  const uploaded = withAureliaAlbumQrCenter(
    "/api/qr/image?data=https%3A%2F%2Fexample.com%2Fmemory-upload%2Ftok&size=512",
    "/uploads/events/kojo-fafa.jpg"
  );
  const uploadedParsed = new URL(uploaded!, "https://www.celeventic.com");
  assert.equal(uploadedParsed.searchParams.get("center"), "/uploads/events/kojo-fafa.jpg");
  assert.equal(uploadedParsed.searchParams.get("logoSize"), "hero");
  const stockIgnored = withAureliaAlbumQrCenter(
    "/api/qr/image?data=https%3A%2F%2Fexample.com%2Fmemory-upload%2Ftok&size=512",
    SERAPHINE_MONOGRAM_PNG
  );
  const stockParsed = new URL(stockIgnored!, "https://www.celeventic.com");
  assert.equal(stockParsed.searchParams.get("center"), AURELIA_QR_CENTER);
  const seraphine = withAureliaAlbumQrCenter(
    "/api/qr/image?data=https%3A%2F%2Fexample.com%2Fmemory-upload%2Ftok&size=512",
    SERAPHINE_MONOGRAM_PNG,
    SERAPHINE_LAYOUT_SLUG
  );
  const seraphineParsed = new URL(seraphine!, "https://www.celeventic.com");
  assert.equal(seraphineParsed.searchParams.get("center"), SERAPHINE_HERO_FALLBACK);
  assert.equal(seraphineParsed.searchParams.get("logoSize"), "hero");
  const inviteSrc = readFileSync("src/app/invite/[link]/page.tsx", "utf8");
  assert.match(inviteSrc, /withAureliaAlbumQrCenter/);
  assert.match(inviteSrc, /event\.qrCenterImageUrl/);
  assert.doesNotMatch(
    inviteSrc.slice(inviteSrc.indexOf("memoryUploadQrImageUrl")),
    /qrCenterMark\.url/
  );
  const templateSrc = readFileSync(
    "src/components/invitation/templates/aurelia-editorial-wedding.tsx",
    "utf8"
  );
  assert.match(templateSrc, /AURELIA_QR_CENTER/);
  assert.match(templateSrc, /SERAPHINE_HERO_FALLBACK/);
  assert.doesNotMatch(templateSrc, /CELEVENTIC_OFFICIAL_LOGO/);
  assert.doesNotMatch(templateSrc, /resolveQrCenterMark/);
  const routeSrc = readFileSync("src/app/api/qr/image/route.ts", "utf8");
  assert.match(routeSrc, /toSafePublicQrCenterPath/);
  assert.match(routeSrc, /isPinnedQrCenterAllowed/);
  assert.match(routeSrc, /CELEVENTIC_OFFICIAL_LOGO/);
});

test("Aurelia RSVP drops the deadline line and lists Call or WhatsApp contacts", () => {
  const merged = mergeAureliaWedding({
    rsvpByLabel: "Kindly respond by 10 March 2027",
  });
  assert.equal(merged.rsvpByLabel, "");
  assert.equal(merged.rsvpContactsEyebrow, "Call or WhatsApp");
  assert.equal(merged.rsvpContacts?.[0]?.name, "Ohene");
  assert.equal(merged.rsvpContacts?.[0]?.phone, "0246502998");
  assert.equal(merged.rsvpContacts?.[1]?.name, "Prince");
  assert.equal(merged.rsvpContacts?.[1]?.phone, "0242547213");
  const ohene = aureliaGuestPhoneLinks("0246502998", "Hello Ohene");
  const prince = aureliaGuestPhoneLinks("0242547213");
  assert.equal(ohene?.telHref, "tel:+233246502998");
  assert.equal(ohene?.whatsAppHref, "https://wa.me/233246502998?text=Hello%20Ohene");
  assert.equal(prince?.telHref, "tel:+233242547213");
  assert.equal(prince?.whatsAppHref, "https://wa.me/233242547213");
  const src = readFileSync("src/components/invitation/templates/aurelia-editorial-wedding.tsx", "utf8");
  assert.doesNotMatch(src, /config\.rsvpByLabel/);
  assert.match(src, /rsvpContacts/);
  assert.match(src, /aureliaGuestPhoneLinks/);
  assert.doesNotMatch(src, /links\.display/);
  assert.doesNotMatch(src, /rsvpContactPhone/);
  assert.match(src, /invite\.call_contact/);
  assert.match(merged.faqs.find((item) => item.id === "contact")?.answer ?? "", /Ohene/);
  assert.match(merged.faqs.find((item) => item.id === "contact")?.answer ?? "", /Prince/);
  assert.doesNotMatch(merged.faqs.find((item) => item.id === "contact")?.answer ?? "", /\d{7,}/);
  assert.equal(
    mergeAureliaWedding({
      faqs: [
        {
          id: "contact",
          question: "Who can I contact for assistance?",
          answer: "Call or WhatsApp Ohene on 0246502998 or Prince on 0242547213.",
        },
      ],
    }).faqs.find((item) => item.id === "contact")?.answer,
    "Call or WhatsApp Ohene or Prince."
  );
});
