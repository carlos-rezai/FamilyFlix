> **Initiative:** `rating-bands`
> **Issue:** #777 (the PRD, step 65)
> **Design log:** `docs/design-logs/83-rating-bands.md`
> **Handoff:** none; phase 1 amends `prim.StarRating.dc.html`, `mol.RatingPicker.dc.html`, `mol.FilterDropdown.dc.html`, `mol.PosterCard.dc.html`, `feat.EnrichmentFlow.dc.html`, `FamilyFlix.dc.html`, `page.SettingsPage.dc.html` and `COMPONENT-SPEC.md`'s StarRating, Icons, FilterDropdown, RatingPicker, PosterCard and SettingsPage sections first.
> **Build order:** step 65, **Rating bands**. No migration, no new dependency; one new settings route.

## Problem Statement

A parent picks `7.0+` in the Rating filter and gets every film from 3½ stars to 5, all mixed together. They think in whole stars: they want the 3-star films, then the 4-star ones, one shelf at a time. A floor can't do that.

The stars still don't fill what they show. Log 82 boxed each `★` glyph and clipped an overlay to a percent of the box, but the glyph is narrower than its box and sits inside side bearings, so a 70% clip of the box is not 70% of the star you see. A 3½ is still not a clean half of the fourth star.

## Solution

**The Rating filter picks a band, not a floor: a whole star by default, half a star under a household switch. Every star is an SVG drawn to fill exactly the share you see.**

- **Whole-star bands** (default). _All ratings_, then `5`, `4+`, `3+`, `2+`, `1+`, `0+`, strongest first. `3+` keeps titles rated 3.0 to 3.9 stars and nothing else; `5` keeps exactly 5.0. No title falls in two bands, and every rated title falls in one.
- **Half-star bands** (the switch). _All ratings_, then `5`, `4.5`, `4`, `3.5` … `0.5`, `0`, each half a star wide (`2.5` is 2.5 to 2.9 stars), `5` still exactly 5.0. No trailing `.0`, no `+`.
- **The Unrated** are in no band. They show under _All ratings_ only.
- **The pill** shows the chip's own label after its star: `★ 2+`, `★ 2.5`, `★ 5`; _All ratings_ reads `★ All ratings`, as today. The star is the `StarIcon`, never a `★` glyph.
- **The URL** carries the band itself, in **Points**: `?rating=4-6` (from 4, below 6), `?rating=5-6` under the switch, `?rating=10` for `5`. A link means the same band whatever the switch says. A log-82 link such as `?rating=7.5` or `?rating=8` matches no chip and opens on _All ratings_.
- **The switch**, _Half-star rating filter_, is a Display row after _First genre only_, off by default. It changes which chips the dropdown lists and, on Poster cards, prints the rating as a percent (`87%`) where it otherwise prints the score out of ten (`8.7`).
- **The star.** `StarIcon`, one SVG star traced from the glyph, whose left and right points touch its box's edges, so a percent of the box is that percent of the star. Every drawn `★` uses it: both star strips, the rating pill and the Enrichment note.
- **Movies and Series alike**; one switch for both tabs.

## User Stories

