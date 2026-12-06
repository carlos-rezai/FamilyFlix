# 83: Rating bands

> **Initiative:** `rating-bands`
> **PRD:** not yet written; step 65 of the build order
> **Handoff:** none; phase 1 amends `prim.StarRating.dc.html`,
> `mol.RatingPicker.dc.html`, `mol.FilterDropdown.dc.html`,
> `feat.EnrichmentFlow.dc.html`, `FamilyFlix.dc.html`,
> `page.SettingsPage.dc.html` and `COMPONENT-SPEC.md` first

This log is the `grill-me` session for **Rating bands** (step 65), held
against the code as it stood on 2026-12-06 (`4f7fbcb6`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the codebase stay consistent
with its naming, code conventions, patterns and architecture. Its input was
step 65's checklist entry (`4f7fbcb6`), whose bullets were already approved
and whose _To grill_ list this session answers.

## Background

What exists, read off the code after log 82 shipped:

- **The filter is a floor.** `RATING_CUTOFFS = [8.5, 8, … 5]` in
  `src/utils/parseMinRating/`, labelled `8.5+` … `5.0+` by `ratingOptions`
  in `src/features/search/`, under _All ratings_. `LibraryQuery.minRating`
  carries it; the app URL and `GET /api/home` (and `/api/series`) share
  `?rating=7.5` through `parseLibraryQuery` and `toLibraryQueryParams`. The
  client reads only a value with a row; the route's `parseMinRating` takes
  any finite 0–10 and answers `400` otherwise; a `0` is no minimum. Both
  browses filter `shownRatingSql(...) >= ?`. **Unrated** titles pass none.
- **The rating pill** is a `FilterDropdown` with `leadingStar` (an accent
  `★` text glyph) and `showLabel={false}`, drawn whenever the header is.
- **The stars.** `StarRating` draws five boxed `★` glyphs, each with an
  accent overlay clipped to `starFill(percent, n)`% of its box (log 82 Q4);
  `RatingPicker` the same per segment pair. The `★` glyph is narrower than
  its box and sits inside side bearings, so a 70% clip of the box is not
  70% of the visible star: the fill log 82 set out to fix is still off. A
  `★` is also drawn by the rating pill and the Enrichment note
  (`EnrichmentSetup`).
- **The Display group** holds four `Toggle` rows (_Ultrawide margins_, _Fill
  in ratings from TMDB_, _Show video quality_, _First genre only_) and _Start
  on_. Each preference is stored in `settings`, written by a **Single-signal
  write** (`POST /api/settings/<flag>`), saved by `src/App/save<Flag>/` and
  held by `DisplayPreferenceProvider`, read by a hook in `src/App/use<Flag>/`.

## Problem

A parent picks `7.0+` and gets every film from 3½ stars to 5, mixed. They
think in whole stars and want to see the 3-star films, then the 4-star
ones, one shelf at a time. Give the Rating filter whole-star bands, each
showing only its own star, with half-star bands behind a household switch;
and draw every star so its fill is the share of the star you can see.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `rating-bands`, step 65: the bands, the
   switch, the `StarIcon` fill, Movies and Series alike. ❌ Not changed: the
   **Score label** (`5.4` beside every strip, both modes, log 82 Q5),
   _Highest rated_ (still the unrounded **Shown rating**), the **Rating
   picker**'s ten **Half-star segments** and `/ 10` label, the household
   **Rating**'s storage, the sheet, the Export, **TMDB ratings**.

### Names

2. **What are the new things called?** ✅
   - **Rating band**: what the Rating filter now asks for, a span of
     **Shown ratings** in **Points** from its floor up to just below the next
     band's (`from`, `below`), the top band `5` alone being a single value
     (`from: 10`, no `below`). `RatingBand` in `src/types/browse.ts`;
     `LibraryQuery.ratingBand` replaces `minRating`.
   - **Half-star bands**: the household switch (`Settings.halfStarBands`,
     stored `half-star-bands`, default `false`) under which the bands are
     half a star wide.
   - **Minimum rating** is retired, with `RATING_CUTOFFS` and
     `parseMinRating`.

   ❌ "Rating range" (reads as two ends the parent picks), "rating bucket",
   "star filter"; ❌ "half-star filter" for the switch, since it names the
   control and not the rule.

### The bands

3. **Which chips, in which order?** ✅ Strongest first, as the prototype's
   `ratingDefs` and _Highest rated_ already read: _All ratings_, `5`, `4+`,
   `3+`, `2+`, `1+`, `0+`. The checklist listed them weakest first; that was
   the set, not an order, and the best films belong under the finger first.

   | Chip | Stars       | Points (`from`, `below`) |
   | ---- | ----------- | ------------------------ |
   | `5`  | exactly 5.0 | `10`                     |
   | `4+` | 4.0 to 4.9  | `8`, `10`                |
   | `3+` | 3.0 to 3.9  | `6`, `8`                 |
   | `2+` | 2.0 to 2.9  | `4`, `6`                 |
   | `1+` | 1.0 to 1.9  | `2`, `4`                 |
   | `0+` | 0.0 to 0.9  | `0`, `2`                 |

   No title falls in two bands, and every rated title falls in one.

4. **Under the switch?** ✅ Eleven chips, strongest first: _All ratings_,
   `5`, `4.5`, `4`, `3.5`, `3`, `2.5`, `2`, `1.5`, `1`, `0.5`, `0`. Each is
   one point wide (`2.5` is `5`, `6`: 2.5 to 2.9 stars), `5` still exactly
   `10`. Labels are the star count as the picker's halves read it, no
   trailing `.0` and no `+`: the `+` is what says "the whole star" in the
   default mode, and a half-star band is not one. ❌ `1.0`, `2.0`: the
   checklist's sketch mixed `0` and `1.0`; one rule, no decimals on a whole
   number, reads cleaner.

5. **The Unrated?** ✅ **In no band**, as they passed no minimum (log 82
   Q8): `0+` and `0` hold titles rated 0.0 to 1.9 (or 0.0 to 0.9) points, a
   household `0` from a sheet or a TMDB score that low. An **Unrated** title
   is found under _All ratings_ alone. ❌ Unrated under `0+`: its five empty
   stars mean "no rating", not "nought", the distinction log 01 Q6 drew, and
   a `0+` shelf full of unrated titles would bury the few rated that low.

6. **The pill's label?** ✅ **The chip's own label in stars**, after the
   pill's leading star: `★ 2+`, `★ 2.5`, `★ 5`; _All ratings_ with none.
   (Amended after issue 781: _All ratings_ keeps its words, `★ All ratings`
   as today, the star the `StarIcon` like every other.)
   ❌ Points (`4.0–5.9`): the chips are stars now, and the pill repeats the
   chip the parent pressed.

### The wire and the URL

7. **What does `?rating=` carry?** ✅ **The band, explicit, in Points**:
   `?rating=4-6` (from 4, below 6), `?rating=5-6` under the switch,
   `?rating=10` for `5`. The app URL and the API share it, as today, through
   `parseLibraryQuery` and `toLibraryQueryParams`. Self-describing, so the
   URL means the same band whatever the switch says, the server never reads
   the switch, and no route learns of it. ❌ The floor alone with the width
   read from the switch: `?rating=4` would mean `2+` or `2` by a setting the
   URL doesn't carry, the client parse would need the setting before the
   home could be asked for, and a request racing a flip would filter one way
   behind a pill reading the other. ❌ Two parameters (`rating`, `below`):
   one band, one parameter.

8. **What does the client read?** ✅ **Only a chip's band.**
   `parseRatingBand` reads a value as a band only when it is one of either
   mode's chips (`WHOLE_STAR_BANDS` or `HALF_STAR_BANDS`, the top band in
   both); anything else is _All ratings_, the existing rule. Either mode's,
   not only the current one's, so a band held across a flip still filters
   and still names itself on the pill (Q6's labels never collide between the
   modes); the dropdown then marks no row, the one case where none is
   chosen, reachable only through history across a flip.

