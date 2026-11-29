# 77: Instant posters

> **Initiative:** `instant-posters`
> **PRD:** `docs/PRDs/77-instant-posters.md` (to be written)
> **Handoff:** none amended; `COMPONENT-SPEC.md`'s **Poster card** draws the
> same tile, and nothing drawn changes

This log is the `grill-me` session for step 59 of the build order, **Instant
posters**, held against the code as it stood on 2026-11-29 (`34298e15`). It
is an immutable snapshot of that moment. The session ran alone, and the
maintainer approved every recommendation in advance, asking that the
codebase stay consistent with its naming, code conventions, patterns and
architecture, and that new art, added by hand or from TMDB, pass the same
functions that fixed the detail pages (log 72). It amends the step's planned
**Posters are stored full size** and **Art is never cached** bullets (Q3, Q7).

## Background

Testing v0.18.0 with a library of over 400 titles, Back to the Movies or
Series overview draws some **Poster cards** as their bare **Gradient
fallback** for about a second before the art lands. The step's plan read
four causes off the code; this session checked each one:

| What                 | Where                                                | Today                                                                                                                                                                    |
| -------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A poster's size      | `media/artBox/`, `PORTRAIT_BOX`                      | **780 wide**, not `original`: every image write is fitted in `createMedia` (log 72 Q5), held art by the **Art sweep**; the installed posters read 780x1170, about 200 KB |
| Who writes art       | `Media.storeNamed`, `storeUpload`, `copyIn`          | a Sync, a **Season poster** choice, a **Frame still**, both forms, a **Bulk import** and a rescan all pass the one **Art fit**                                           |
| What a card draws    | `PosterCard` over `Artwork`'s `image` mode           | a plain `<img>`, no `loading` or `decoding` hint; `CARD_WIDTH` 210, a grid column `minmax(210px, 1fr)`, so 210 to 419px                                                  |
| The largest poster   | `MovieDetail`'s `PosterFrame`                        | 300px (`SeriesDetail` 260px): `PORTRAIT_BOX` is it at 2.6x                                                                                                               |
| How many cards mount | `MovieRows`, `SeriesRows`, `MovieGrid`, `SeriesGrid` | every row uncapped, every card of every row at once: 400 titles draw 400+ `<img>`s, a title in three genres three times                                                  |
| Back                 | `useBrowseLoad`                                      | the overview remounts: its skeleton, its rows' read, then every card and its `<img>` together                                                                            |
| The image route      | `express.static(mediaPath)` under `/api/images`      | `max-age=0` with an ETag: revalidated (log 72 Q13, a 304 measured on a reload)                                                                                           |
| The **Warm start**   | `src/api/warmArt/`                                   | a **Detail backdrop** only, on a card's `onWarm`, the last 8 kept decoded                                                                                                |

Chromium asks at most six requests at a time of one host, in the order the
`<img>`s are in the document. A row's sixty cards are ahead of the next
row's first, so a card in view waits behind a row's worth off screen to its
right: the second of gradient is the queue, and each of 400 decodes at
780x1170 (3.6 MB decoded) adds to it and to the decoded cache Back draws from.

## Problem

Paint every Poster card in view with its poster, on the overview's first
open and on every Back: ask only for the art in reach, keep a card's picture
no larger than the largest frame that draws it, and keep new art on the one
path every image already takes.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `instant-posters`, step 59, log 77: the
   poster's size (Q3, Q4), the cards' loading (Q5, Q6) and the cache (Q7).
   ❌ Lazy loading alone, as its own step: it shortens the queue but keeps
   each card's decode at the detail page's size.

2. **Is the prototype amended?** ✅ **No**: the Poster card, its grid and its
   carousel draw as they do; only when the picture is asked for changes.

### The poster's size

3. **Do new images need a new path?** ✅ **No; amends the plan.** The plan
   read `tmdbClient`'s `original` as what is stored, but log 72 fits every
   image write in `createMedia` (`storeNamed`, `storeUpload`, `copyIn` for
   an image name), and the Art sweep fits what is held, on every start,
   offline. A TMDB poster, a form upload, an imported or rescanned
   `poster.jpg` and a Season poster already land within the **Art box**, and
   the installed library reads 780x1170. This step changes the box, not the
   path: whatever Q4 decides reaches every new picture and, at the next
   start, every held one. ❌ A second fit for TMDB art, or one per caller:
   log 72 Q5 rejected it, and the one funnel is what the maintainer asked to
   keep.

4. **What size is a poster kept?** ✅ **600 wide**: `PORTRAIT_BOX` from 780
   to 600, the 300px detail poster frame at 2x, a 600x900 picture (2.2 MB
   decoded, about 120 KB on disk), 41% fewer pixels to decode per card. A
   card draws at 210 to 260px in most windows (419 only just short of the
   next column), the detail frame at 300, so one box covers both: at
   Windows' 1.25x and 1.5x the frame asks for 375 and 450. The Art sweep refits every held poster and Season
   poster on the next start, once, from the copy it holds, with no network;
   `LANDSCAPE_BOX` stays 1920. ❌ A **Card poster**, a second card-sized copy
   beside each poster: a second file per picture, a route to choose it, its
   own rewrite and cleanup on every poster change and a sweep to make the
   missing ones, for cards drawn as large as the detail frame. ❌ 780 kept:
   it is 2.6x the detail frame, for cards most often 210 to 260px. ❌ A
   smaller box (`w342`, `w500`): the detail frame on a 1.5x screen would
   draw soft.

### The cards

