> **Initiative:** `instant-posters`
> **Issue:** #729 (the PRD, step 59)
> **Design log:** `docs/design-logs/77-instant-posters.md`
> **Handoff:** none amended; `COMPONENT-SPEC.md`'s **Poster card** draws the same tile, and nothing drawn changes.
> **Build order:** step 59, **Instant posters**. Amends the step's planned "Posters are stored full size" and "Art is never cached" bullets (log 77 Q3, Q7). No migration, no new dependency, no new route.

## Problem Statement

My parents browse a library of over 400 titles. They open a movie, its detail page draws at once, and they press Back. The Movies or Series overview then draws some **Poster cards** as their bare **Gradient fallback** for about a second before the art lands. It happens on the first open too.

The code shows why:

- **Every card asks at once.** The overview mounts every card of every row together, each a plain `<img>` with no `loading` hint. Chromium asks at most six requests at a time of one host, in document order. A row's sixty cards are ahead of the next row's first, so a card in view waits behind a row's worth off screen to its right.
- **Every card decodes a detail-sized picture.** A poster is kept within its **Art box**, 780 wide (780x1170, 3.6 MB decoded). That is 2.6x the 300px detail poster frame, for cards that most often draw 210 to 260px wide. Each of 400 decodes adds to the queue and to the decoded cache Back draws from.
- **Every Back revalidates.** `/api/images` is served with `max-age=0` and an ETag, so each remount asks again (log 72 Q13). Today that is every card in the library.

## Solution

**Every Poster card in view paints with its poster, on the overview's first open and on every Back.**

- **A card asks for its poster only once it nears the viewport** (a **Lazy poster**), down the page or along its row. Back asks for the few dozen cards in reach, not the 400+, so the ones in view head the queue.
- **A poster is kept at 600 wide**, the 300px detail frame at 2x: 600x900, about 2.2 MB decoded and 120 KB on disk, 41% fewer pixels per card. One picture still serves both the card and the detail page.
- **Every new picture already takes the one Art fit path.** A TMDB poster, a form upload, an imported or rescanned `poster.jpg` and a **Season poster** land at the new size with no new code.
- **Held posters are refitted once, offline**, by the **Art sweep** on the next start, from the copy each title holds.
- **Nothing drawn changes.** The card, its grid and its carousel look and behave as they do today. Only the moment the picture is asked for changes.

## User Stories