9. **An old `?rating=`?** ✅ **The existing rule.** Log 82's `?rating=7.5`
   and `?rating=8` are no chip's band and read as _All ratings_; nothing is
   migrated. A bare `?rating=10` is now the `5` chip.

10. **On the server?** ✅ **A general band over the scale**, as log 82 Q9
    kept the route general. The route's `parseRatingBand` takes `from` or
    `from-below`, each a finite number 0–10, `from < below`, and answers
    `400` otherwise; a bare `0` is still no filter, a `0-2` is a band. Both
    browses write `shown >= ?` and, with a `below`, `AND shown < ?`, on
    `shownRatingSql` as today. A half-point boundary is exact in binary and
    TMDB scores are stored to one decimal, so `< 6` needs no tolerance.

### The switch

11. **Its copy?** ✅ Worded for a parent, as _First genre only_ is:
    - Title: _Half-star rating filter_
    - Line: _Pick ratings by half stars, so 2.5 shows titles from 2.5 to
      2.9 stars. Off, the filter picks whole stars: 2+ shows 2 to 2.9._

    ❌ _Half stars_ alone: the picker already rates in half stars, and the
    row does not change that.

12. **Default and place?** ✅ **Off** (whole-star chips), as the checklist
    approved. In Display **after _First genre only_, before _Start on_**,
    with the other `Toggle` rows; drawn only once the settings read lands,
    no snackbar.

