# Plan: Precise ratings, every star strip at the exact score

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/770

Every star strip fills to the exact **Shown rating** and prints it out of
ten, the **Score label**; the Rating filter and _Highest rated_ read it
unrounded. Movies and Series alike. The spec is design log 82 and the PRD
until phase 1 amends the prototype.

## Running the phases

**Phases 1 to 4 are AFK and run under `issue-loop`, in order. Phase 5 is the
agent's walk, then the documents.** Log 82 settled every decision, so none is
left open.

- The phases follow log 82's _Implementation Plan_ and the PRD's build
  order: the prototype (phase 1), the fill (phase 2), precise and printed
  (phase 3), filter and sort (phase 4), the walk (phase 5).
- **Phases 2 to 4 each start from their own RED test** (`tdd`). Phase 1 is
  the prototype and the spec, proved by reading them against log 82. Phase
  5's documents are proved by the walk and a green suite.
- **Every existing test stays green after every phase**, save the ones the
  phase changes on purpose (the label suites, the cut-off suites, the
  fractional-rating route test), each rewritten in the same phase.
- The glossary's **Precise ratings** section was written in the grill-me.
  The checklist's step 64 row stays ⏳ until the refactor. CLAUDE.md and the
  README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: no new route, no new parameter.
  - `GET /api/home`, `/api/series` and the rows routes keep `?rating=`, now
    any finite number 0–10 (`?rating=7.5`); off the scale, not a number or
    empty answers as today (a `400` for the first two).
  - `POST /api/movies/:id/rating` is untouched: `isRatingValue` keeps a
    posted **Rating** a whole point, a fractional one refused.
- **Schema**: no migration. `rating` stays `INTEGER` 0–10 (whole points, the
  household's half-star units); `tmdb_score` stays `REAL` 0–10 to one
  decimal. The **Library sheet**'s `Rating` column, the Export and Sync are
  untouched; no Sync writes `rating`.
- **Key models**:
  - **Points**: one star is two. `ShownRating.units` becomes
    `ShownRating.points`; a TMDB source carries the score unrounded. The
    `tmdbRating` rounding is retired.
  - **One fill rule**: `starFill(percent, nth)`, star `nth` (1–5) filling
    `clamp(percent / 20 − (nth − 1), 0, 1)` of itself, as 0–100; `null`
    fills nothing. Both `StarRating` and the **Rating picker** read it; each
    glyph is centred in its own `size`-square box.
  - **Score label**: `toScoreLabel(percent)`, `(percent / 10).toFixed(1)`,
    replacing `toStarLabel`. `StarRating` prints it with the `TMDB` tag
    after a TMDB one; the picker prints `{label} / 10`, its placeholder
    `{label} / 10 TMDB`, `Not rated` when **Unrated**. A segment's spoken
    name stays in stars (`Rate 3½ stars`).
  - **Minimum rating**: `RATING_CUTOFFS = [8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5]`,
    labelled `8.5+` … `5.0+` under _All ratings_; `parseMinRating` (client)
    keeps its rule, so `?rating=8` and `6` still read and `4` reads as _All
    ratings_.
  - **Server**: `shownRatingSql` is `COALESCE(alias.rating, alias.tmdb_score)`
    while **TMDB ratings** is on, `alias.rating` off; `highestRatedSql` and
    both browses' `minRating` term read it. Every cut-off is a multiple of a
    half, exact in binary: no tolerance.
- **What never changes**: the household Rating's grain and storage, the
  picker's ten **Half-star segments**, their percents, preview and clear,
  **TMDB ratings**' rule (the household's wins, `0` included), the
  **TMDB-marked stars**.
- **Dependencies**: none new.

---

## Phase 1: The prototype amended

**User stories**: the spec for 2 to 4, 6, 10, 11, 17

### What to build

`prim.StarRating.dc.html` draws five stars, each a `size`-square box with
the dim glyph centred and an overlay clipped to its own fill, spaced by the
gap, and prints the Score label (`5.4`, `7.0`, the `TMDB` tag after a TMDB
one). `mol.RatingPicker.dc.html` centres its glyph and reads `7.0 / 10`,
`Not rated`, the placeholder `7.4 / 10 TMDB`. `FamilyFlix.dc.html`'s
`starParts`, `starText` and `ratingDefs` follow: the unrounded fill, the
Score label, the `8.5+` … `5.0+` rows under _All ratings_.
`COMPONENT-SPEC.md`'s StarRating and RatingPicker sections say the same.
From here the prototype rules.

### Acceptance criteria

- [ ] The StarRating prototype draws five boxed, centred stars filling star
      by star (a 5.4 fills two stars and 70% of the third) and prints the
      Score label, nothing when unrated.
- [ ] The RatingPicker prototype prints `/ 10`, `Not rated` and the TMDB
      placeholder; its segments and spoken names are unchanged.
- [ ] The app prototype's Rating filter lists _All ratings_, then `8.5+`
      down to `5.0+`; its cards print out of ten.
- [ ] `COMPONENT-SPEC.md`'s two sections match the prototypes.

---

## Phase 2: The fill

**User stories**: 3 to 5, 12 to 15, 33

### What to build

The RED first: the `starFill` suite expects 54% to fill 100, 100, 70, 0, 0,
`null` to fill nothing, and values past either end clamped.