1. As a parent, I want every Poster card in view to show its poster when I go Back to the overview, so that the library looks the same as when I left it.
2. As a parent, I want the cards in view to paint with their posters on the overview's first open, so that the library never looks empty.
3. As a parent on the Series overview, I want the same as on the Movies overview, so that both libraries feel alike.
4. As a parent scrolling down the overview, I want the next rows' posters asked for as they near the screen, so that they are there as I reach them.
5. As a parent scrolling a carousel row sideways, I want its next cards' posters asked for as they near the edge, so that the row fills as I move along it.
6. As a parent with a title in three genres, I want each of its three cards to draw its poster, so that no row looks broken.
7. As a parent, I want a card scrolled into reach for the first time to show its gradient for at most a moment, so that a lazy picture behaves as any picture on the web does.
8. As a parent, I want the Poster card to look exactly as it does today (its frame, its stars, its quality tag, its heart), so that nothing I've learned changes.
9. As a parent, I want a title with no poster to keep drawing its **Default poster**, so that the card stays recognisable.
10. As a parent, I want a poster that fails to load to keep falling back as it does today, so that a broken file never draws a broken image.
11. As a parent opening a movie, I want its detail poster drawn at once, never lazily, so that the page's first paint is complete.
12. As a parent opening a series, I want its detail poster drawn at once too, so that both detail pages agree.
13. As a parent, I want the **Continue card** row at the top of the overview never lazy, so that what I was watching is there at once.
14. As a parent on a series page, I want the **Season cards** never lazy, so that a short row draws whole.
15. As a parent on a 1.25x or 1.5x Windows screen, I want the 300px detail poster to stay sharp, so that the smaller picture costs nothing I can see.
16. As a parent, I want a card drawn as wide as 419px to stay sharp, so that a wide window never looks soft.
17. As a parent, I want the overview's scroll position restored on Back as today, so that I land where I left.
18. As a parent, I want the carousels' arrows to keep working, so that lazy loading changes nothing I touch.
19. As the maintainer, I want a poster synced from TMDB stored at most 600 wide, so that new art lands at card size with no new code.
20. As the maintainer, I want a poster picked on the form stored at most 600 wide, so that art added by hand passes the same fit.
21. As the maintainer, I want a **Season poster**, from a Sync, a Season choice or a form, stored at most 600 wide, so that every portrait picture is kept alike.
22. As the maintainer, I want an imported or rescanned `poster.jpg` stored at most 600 wide, so that a **Bulk import** and a Folder scan agree with a Sync.
23. As the maintainer, I want a poster already 600 wide or smaller kept untouched, so that no picture is ever enlarged or re-encoded for nothing.
24. As the maintainer, I want every held 780-wide poster refitted to 600 by the Art sweep on the next start, offline, so that the installed library shrinks without a Sync.
25. As the maintainer, I want the Art sweep to refit each held poster once, so that later starts do no work.
26. As the maintainer, I want backdrops and **Stills** kept at 1920 wide, so that the detail backdrop and the episode list are untouched.
27. As the maintainer, I want the media directory to shrink after the sweep, so that the library takes less disk.
28. As the maintainer, I want the refit to keep each picture's name, so that no row, sheet or **Export** changes.
29. As the maintainer, I want the image route to keep revalidating, so that a picture rewritten under its own name (a second Sync, a form upload, the sweep's fit, a **Factory reset**'s reused folders) never draws stale.
30. As the maintainer, I want a Back's image requests read in DevTools on a 400-title library, so that the cache is reopened only if they are still the wait.
31. As the maintainer, I want the **Warm start** unchanged, still a **Detail backdrop** on a card's warm, so that the detail page stays instant.
32. As a developer, I want `Artwork` to gain a `lazy` boolean read only in its `image` mode, so that its props stay one shape and no background layer changes.
33. As a developer, I want `lazy` unset by default, so that no caller becomes lazy without asking.
34. As a developer, I want no `decoding` hint written, so that a card never paints its frame without its picture.
35. As a developer, I want the Art box changed in one constant, so that the one Art fit path carries it everywhere.

## Implementation Decisions

### The poster's size

- **`artBox`** (changed): `PORTRAIT_BOX` goes from 780 to 600, its docblock "the 300px detail poster frame at 2x". `LANDSCAPE_BOX` stays 1920.
- **Nothing else on the server changes.** `createMedia`'s fit on every image write (`storeNamed`, `storeUpload`, `copyIn` for an image name), `createArtSweep`, `Playback.fitArt` and `heldArt` are untouched. A held poster over 600 is over its box, and the sweep fits it as it fits any.
- **TMDB still downloads `original`.** The fit on write sizes it; no second fit for TMDB art and none per caller (log 72 Q5). `tmdbClient`'s `IMAGE_BASE` names no size, so its docblock stays.
- **No Card poster.** A poster has exactly one stored picture, drawn by both its card and its detail frame: no second file, no route to choose it, no rewrite or cleanup of it.

### The cards

- **`Artwork`** (changed) gains `lazy?: boolean`. In `image` mode its `<img>` gets `loading="lazy"`; unset, the `<img>` carries no `loading` attribute. A background layer ignores it.

  > In `image` mode, ask for the url only once the frame nears the viewport (`loading="lazy"`). A card in a long grid or row sets it; a frame that is its page's first paint leaves it unset.

- **`PosterCard`** (changed) passes `lazy` to its `Artwork`, so every grid and carousel card (`MovieRows`, `SeriesRows`, `MovieGrid`, `SeriesGrid`) asks lazily. Those four are untouched.
- **Never lazy:** the detail poster frames (`MovieDetail`, `SeriesDetail`), the Continue card, the Season card and every other `Artwork` caller.
- **No `decoding` hint.** `async` lets a frame paint without its picture, the flash this step removes; `sync` holds the frame for every decode; `auto` is the default and stays unwritten.
- **No virtualized grid.** It would break `useRestoredScroll` and the carousels' arrows for requests lazy loading already spares.

