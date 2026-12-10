# Event catalog expansion

Status: required later. Not on the public landing page.

`bca75855` keeps the twelve existing occasion types. These four are the next additions. They stay off the landing directory until each one has an `EVENT_TYPES` value, an invitation-catalogue destination, and a seating layout the venue studio can open.

| Occasion | Why it waits | Roadmap connection |
| --- | --- | --- |
| Sporting events | No event type, catalogue category, or seat map yet. | Venue seating for stadium and arena holds (`feature/venue-seating-studio`, `a238ffc6`) and the Live and Arena ticket collections. |
| Cinema | Cinema ticket faces are already in the studio catalog. There is no cinema event type on the public catalogue. | Celeventic Cinema templates, plus theatre-style seating in the venue studio. |
| Exhibitions | Expo ticket faces are already in the studio catalog. There is no exhibition event type on the public catalogue. | Celeventic Expo templates, plus hall and booth seating. |
| Graduations | No event type or ceremony seat map yet. | Community and theatre ticket collections, plus seated venue layouts. |

Do not add a second ticketing system or a second venue schema for these occasions. Use the existing ticket catalogue and `TicketVenue` seating model when the types are introduced.