1. As a parent, I want to pick `3+` and see only the films rated 3 to 3.9 stars, so that I can browse one star at a time.
2. As a parent, I want the bands listed `5`, `4+` … `0+`, strongest first, so that the best films are where my finger lands first.
3. As a parent, I want _All ratings_ still first in the list, so that the way out of the filter is easy to find.
4. As a parent, I want `5` to show only the films rated a full five stars, so that the top shelf means the very best.
5. As a parent, I want a film rated 3.9 stars under `3+` and not `4+`, so that a band holds what its star says.
6. As a parent, I want a film rated exactly 4.0 under `4+` and not `3+`, so that a title never shows on two shelves.
7. As a parent, I want every rated title to be in exactly one band, so that going through the bands shows me the whole library.
8. As a parent, I want unrated titles kept out of every band, `0+` included, so that `0+` shows the few titles rated that low, not everything nobody rated.
9. As a parent, I want unrated titles still shown under _All ratings_, so that I can always find them.
10. As a parent, I want a title our sheet rated `0` to show under `0+`, so that a nought is still a rating.
11. As a parent, with TMDB ratings on, I want a film TMDB scores 5.9 under `2+` and one it scores 6.0 under `3+`, so that the bands follow the stars on the card.
12. As a parent, with TMDB ratings off, I want only our own ratings banded, so that the switch still means what it says.
13. As a parent, I want the pill to read `★ 3+` once I pick `3+`, so that I can see which band is on.
14. As a parent, I want the pill to read `★ All ratings` under _All ratings_, so that an unfiltered library looks as it does today.
15. As a parent, I want the Series tab's Rating filter to band the same way, so that ratings mean one thing on both tabs.
16. As a parent, I want a band I picked to stay when I switch between Movies and Series, so that the filter follows me as it does today.
17. As a parent, I want a "nothing here" message when a band holds no titles, so that an empty shelf doesn't look broken.
18. As the household, I want a Display switch, _Half-star rating filter_, so that we can browse by half stars when we want to.
19. As the household, I want the switch off by default, so that whole stars, the simpler reading, come first.
20. As a parent, with the switch on, I want chips `5`, `4.5`, `4` … `0.5`, `0`, so that I can pick half a star at a time.
21. As a parent, with the switch on, I want `2.5` to show titles from 2.5 to 2.9 stars, so that a half-star chip holds only its own half star.
22. As a parent, I want half-star chips labelled without `+`, so that I can tell they are half a star wide and not a whole one.
23. As a parent, with the switch on, I want each Poster card to print its rating as a percent, `87%`, so that the half-star view reads at a glance.
24. As a parent, with the switch on, I want our own 3½ ★ to print `70%`, so that our ratings and TMDB's read on one scale.
25. As a parent, with the switch off, I want cards to print the score out of ten, `8.7`, as today, so that nothing changes until we ask.
26. As a parent, I want the `TMDB` tag still after a TMDB rating in either form, so that I can tell TMDB's from ours.
27. As a parent, I want an unrated card to print no number in either form, so that "nobody rated it" never reads as a nought.
28. As a parent, I want the movie page's picker and the series page's meta line to keep the score out of ten, so that the place where I rate keeps its scale.
29. As the household, I want the switch's line to say what it does to both the filter and the posters, so that we know what flipping it changes.
30. As the household, I want the switch's row drawn only once the settings load, so that it never flickers between on and off.
31. As a parent, I want the Rating pill drawn only once the switch's value is known, so that it never lists the wrong chips for a moment.
32. As a parent, I want cards to print the score out of ten until the settings load, so that the number never waits for the card.
33. As a parent, if I picked a band before the switch was flipped, I want it still to filter and still to show on the pill, so that going back in history keeps what I was looking at.
34. As a parent, I want a saved link with an old floor like `?rating=7.5` to open on _All ratings_ rather than an error, so that an old bookmark still opens.
35. As a parent, I want a link with `?rating=10` to open on the `5` band, so that the top band has a link of its own.
36. As a parent, I want a link with a band to mean the same films whichever way the switch is set, so that a shared link shows what was shared.
37. As a parent, I want a 3½-star rating to fill exactly half of the fourth star I see, so that a half star looks like a half.
38. As a parent, I want a TMDB 5.4 to fill two stars and 70% of the visible third, so that the stars show the score as it is.
39. As a parent, I want the stars on a card, on the movie page and in the picker to fill the same for the same title, so that they never disagree.
40. As a parent, I want the picker's half-star segments to cover the two halves of each star I see, so that clicking the left half of a star sets that half.
41. As a parent, I want the rating pill's star and the Enrichment note's star drawn like the others, so that every star in the app looks the same.
42. As a parent using a screen reader, I want the pill named `Rating: 3+`, so that I hear which band is on.
43. As a parent using a screen reader, I want the picker's segments still announced as `Rate 3½ stars`, so that I hear what a click sets.
44. As the maintainer, I want our stored ratings, the sheet's `Rating` column, the Export and Sync untouched, so that nothing is migrated.
45. As the maintainer, I want _Highest rated_ to keep sorting by the unrounded Shown rating, so that the order is unchanged.
46. As a developer, I want `/home`, `/series` and the rows routes to take `?rating=from` or `?rating=from-below` on the 0–10 scale and answer `400` for anything else, so that the API stays general over the scale.
47. As a developer, I want a bare `?rating=0` to filter nothing, as today, while `?rating=0-2` is a band, so that "no filter" keeps its spelling.
48. As a developer, I want the server never to read the switch, so that a request means the same thing whatever the household set.
49. As a developer, I want two `StarIcon`s on one screen never to share a gradient id, so that one star's fill can't leak into another.

## Implementation Decisions

### Types