13. **One for both tabs?** ✅ **One.** The Rating pill is one control over
    both tabs' **Library query** (log 81 Q8's reasoning).

14. **Where is it read?** ✅ **The client, by the Rating pill alone.** The
    switch decides which chips the dropdown lists; the band it picks is then
    explicit on the URL (Q7). `useHalfStarBands()` in
    `src/App/useHalfStarBands/` answers `boolean | null`, `null` until the
    read lands, and `LibraryFilters` draws the Rating pill only once it is
    known, as the Genre pill waits for its **Row view**. ❌ Read by the server
    per query as **Lead genre only** is: that switch changes what a request
    means; this one only which requests the dropdown offers.

### The stars

15. **The fill?** ✅ **`StarIcon`**, the checklist's approved fix, in
    `src/primitives/Icon/StarIcon.tsx` on `IconBase`: one SVG star traced
    from the `★` glyph, its left and right points on the 24×24 box's edges,
    so a percent of the box is that percent of the star. Its share is
    `filled` (0–100, default 100), drawn as a hard left-to-right split by a
    `linearGradient` with two stops at the same offset, its id from `useId`
    so two stars never share one. The filled share is `currentColor`, the
    rest a dim white (`rgba(255, 255, 255, 0.22)`, today's empty glyph) by
    default. This reverses log 82 Q4's "no SVG": the glyph's bearings are
    what kept the clip off.

16. **Why `filled`, not `fill`?** ✅ `IconProps` spreads `SVGProps`, whose
    `fill` is the SVG attribute (a paint, not a share); a prop of the same
    name would shadow it. ❌ `percent`: says nothing of what is filled.

17. **Who draws it?** ✅ **Every `★`**: `StarRating`'s five stars (each
    `filled={starFill(rating, n)}`, the overlay and the clip gone), the
    `RatingPicker`'s five (its segments keep the two halves of each box,
    which are now the two halves of the star), the rating pill's leading
    star (`FilterDropdown`'s `leadingStar`, full) and the Enrichment note's
    (full). `starFill` stays the one rule both strips fill by. The
    prototype's `mol.FieldDiff` `3½ ★` is copy in a value cell, not a drawn
    star, and stays.

### Proof and documents

18. **What proves it?** ✅ `parseRatingBand.test.ts`: each mode's chips
    read, a band from the other mode reads, `7.5`, `8`, `4-5.5`, `6-4` and
    junk read as none. `toLibraryQueryParams`' round trip with a band and
    with the top band. `ratingOptions.test.ts`: both modes' rows and labels,
    the selected row, no row for an other-mode band, `ratingLabel` for each.
    The route: `rating=4-6` and `rating=10` filter, `rating=6-4`,
    `rating=4-11` and `rating=x` answer `400`, a bare `0` filters nothing.
    Both browse suites: a 5.9 is in `4-6` and not `6-8`, a 6.0 the other way,
    an Unrated in neither, a 10 in `10` alone. `StarIcon.test.tsx`: the
    gradient's stop at `filled`%, two icons with distinct ids.
    `StarRating`'s and the picker's fill suites on `StarIcon`. Settings: the
    flag's default, route and row, as log 81 Q14; `LibraryFilters`: no
    Rating pill until the read lands, then the mode's chips.

19. **Which documents change?** ✅ This log; the checklist (step 65 to one
    line and this link, its row 🚧); the glossary (a **Rating bands**
    section). At phase 1, the prototype files in the header and
    `COMPONENT-SPEC.md`'s StarRating, Icons, FilterDropdown, RatingPicker
    and SettingsPage sections. The README names no cut-off, so it is
    untouched. Ticked ✅ only after the refactor.

## Design

### Chosen and rejected

- ✅ Bands, each one star (or under the switch half a star) wide, strongest
  first; ❌ a floor (log 82's minimum).
- ✅ The band explicit on the URL in Points; ❌ a floor widened by the
  switch; ❌ two parameters.
- ✅ The switch read by the Rating pill alone; ❌ read by the server.
- ✅ Unrated in no band; ❌ under `0+`.
- ✅ `StarIcon`, an SVG star filled by a hard gradient split; ❌ the `★`
  glyph clipped (its bearings, log 82's leftover).

### Types

```ts
// src/types/browse.ts
/**
 * A **Rating band**: **Shown ratings** from `from` up to just below `below`,
 * in **Points**; with no `below`, `from` alone (the top band, `10`).
 */
export interface RatingBand {
  from: number;
  below?: number;
}

export interface LibraryQuery {
  // ...
  /** Keep only titles whose **Shown rating** is in this band; never the **Unrated**. */
  ratingBand?: RatingBand;
}

// src/types/settings.ts
/** _Half-star rating filter_ (**Half-star bands**) until turned on: off. */
export const DEFAULT_HALF_STAR_BANDS = false;
// Settings.halfStarBands: boolean

// src/utils/parseRatingBand/parseRatingBand.ts
/** The default chips' bands, strongest first: `5`, `4+` … `0+`. */
export const WHOLE_STAR_BANDS: readonly RatingBand[];
/** **Half-star bands**' chips, strongest first: `5`, `4.5` … `0`. */
export const HALF_STAR_BANDS: readonly RatingBand[];
/** A URL's `?rating=` as one of either list's bands, or `undefined`. */
export function parseRatingBand(value: string | null): RatingBand | undefined;

// src/primitives/Icon/StarIcon.tsx
export const StarIcon: (props: IconProps & { filled?: number }) => JSX.Element;
```

### The units

| Unit                                | Where                                          | Change                                       |
| ----------------------------------- | ---------------------------------------------- | -------------------------------------------- |
| `RatingBand`, `LibraryQuery`        | `src/types/browse.ts`                          | `ratingBand` replaces `minRating`            |
| `parseRatingBand`                   | `src/utils/parseRatingBand/`                   | new: replaces `parseMinRating`, the cut-offs |
| `parseLibraryQuery`                 | `src/utils/parseLibraryQuery/`                 | reads the band                               |
| `toLibraryQueryParams`              | `src/utils/toLibraryQueryParams/`              | writes `from` or `from-below`                |
| `ratingOptions`, `ratingLabel`      | `src/features/search/ratingOptions/`           | the mode's chips, the band's label           |
| `useLibraryQuery`                   | `src/features/search/useLibraryQuery/`         | `setRatingBand(band \| undefined)`           |
| `LibraryFilters`                    | `src/features/search/LibraryFilters/`          | the pill waits for the switch                |
| grids and rows (4)                  | `src/features/library/`                        | empty state on `ratingBand`                  |
| route `parseRatingBand`             | `server/src/routes/index.ts`                   | `from` or `from-below`, 0–10                 |
| `createBrowse`, both kinds          | `server/src/library/browse/`, `series/browse/` | `>= from` and `< below`                      |
| `createSettings`, route (new)       | `server/src/library/settings/`, `routes/`      | `half-star-bands`, `POST` a flag             |
| `saveHalfStarBands`, provider, hook | `src/App/`                                     | lands, holds, saves, `useHalfStarBands`      |
| `DisplaySection`                    | `src/features/settings/DisplaySection/`        | the _Half-star rating filter_ row            |
| `StarIcon` (new)                    | `src/primitives/Icon/`                         | the SVG star, `filled`                       |
| `StarRating`, `RatingPicker`        | `src/primitives/`, `src/components/`           | five `StarIcon`s by `starFill`               |
| `FilterDropdown`, `EnrichmentSetup` | `src/components/`, `src/features/enrichment/`  | a full `StarIcon` for the `★`                |

```mermaid
flowchart LR
  ROW["DisplaySection: Half-star rating filter"] --> PROV["DisplayPreferenceProvider"]
  PROV --> HOOK["useHalfStarBands"] --> PILL["LibraryFilters: Rating pill"]
  PILL --> OPTS["ratingOptions: the mode's chips"]
  OPTS --> URL["?rating=4-6"]
  URL --> PARSE["parseLibraryQuery"] --> API["GET /api/home, /api/series"]
  API --> BROWSE["browse: shown >= 4 AND shown < 6"]
```

## Implementation Plan

1. **Prototype.** The files in the header: `ratingDefs` as two lists and
   the switch, the Display row, `StarIcon` in every strip, the pill and the
   note.
2. **Whole-star bands, end to end.** `RatingBand`, `parseRatingBand`, the
   query round trip, the route and both browses, `ratingOptions`' default
   chips and the pill; picking `3+` shows the 3-star films alone, Movies and
   Series.
3. **The switch.** The flag stored, its route, `saveHalfStarBands`, the
   provider, `useHalfStarBands`, the Display row; the pill waits for it and
   lists half-star chips under it.
4. **The star.** `StarIcon`; `StarRating`, `RatingPicker`, the pill's star
   and the note on it; a 3½ fills exactly half the fourth star you see.
5. **Docs.** The glossary's follow-ups per Q19.

## Trade-offs

- **Easier:** a parent browses one star at a time; a band names itself, so
  the URL, the pill and the request cannot disagree; the stars fill what
  they show.
- **Harder:** _All ratings_ is the only way to see "3 stars and up" now; a
  band picked across a switch flip leaves the dropdown with no row marked;
  one more Display flag through the provider.
- **Out of scope:** a minimum alongside the bands, Unrated as a chip of its
  own, a finer grain, the picker's segments, the Genre page (its query has
  no rating, as before).

## Amendment: the card's number

Held the same day, before any build, at the maintainer's request: under
**Half-star bands** a **Poster card** prints its rating as a percent beside
the stars; by default it prints the score out of ten, as log 82 left it
(`8.7`). These answers add to the ones above. Where Q1 and Q11 say the
**Score label** is untouched and word the switch's line, Q20 and Q24 now
apply.

20. **What does a card print?** ✅ **By the switch.** Off: the **Score
    label**, `8.7`, unchanged. On: the **Percent label**, the **Shown
    rating** as a whole percent of the scale, `87%` (points × 10, rounded;
    a household 3½ ★ `70%`). Still nothing when **Unrated**, still the
    `TMDB` tag after a TMDB one. ❌ Percent to one decimal: TMDB's one
    decimal of points is already a whole percent.

21. **Where?** ✅ **Poster cards only**, Movies and Series, every row and
    grid that draws one. The **Series page**'s meta line keeps the Score
    label and the **Rating picker** keeps `8.7 / 10`: the request names the
    card, and the picker writes in half stars, whose label is the scale it
    sets. ❌ Every strip: a later step can widen it if the household asks.

22. **How does a card know?** ✅ **Card preferences.** `CardPreferences`
    gains `halfStarBands`, read in `useCardPreferences` as `true` only once
    the settings read has landed on, as its siblings are. The mappers
    (`view`, `seriesCardView`) set `PosterCardMovie.scoreScale: 'points' |
'percent'`; `PosterCard` hands it to `StarRating` as `valueScale`
    (default `'points'`), so the primitive and the molecule stay without
    domain knowledge. Before the read lands a card prints points, the
    convention every card preference follows. ❌ Holding the number back
    until it lands: no other card field waits, and the stars and number
    would arrive apart.

23. **The unit?** ✅ `toPercentLabel(percent)` in `src/utils/toPercentLabel/`,
    `` `${Math.round(percent)}%` ``, beside `toScoreLabel`; `StarRating`
    picks one by `valueScale`. ❌ A second argument on `toScoreLabel`: the
    **Score label** is points by definition.

24. **The switch's line?** ✅ Title unchanged, _Half-star rating filter_;
    line: _Pick ratings by half stars, so 2.5 shows titles from 2.5 to 2.9
    stars, and show each poster's rating as a percent. Off, the filter picks
    whole stars and posters show the score out of ten._

25. **Proof and prototype?** ✅ `toPercentLabel.test.ts`; `StarRating` both
    scales; `PosterCard` passing its scale; the mappers and
    `useCardPreferences` with the flag on and off. Phase 1 also amends
    `mol.PosterCard.dc.html` and `prim.StarRating.dc.html` (the percent
    form) and `COMPONENT-SPEC.md`'s PosterCard section. The plan's phase 3
    (the switch) carries it.
