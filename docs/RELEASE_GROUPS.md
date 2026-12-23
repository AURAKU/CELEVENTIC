# Independent release groups

No group is cleared to deploy. Each one needs its own owner approval, backup, and rollback. Do not deploy the whole integration branch to publish one group.

| Group | Scope | Migrations | Flags | Blocker |
| --- | --- | --- | --- | --- |
| A | Pages and payments that already run on celeventic.com | None from this branch until a diff against production is taken | Leave production flags as they are | Production commit is not known to equal this branch |
| B | Invitation heroes and opening corrections | None | Motion previews stay unpublished | Creative approval and three licensed recordings |
| C | CeleYou card, QR, NFC, renewal | Only if production is behind the card tables | Subscription checkout uses the existing provider | Public URL stability is coded on design restore and was not browser-tested |
| D | CeleMe text messaging | Message tables if missing in production | Calling stays unavailable | Authenticated browser pass not done |
| E | Shop minimum quantity and sandbox settlement | Commerce sandbox tables | Sandbox must stay off in production | Production must keep refusing sandbox settlement |
| F | CelePocket | None | `celeaiPreview` stays off | Approved workflows are unfinished |
| G | CelePalm | None | Camera and enrollment flags stay off | No matcher, liveness, or accuracy trial |
| H | CelePay live money | Wallet journal only after a licence | Live financial flags stay off | Bank of Ghana path and a licensed provider contract |

Rollback for any group is the previous production release plus a database backup taken before its migration. A feature flag defaulting off is the first rollback when the schema did not change.