- **`RatingBand`** (new, browse types): `{ from: number; below?: number }` in **Points**; no `below` is the top band, `from` alone (`10`).
- **`LibraryQuery.ratingBand`** and **`MovieQuery.ratingBand`** replace `minRating`. Its docblock: **Shown ratings** in this band, never the **Unrated**.
- **`Settings.halfStarBands`** (new): stored `half-star-bands`, `DEFAULT_HALF_STAR_BANDS = false`.
- **`CardPreferences.halfStarBands`** (new) and **`PosterCardMovie.scoreScale: 'points' | 'percent'`** (new).

### Utils (`src/utils/`)

- **`parseRatingBand(value)`** (new, replaces `parseMinRating` and `RATING_CUTOFFS`): exports `WHOLE_STAR_BANDS` and `HALF_STAR_BANDS`, each strongest first, and reads a `?rating=` value as a band only when it is one of either list's chips; anything else is `undefined` (_All ratings_). Either mode's, so a band held across a flip still reads.
- **`parseLibraryQuery`** reads the band through it; **`toLibraryQueryParams`** writes `from` or `from-below`.
- **`toPercentLabel(percent)`** (new): `` `${Math.round(percent)}%` ``, beside `toScoreLabel`, which is unchanged.
- **`starFill`** unchanged: still the one rule both strips fill by.

### Primitives and molecules

- **`StarIcon`** (new, on `IconBase`): the SVG star with points on the 24×24 box's edges; `filled` (0–100, default 100) drawn as a hard left-to-right split by a `linearGradient` with two stops at the same offset, its id from `useId`; the filled share `currentColor`, the rest `rgba(255, 255, 255, 0.22)`. Named `filled` because `IconProps` spreads `SVGProps`, whose `fill` is the SVG paint.
- **`StarRating`**: five `StarIcon`s, each `filled={starFill(rating, n)}`; the overlay and clip go. New prop `valueScale: 'points' | 'percent'` (default `'points'`) picks `toScoreLabel` or `toPercentLabel`.
- **`RatingPicker`**: five `StarIcon`s by `starFill`; its ten segments are now the two halves of the drawn star. Label, `/ 10`, spoken names, preview and clear unchanged.
- **`FilterDropdown`**: `leadingStar` draws a full `StarIcon` in place of the text glyph.
- **`PosterCard`**: hands `scoreScale` to `StarRating` as `valueScale`.

### Features

- **`ratingOptions(band, halfStarBands, onSelect)`** and **`ratingLabel(band)`**: the mode's chips (whole: `5`, `4+` … `0+`; half: `5`, `4.5` … `0`), _All ratings_ first; the selected row by band; no row selected for an other-mode band; the label names either mode's band.
- **`useLibraryQuery`**: `setRatingBand(band | undefined)` replaces the minimum setter.
- **`LibraryFilters`**: the Rating pill waits for `useHalfStarBands()` to answer (as the Genre pill waits for its **Row view**), then lists that mode's chips. Its caption, hidden on screen and part of the accessible name, becomes _Rating_ (was _Minimum rating_, a retired term).
- **The four grids and rows** (movie and series, grid and rows): the empty state keys on `ratingBand`; copy unchanged.
- **`view`**, **`seriesCardView`**: set `scoreScale` from `CardPreferences.halfStarBands`.
- **`useCardPreferences`**: adds `halfStarBands`, `true` only once the read has landed on.
- **`EnrichmentSetup`**: the note's `★` becomes a full `StarIcon`.
- **`DisplaySection`**: the _Half-star rating filter_ `Toggle` row after _First genre only_, before _Start on_; line: _Pick ratings by half stars, so 2.5 shows titles from 2.5 to 2.9 stars, and show each poster's rating as a percent. Off, the filter picks whole stars and posters show the score out of ten._ Drawn only once the read lands; no snackbar.

### App shell (`src/App/`)

- **`saveHalfStarBands`**, the **`DisplayPreferenceProvider`**'s new field, and **`useHalfStarBands()`** (`boolean | null`, `null` until the read lands), the pattern of every Display flag.

### Server

- **The route's `parseRatingBand`** (replaces `parseMinRating`): `from` or `from-below`, each a finite number 0–10, `from < below`; otherwise `400`. A bare `0` is no filter.
- **Both browses**: `shown >= from` and, with a `below`, `AND shown < below`, on `shownRatingSql` as today. Half-point boundaries are exact in binary and TMDB scores are stored to one decimal, so no tolerance.
- **`createSettings`** and a new **Single-signal write** `POST /api/settings/half-star-bands`, as log 81's flag.
- No migration (`settings` is key-value), no schema change.

