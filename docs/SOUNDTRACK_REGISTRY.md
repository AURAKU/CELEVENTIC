# Soundtrack registry

Audited 11 December 2026 from the files on disk. Duration is `ffprobe` format duration. SHA-256 is of the file bytes. A second filename with the same SHA-256 is the same recording. It is not a new track.

This registry does not grant a new commercial licence. Existing catalogue assignments stay as coded. Three requested recordings are absent and are not marked complete.

## Same recording, two filenames

| Canonical file | Alias | SHA-256 |
| --- | --- | --- |
| `piano-garden.mp3` | `islamic-soft-instrumental.mp3` | `ab5cb08483abe63edd2a2ce4d843ad8f3073fcbb4a738a94f6b7529df3e1b437` |
| `luxury-piano-romance.mp3` | `wedding-romantic.mp3` | `cadd2666c5571e12fafdb21697b26aef6f196a5a9c28e708129870167679991d` |
| `piano-elegance.mp3` | `memorial-piano.mp3` | `793e6ffda56e28691998b90a55bdaf0f2bccb8950cd8a7ee9ef7421c4ebbafdb` |
| `violin-elegance.mp3` | `memorial-violin.mp3` | `2cdc23614d64e206cc89916183e3e9555cc483a73a4e4a8e27a21a18929be810` |
| `strings-crystal.mp3` | `nature-forest.mp3` | `9c47be00ee33d6d7c6f5724ebcaf13935a48da904300fdcf1fd5a32097eb8382` |
| `orchestra-royal.mp3` | `nature-ocean.mp3` | `b7da992345804fd3d14a4cca943f51339082cad0414e71a4fea7187ce8c2e3f6` |

`src/lib/invitation/catalog-music-identity.ts` already maps each alias to the canonical name.

## Customer recordings — do not reassign

| Path | SHA-256 | Duration |
| --- | --- | --- |
| `public/music/ama-dzikpo-gyatabruwaa.mp3` | `94306427f399433d6804ff1787e869fb9c1d7d867bce98d1a72c2671186f1ea6` | 629.0s |
| `public/music/edwin-lordina-biblical.mp3` | `2d30f1bba9ba82ae9ea69a49da914507ca7e6972a8b12c5477e3faaa1266f016` | 229.7s |
| `public/templates/seraphine/canon-in-d.mp3` | `19ec60018148cb0026e56bc40794d3c988cc0ca02192187b468e971c814d8ea0` | 355.7s |
| `public/templates/aurelia/ordinary.mp3` | `56dda5978cfaa03a4ec490a43bb336dfd330d6cd34c3c7ddf60e1c13f3b30a9c` | 188.3s |
| `public/templates/femmora/the-beauty.mp3` | `6168b16c7de64bc02fcbbc86ee9cef757117d4dd23808cc38d561b7caf8c5644` | 137.5s |

These stay with the invitations they were supplied for.

## Library (`public/music`, 25 files, 19 unique recordings)

| File | Bytes | Duration | SHA-256 |
| --- | --- | --- | --- |
| acoustic-warm.mp3 | 12657318 | 527.4s | `8cdc67b63e526d8d039a4b5992651e68b1cd020f25e0da1e8ab9b99e583b75c6` |
| african-drums-celebration.mp3 | 11281203 | 470.0s | `c09385e8102aa1af70a8bbf80891f6ff35f4774485533d23cb78a63787c9aa7a` |
| ambient-cinematic.mp3 | 10513848 | 438.0s | `0931866771dfb12e1ad6d5289d6075d2d03f1eb2153186b4128d0db52900bf30` |
| corporate-summit.mp3 | 12389004 | 516.2s | `78d2dbde74ec98815faab5f13620fc65fdbd090f0af0dea363fb51ca2ce0f2bb` |
| happy-celebration.mp3 | 12328191 | 513.7s | `648dcc039b1e38a9a42ef8c74471d10bf254c26b706e1930360b834d51e2d500` |
| jazz-midnight.mp3 | 9344585 | 389.4s | `2515d1e5fe65bc7933344b09339018e90c31dd8d8fc40e3f46a927891cab033f` |
| jazz-soft-lounge.mp3 | 7807352 | 325.3s | `d64c2b0682632a56eeec9eceb852853e30458ce8b84ef00b21685666c9d9bf4a` |
| party-edm-energy.mp3 | 13225325 | 551.1s | `64434d015a3bc14d526c2dea3ea2fd8a840cadec519385c5be4f0d5b6426ae89` |
| soundhelix-ambient-1.mp3 | 1623814 | 67.7s | `03fd4c200e9896ef8145382a4fc92f846455c70c65f68158df65323e776ab8ab` |
| strings-garden.mp3 | 8495068 | 354.0s | `34a6b5ccbb6cbec6b2b0c973b9cb26874f8aa6159cc328b873d01ffb1a13bf02` |
| travel-wanderlust.mp3 | 11602841 | 483.4s | `4e853fbc9d6ee6402bb57530c522150bee5ee432f4786ee5e6d14d894614b6f9` |

Alias rows are omitted here. Their bytes are the canonical files above.

Playback windows and template assignments remain in `CATALOG_MUSIC_IDENTITY` and `layout-music-identity.ts`. Ownership of a shared recording is the first catalogue profile that uses the canonical file. A second template may use a non-overlapping window. It is still one recording.

## Acquisition requirements — not completed

No unused file in `public/music` is a distinct solo piano, a distinct strings recording, or a distinct percussion recording that is free of an existing template owner.

1. **Gilded Letter Vows** — elegant solo piano. `luxury-piano-romance.mp3` is already the classic-gold recording (SHA-256 `cadd2666c557…`). Do not assign it by renaming. Need one original or licensed solo-piano file whose SHA-256 is not in this registry.
2. **Emerald Promise** — romantic orchestral strings. `strings-garden.mp3` (SHA-256 `34a6b5ccbb6c…`) is already assigned. Need a distinct licensed strings file.
3. **Kente Court Joy** — joyful Ghanaian-inspired percussion. `african-drums-celebration.mp3` (SHA-256 `c09385e8102a…`) is already assigned to the traditional marriage template. Need a distinct licensed percussion file.

No commercial track was downloaded in this batch. These three templates stay silent until those files exist and an owner assigns them.
