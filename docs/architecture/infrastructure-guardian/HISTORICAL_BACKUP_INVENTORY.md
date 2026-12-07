# Historical backup inventory

Owner correction, 7 December 2026. An earlier count of five directories missing compiled server and static artifacts was wrong.

| Fact | Value |
|---|---|
| Historical deployment directories | 36 |
| Database snapshots | 36 |
| Environment backups | 36 |
| Directories containing compiled server and static artifacts | 32 |
| Directories missing those compiled components | 4 |
| Integrity checks passed | 36 |
| Foreign key violations | 0 |

The four directories missing compiled server and static artifacts are:

- `20261126-153027`
- `20261126-155636`
- `20261126-160859`
- `20261127-043712`

`20261127-050155` contains both components.

The 32 directories are not classified as fully restorable. Restoration has not been tested. This inventory was supplied by the owner and was not re-measured over SSH.

Code: `src/lib/infrastructure-guardian/historical-inventory.ts`.