5. **How are the cards out of reach left alone?** ✅ **`loading="lazy"`**: a
   new `lazy` prop on `Artwork`, read only in its `image` mode, and
   `PosterCard` passes it, so every grid and carousel card asks for its
   poster once it nears the viewport, vertically or along its row. Back asks
   for the cards in reach (a few dozen), not the 400+, so the ones in view
   head the queue. `Artwork`'s props stay booleans, as `poster` and `image`
   are:

   ```ts
   // src/primitives/Artwork/Artwork.tsx
   /**
    * In `image` mode, ask for the url only once the frame nears the
    * viewport (`loading="lazy"`). A card in a long grid or row sets it; a
    * frame that is its page's first paint leaves it unset.
    */
   lazy?: boolean;
   ```

   ❌ Lazy by default in `Artwork`: the detail poster is its page's first
   paint and the Continue row heads the overview. ❌ The `ContinueCard`, the
   `SeasonCard`: a short row each, drawn as a background layer. ❌ A
   virtualized grid (cards unmounted out of view): it breaks
   `useRestoredScroll` and the carousels' arrows, for the requests lazy
   loading already spares.

6. **A `decoding` hint?** ✅ **None**: `async` lets a frame paint without the
   picture, the gradient flash this step removes; `auto` is the default and
   stays unwritten. ❌ `sync`: it holds the frame for every decode in it.

7. **A lifetime on `/api/images`?** ✅ **No; amends the plan.** Log 72 Q13
   stands: art is rewritten under its own name (a second Sync, a
   form upload of the same name, the Art sweep's fit) and a **Factory reset**
   reuses folder names, so a lifetime would draw the old picture. With lazy
   loading, Back revalidates the few dozen cards in reach over loopback, not
   the whole library. The walk (phase 3) reads a Back's requests in DevTools
   on a 400-title library; if the cards in view still wait on them, the
   cache reopens in a grill-me. ❌ A lifetime with a version in the url:
   every read, type and view model carries one. ❌ Hashed names: they leak
   into an **Export**.

8. **Warm the overview's posters?** ✅ **No**: a card is its own first
   paint, and its picture is the file the detail poster draws, warm from
   the card. ❌ Warming the cards in view through `warmArt`: it holds 8, and
   a whole grid is the warm log 72 Q8 rejected.

### Documents

9. **Which documents change?** ✅ `COMPONENT-SPEC.md`'s `PosterCard` (its
   poster asked lazily) and `Artwork` (`lazy`); the checklist's step 59
   entry; the glossary (an **Instant posters** section, the **Art box**
   updated); the docblocks of `artBox` (`PORTRAIT_BOX` at 2x),
   `tmdbClient`'s `IMAGE_BASE` if it names 780, `Artwork` and `PosterCard`.

## Design

### Chosen and rejected

- ✅ The one **Art fit** path, unchanged, for every new picture; ❌ a path
  for TMDB or per caller.
- ✅ `PORTRAIT_BOX` 600, held art refitted by the Art sweep; ❌ a Card
  poster, ❌ 780 kept, ❌ a smaller box.
- ✅ `loading="lazy"` on the Poster card through `Artwork`'s `lazy`;
  ❌ lazy by default, ❌ a virtualized grid.
- ✅ No `decoding` hint; ❌ `async`, ❌ `sync`.
- ✅ Revalidation kept, measured on Back; ❌ a lifetime, ❌ hashed names.
- ✅ No warm for the overview; ❌ `warmArt` over the grid.

### The units

| Unit               | Where                        | What                                                     |
| ------------------ | ---------------------------- | -------------------------------------------------------- |
| `artBox` (ch.)     | `server/src/media/artBox/`   | `PORTRAIT_BOX` 600, the 300px frame at 2x                |
| `Artwork` (ch.)    | `src/primitives/Artwork/`    | `lazy`: the `image` mode's `<img>` gets `loading="lazy"` |
| `PosterCard` (ch.) | `src/components/PosterCard/` | passes `lazy` to its `Artwork`                           |

Nothing in `createMedia`, `createArtSweep`, `Playback.fitArt` or `heldArt`
changes: a held poster over 600 is over its box, and the sweep fits it as it
fits any.

### A card on Back

```mermaid
flowchart LR
  back["Back to the overview"] --> rows["rows read, cards mount"]
  rows --> reach{"card near the viewport?"}
  reach -->|no| wait["no request until scrolled near"]
  reach -->|yes| ask["poster asked, 600x900, 304 over loopback"]
  ask --> paint["painted with its poster"]
```

## Implementation Plan

1. **A poster at 600.** `PORTRAIT_BOX` to 600 and its suites: a Sync's
   poster and a form's portrait upload land 600 wide, and a start's Art
   sweep refits a held 780 poster.
2. **The lazy card.** `Artwork`'s `lazy` and `PosterCard` passing it: every
   grid and carousel card's `<img>` carries `loading="lazy"`; the detail
   poster, the Continue card and the Season card do not.
3. **Walk it live.** A 400-title library (`db:seed-series` and the fixture,
   or a copy of a large one): the media directory's poster sizes after a
   start; the overview opened, a card opened, Back, its image requests and
   the first paint read in DevTools (Q7); then the documents of Q9.

## Trade-offs

- **Easier:** the fix is a constant and a prop; every picture keeps the one
  write path, so a poster added by hand or from TMDB lands at card size with
  no new code; the media directory shrinks again, offline; an overview of
  any size asks for what is on screen.
- **Harder:** the detail poster on a screen above 2x draws from 600 wide,
  where it drew from 780; a held poster is re-encoded once more by the sweep
  (780 to 600, a JPEG at `-q:v 3`), with no way back to the larger copy short
  of a new Sync or a new pick.
- **Kept as is:** revalidation on every mount (Q7), measured before it is
  reopened; a card scrolled into reach for the first time asks then, and may
  draw its gradient for a moment, as any lazy picture does.
- **Out of scope:** a cache lifetime; a Card poster; virtualizing the grid;
  warming the overview; the Continue and Season cards' art.
