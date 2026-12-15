# Representative ticket preview links

## Integration preview (preferred): `http://127.0.0.1:3000`
Verified Assignment 01 candidate (`NEXT_DIST_DIR=.next-ticket-preview-a01`).

| Experience | Public template preview | Creative review (dev-only, host-local) |
|---|---|---|
| Concert | http://127.0.0.1:3000/tickets/catalogue/preview/live-neon-pulse | http://127.0.0.1:3000/dev/ticket-preview-review?template=live-neon-pulse |
| Cinema | http://127.0.0.1:3000/tickets/catalogue/preview/cinema-premiere-marquee | http://127.0.0.1:3000/dev/ticket-preview-review?template=cinema-premiere-marquee |
| Sporting | http://127.0.0.1:3000/tickets/catalogue/preview/arena-matchday | http://127.0.0.1:3000/dev/ticket-preview-review?template=arena-matchday |
| Corporate | http://127.0.0.1:3000/tickets/catalogue/preview/summit-keynote | http://127.0.0.1:3000/dev/ticket-preview-review?template=summit-keynote |
| Luxury VIP | http://127.0.0.1:3000/tickets/catalogue/preview/elite-ivory-salon | http://127.0.0.1:3000/dev/ticket-preview-review?template=elite-ivory-salon |
| Festival | http://127.0.0.1:3000/tickets/catalogue/preview/festival-lantern-mile | http://127.0.0.1:3000/dev/ticket-preview-review?template=festival-lantern-mile |
| General admission | http://127.0.0.1:3000/tickets/catalogue/preview/gate-day-pass | http://127.0.0.1:3000/dev/ticket-preview-review?template=gate-day-pass |
| Elite collection | http://127.0.0.1:3000/tickets/catalogue/preview/elite-noir-crest | http://127.0.0.1:3000/dev/ticket-preview-review?template=elite-noir-crest |

Catalogue: http://127.0.0.1:3000/tickets/catalogue  
Studio (auth): http://127.0.0.1:3000/dashboard/ticketing/studio?template=live-neon-pulse&format=portrait  
Guest retrieve: http://127.0.0.1:3000/tickets/guest  
My Tickets (auth): http://127.0.0.1:3000/tickets/my  

## Verification fallback: `http://127.0.0.1:3017`
Same candidate build identity; preserved during promotion.

Production `:3001` untouched.