Then the fill through both strips: `starFill` in `src/utils/`, lifted from
the picker's local fill; `StarRating` drawing five boxed stars, each glyph
centred with its overlay clipped to `starFill`, spaced by the flex gap
rather than letter-spacing; the picker reading `starFill` with a centred
glyph. Its props are unchanged, so every card, meta line and form follows.
The printed number is as today; the next phase changes it.

### Acceptance criteria

- [ ] `starFill`: whole, half and fractional fills, `null`, both ends
      clamped.
- [ ] `StarRating` draws five stars at any rating, unrated included; its
      label and tag are as before.
- [ ] The picker's clicks, clear, preview and spoken names are unchanged,
      and it fills through `starFill`.
- [ ] A household 3½ ★ draws a clean half on a card and on the movie page.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Precise and printed

**User stories**: 1, 2, 6 to 11, 16, 25 (cards and pages), 28 to 30

### What to build

The RED first: the `toScoreLabel` suite expects `54` → `5.4`, `70` → `7.0`,
`0` → `0.0`, `100` → `10.0` and a float such as `66.00000000000001` → `6.6`;
the `shownRating` suite expects a TMDB score carried unrounded as `points`.

Then the precise value through every screen: `ShownRating.points` in place
of `units`, the TMDB score unrounded, `tmdbRating` retired; the movie card
mapper, the series card mapper and the series page reading `points`;
`detailView`'s `tmdbPercent` the unrounded score while **TMDB ratings** is
on, else `null`; `toScoreLabel` replacing `toStarLabel` (and its suite) in
`StarRating` and the picker, the picker printing `/ 10`. A 6.6 and a 7.4 now
draw and print apart on cards, the movie page, the series page and the
Movie form's _Your rating_. Filter and sort still read the rounded server
value; the next phase changes them.

### Acceptance criteria

- [ ] `toScoreLabel` answers the five cases; `toStarLabel` is gone.
- [ ] `shownRating`: a TMDB score is carried unrounded as `points`; the
      household's wins, `0` included; with TMDB ratings off, no TMDB.
- [ ] `StarRating` prints `5.4`, no number when unrated, `0.0` for a stored
      `0`, the `TMDB` tag after the number.
- [ ] The picker reads `7.0 / 10`, `Not rated`, and on an unrated film with
      TMDB ratings on fills to the exact score and reads `7.4 / 10 TMDB`.
- [ ] `detailView`: `tmdbPercent` unrounded; `null` with TMDB ratings off.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Filter and sort, both tabs

**User stories**: 17 to 27, 31, 32

### What to build

The RED first: the movie browse suite, with TMDB ratings on, seeds a 7.6, a
7.4 and a household `7` and asks for a `7.5` floor, expecting the 7.6 alone.

Then the path through every layer: `shownRatingSql` reading the unrounded
score; both browses' `minRating` term and _Highest rated_ following through
it; the route's `parseMinRating` taking any finite number 0–10;
`RATING_CUTOFFS` in half points; `ratingOptions` labelling `8.5+` … `5.0+`
under _All ratings_, the pill showing the held floor. Movies and Series
change together, since both browses read the one `shownRatingSql`.

### Acceptance criteria

- [ ] Both browses, TMDB ratings on: a 7.6 passes `7.5` and a 7.4 does not;
      a household `7` passes `7`; unrated titles pass no floor.
- [ ] Both browses' _Highest rated_: a 7.4 above a 6.6 and above a
      household `7`; ties by title; the unrated last.
- [ ] Both browses, TMDB ratings off: the household's ratings alone, as
      today.
- [ ] Routes: `/home?rating=7.5` narrows (the old _rejects a fractional
      rating_ test rewritten); `?rating=11` is a 400 on every rating route;
      posting a fractional Rating is still refused.
- [ ] `parseMinRating` (client): every new cut-off reads; `8` and `6`
      still read; `4` and other values with no row read as none.
- [ ] `ratingOptions`: _All ratings_ first and the fallback, then `8.5+`
      down to `5.0+`; the pill reads `7.5+` for a held `7.5`.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: Walk it live, then the documents

**User stories**: all, checked live

### What to build

The acceptance walk, done by the agent on the dev library, synced, with
**TMDB ratings** on:

1. On the Movies home, a film TMDB scores near 6.6 and one near 7.4 (or the
   closest pair the library holds) draw different stars and print their
   scores out of ten, each with its `TMDB` tag.
2. A half star is a clean half at the card's size and the movie page's.
3. Open a film the household rated 3½ ★: the meta line prints `7.0`, the
   picker `7.0 / 10`; clear it and the picker fills to TMDB's score,
   `{score} / 10 TMDB`; rate it again.
4. Open the Rating filter: _All ratings_, then `8.5+` down to `5.0+`. Pick
   `7.5+`: every card left reads 7.5 or more and the pill reads `7.5+`.
   _Highest rated_ follows the printed numbers.
5. Open a saved `?rating=4` link: _All ratings_, no error.
6. Switch to the Series tab and see the same filter, sort, cards and series
   page.
7. Turn TMDB ratings off: only the household's ratings are drawn and
   filtered.

Then the documents: the docblocks of `StarRating`, `RatingPicker`,
`shownRating`, `shownRatingSql`, both `parseMinRating`s and
`ratingOptions`; the checklist's step 64 entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's seven checks passes, and the result is recorded on
      the issue.
- [ ] Every changed unit's docblock describes the new face. CLAUDE.md and
      the README are untouched.
- [ ] The checklist's step 64 entry describes the initiative and stays ⏳.
- [ ] The full suite and the typecheck (`--force`) are green.