### The cache and the warm

- **`/api/images` keeps revalidating** (log 72 Q13): no lifetime, no version in the url, no hashed names (they would leak into an Export).
- **No warm for the overview.** A card is its own first paint, and `warmArt` keeps 8 pictures; a whole grid is the warm log 72 Q8 rejected.

### Documents

- `COMPONENT-SPEC.md`: `PosterCard` (its poster asked lazily) and `Artwork` (`lazy`).
- The checklist's step 59 entry, rewritten to what shipped.
- The docblocks of `artBox`, `Artwork` and `PosterCard`.
- The glossary already holds **Lazy poster**, and the updated **Art box** and **Poster card** (log 77).
- The README is untouched: no top-level folder or rule changes.

## Testing Decisions

- **A good test proves behaviour through a unit's public interface.** A server test drives a real Media over a temp media directory with a fake `fitArt` and checks the width asked and the bytes kept. A component test renders the unit with Testing Library and reads the DOM the way a browser would. No test asserts on private helpers or call order.
- **`artBox`.** Its suite moves to 600: a portrait picture over 600 is fitted to 600, 601 to 600, 600 and under answer `null`; a landscape picture is still fitted to 1920.
- **The width every write asks.** The suites that pin 780 move to 600, which proves each path carries the new box with no code of its own:
  - `createMedia`'s fit-named and fit-stored suites: a portrait poster asked at 600, JPEG and PNG.
  - `createArtSweep`'s suite: a held 780 poster and a held Season poster refitted to 600 on a start, a picture already within its box untouched.
  - `createEnrichment`'s fitted-art suite: a Sync's poster stored 600 wide and its backdrop 1920, under the same names.
- **`Artwork`.** A new case: in `image` mode with `lazy`, the `<img>` has `loading="lazy"`; without it, no `loading` attribute; with `lazy` and no `image`, no `<img>` and the background layer unchanged.
- **`PosterCard`.** A new case: the card's `<img>` has `loading="lazy"`, and the existing suites (art, quality tag, warm) stay unchanged and passing, which proves nothing drawn changes.
- **The never-lazy surfaces.** `MovieDetail`'s and `SeriesDetail`'s poster `<img>` carry no `loading` attribute.
- **Prior art.** `PosterCard.quality.test.tsx` ("leaves the art unchanged") for reading the card's `<img>`; `createMedia.fitNamed.test.ts` and `createArtSweep.test.ts` for a fake `fitArt` over real bytes.
- **The walk** (not a test): a 400-title library (`db:seed-series` and the fixture, or a copy of a large one). After a start, the media directory's posters read 600 wide. Open the overview, open a card, press Back, and read the image requests and first paint in DevTools (log 77 Q7).

## Out of Scope

- A cache lifetime on `/api/images`, a version in the url, or hashed names. Reopened in a grill-me only if the walk shows the cards in view still wait on revalidation.
- A **Card poster**, a second card-sized copy beside each poster.
- Virtualizing the grid or the rows.
- Warming the overview's posters through `warmArt`.
- Lazy art on the Continue card, the Season card or any detail frame.
- A `decoding` hint.
- Changing `LANDSCAPE_BOX` or how TMDB art is downloaded.
- Any change to the prototype or to what a card draws.

## Further Notes

- **Build order** (log 77's plan):
  1. A poster at 600: `PORTRAIT_BOX` and its suites.
  2. The lazy card: `Artwork`'s `lazy` and `PosterCard` passing it.
  3. Walk it live on a 400-title library, then the documents.
- **Costs to accept.** The detail poster on a screen above 2x draws from 600 wide, where it drew from 780. A held poster is re-encoded once more by the sweep (780 to 600, JPEG at `-q:v 3`), with no way back to the larger copy short of a new Sync or a new pick. A card scrolled into reach for the first time may draw its gradient for a moment.