### Documents

- **Phase 1, before any UI:** the prototype files and `COMPONENT-SPEC.md` sections in the header.
- **Docblocks** at build: every unit above whose contract changes.
- **The checklist:** step 65's line rewritten to what shipped; ✅ only after the refactor.
- **Already done:** the glossary's **Rating bands** section (log 83).
- **Untouched:** the README and CLAUDE.md, which name no cut-off.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a pure function answers, what a component draws and emits, what a read returns from a real in-memory database, what a route answers over HTTP. No test asserts on SQL text or styled-component CSS.
- **`parseRatingBand.test.ts`** (new, replaces `parseMinRating`'s): each mode's chips read; a band from the other mode reads; `7.5`, `8`, `4-5.5`, `6-4`, empty and junk read as none; `10` reads as the top band.
- **`parseLibraryQuery` and `toLibraryQueryParams`**: the round trip with a band and with the top band; the held-genre and held-quality suites move to `ratingBand`.
- **`toPercentLabel.test.ts`** (new): `87` → `87%`, `70` → `70%`, `0` → `0%`, `100` → `100%`, a float such as `86.99999` → `87%`.
- **`ratingOptions.test.ts`**: both modes' rows and labels in order; the selected row; no row for an other-mode band; `ratingLabel` for each band and for none.
- **`useLibraryQuery`**: `setRatingBand` writes and clears `?rating=`.
- **`LibraryFilters`**: no Rating pill until the switch's read lands, then the mode's chips; the pill named `Rating: 3+`.
- **`StarIcon.test.tsx`** (new): the gradient's stops at `filled`%, a default of 100, two icons with distinct gradient ids. Prior art: the other `Icon` suites.
- **`StarRating`, `RatingPicker`, `PosterCard`**: fill suites read each `StarIcon`'s `filled` instead of a clip; suites that matched `★★★★★` text count drawn stars instead; `StarRating` prints both scales; `PosterCard` passes its scale.
- **`FilterDropdown`**: `leadingStar` draws a star icon, none without it.
- **`view`, `seriesCardView`, `useCardPreferences`**: `scoreScale` with the flag on and off; the flag `false` until the read lands.
- **Settings**: the flag's default, its route and its `DisplaySection` row, as log 81's flag was proved.
- **The browse suites, both kinds**: a 5.9 is in `4-6` and not `6-8`, a 6.0 the other way, an Unrated in neither, a 10 in `10` alone, a household `0` in `0-2`; existing `minRating` cases move to bands. Prior art: the `tmdbRatings` browse tests.
- **The routes**: `rating=4-6` and `rating=10` filter; `rating=6-4`, `rating=4-11` and `rating=x` answer `400`; a bare `0` filters nothing. Prior art: `routes.test.ts`' `GET /api/home?rating=` block.
- **The walk** (not a test): the dev library synced with TMDB ratings on; each whole-star band, then the switch on and the half-star bands, on both tabs; a 3½ fills half the fourth star at both sizes; cards print percents under the switch.

## Out of Scope

- A minimum alongside the bands ("3 stars and up" is _All ratings_ now).
- Unrated as a chip of its own.
- A finer grain than half a star.
- The picker's segments, its `/ 10` label and the Series page's meta line.
- _Highest rated_, the household **Rating**'s storage, the sheet, the Export, Sync, **TMDB ratings**.
- The Genre page, whose query has no rating.
- `mol.FieldDiff`'s `3½ ★`, which is copy in a value cell, not a drawn star.

## Further Notes

- **Build order** (log 83's plan):
  1. **Prototype.** The files and spec sections in the header.
  2. **Whole-star bands, end to end.** Types, `parseRatingBand`, the query round trip, the route, both browses, the default chips and the pill; `3+` shows the 3-star films alone on both tabs.
  3. **The switch.** The flag, its route, the provider and hook, the Display row, the half-star chips, and the cards' percent.
  4. **The star.** `StarIcon` in every strip, the pill and the note.
  5. **Docs and walk.**
- **Reverses log 82 Q4** ("no SVG"): the glyph's side bearings are what kept the clip off.
- **The one unmarked state:** a band held across a flip of the switch filters and names itself on the pill, but the dropdown marks no row. It is reachable only through history.
