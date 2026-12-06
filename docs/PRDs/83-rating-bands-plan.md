# Plan: Rating bands, one star at a time

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/777

The Rating filter picks a band, not a floor: a whole star by default, half a
star under the household's _Half-star rating filter_ switch, which also
prints each Poster card's rating as a percent. Every drawn star is one SVG,
`StarIcon`, filling exactly the share you see. Movies and Series alike. The
spec is design log 83 and the PRD until phase 1 amends the prototype.

## Running the phases

**Phases 1 to 4 are AFK and run under `issue-loop`, in order. Phase 5 is the
agent's walk, then the documents.** Log 83 settled every decision, so none is
left open.

- The phases follow log 83's plan and the PRD's build order: the prototype
  (phase 1), whole-star bands (phase 2), the switch (phase 3), the star
  (phase 4), the walk (phase 5).
- **Phases 2 to 4 each start from their own RED test** (`tdd`). Phase 1 is
  the prototype and the spec, proved by reading them against log 83. Phase
  5's documents are proved by the walk and a green suite.
- **Every existing test stays green after every phase**, save the ones the
  phase changes on purpose (the `minRating` and cut-off suites, the
  `parseMinRating` suites, the fill suites that read a clip, the suites that
  match `★★★★★` text), each rewritten in the same phase.
- The glossary's **Rating bands** section was written in the grill-me. The
  checklist's step 65 row stays ⏳ until the refactor. CLAUDE.md and the
  README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - `GET /api/home`, `/api/series` and the rows routes take `?rating=from`
    or `?rating=from-below`, in **Points** (0–10): `?rating=4-6` is 2.0 to
    2.9 stars, `?rating=10` the top band. Each number finite and 0–10,
    `from < below`; anything else answers `400`. A bare `?rating=0` filters
    nothing, as today; `?rating=0-2` is a band. The server never reads the
    switch.
  - `POST /api/settings/half-star-bands` (new): a **Single-signal write**,
    as log 81's flag.
  - `POST /api/movies/:id/rating` is untouched.
- **Schema**: no migration. `settings` is key-value; the new key is
  `half-star-bands`, `DEFAULT_HALF_STAR_BANDS = false`. `rating` and
  `tmdb_score` are untouched, as are the **Library sheet**'s `Rating`
  column, the Export and Sync.
- **Key models**:
  - **`RatingBand`**: `{ from: number; below?: number }` in Points; no
    `below` is the top band (`from` alone, `10`).
    `LibraryQuery.ratingBand` and `MovieQuery.ratingBand` replace
    `minRating`: **Shown ratings** in the band, never the **Unrated**.
  - **Both browses** filter `shown >= from` and, with a `below`,
    `AND shown < below`, on `shownRatingSql` as today. Half-point
    boundaries are exact in binary and TMDB scores are stored to one
    decimal: no tolerance. _Highest rated_ is unchanged.
  - **Chips**: `WHOLE_STAR_BANDS` (`5`, `4+`, `3+`, `2+`, `1+`, `0+`) and
    `HALF_STAR_BANDS` (`5`, `4.5`, `4` … `0.5`, `0`), each strongest first,
    under _All ratings_. The client reads a `?rating=` value as a band only
    when it is one of either list's chips; anything else, a log-82 floor
    such as `7.5` included, is _All ratings_.
  - **The pill** shows its star, then the band's label (`★ 3+`, `★ 2.5`,
    `★ 5`, `★ All ratings`), the star the `StarIcon`. Its accessible name is
    `Rating: 3+`.
  - **The switch**: `Settings.halfStarBands`, `useHalfStarBands()`
    (`boolean | null`, `null` until the read lands),
    `CardPreferences.halfStarBands` (`true` only once the read has landed
    on), `PosterCardMovie.scoreScale: 'points' | 'percent'`. Under it a
    card prints `toPercentLabel` (`87%`), otherwise `toScoreLabel` (`8.7`),
    the `TMDB` tag after either. The movie page's picker and the series
    page's meta line keep the score out of ten.
  - **`StarIcon`**: one SVG star whose left and right points touch its
    24×24 box's edges; `filled` (0–100, default 100) as a hard
    left-to-right `linearGradient` split, its id from `useId`; the filled
    share `currentColor`, the rest `rgba(255, 255, 255, 0.22)`. `starFill`
    stays the one fill rule.
- **What never changes**: the household **Rating**'s grain and storage, the
  picker's ten **Half-star segments**, its `/ 10` label and spoken names
  (`Rate 3½ stars`), **TMDB ratings**' rule, _Highest rated_, the Genre
  page's query.
- **Dependencies**: none new.

---

## Phase 1: The prototype amended

**User stories**: the spec for all

### What to build

The prototype and the spec say what log 83 says, before any UI is built.
`prim.StarRating.dc.html` draws five SVG stars filled by `starFill` and
prints either scale. `mol.RatingPicker.dc.html` draws the SVG star, its
segments the two halves of each drawn star. `mol.FilterDropdown.dc.html`'s
leading star is the SVG star. `mol.PosterCard.dc.html` prints `87%` under
the switch and `8.7` otherwise. `feat.EnrichmentFlow.dc.html`'s note draws
the SVG star. `FamilyFlix.dc.html` lists the whole-star chips by default and
the half-star chips under the switch, the pill reading `★ 3+`.
`page.SettingsPage.dc.html` draws the _Half-star rating filter_ row after
_First genre only_, with its line. `COMPONENT-SPEC.md`'s StarRating, Icons,
FilterDropdown, RatingPicker, PosterCard and SettingsPage sections say the
same. From here the prototype rules.

### Acceptance criteria

- [ ] The StarRating and RatingPicker prototypes draw SVG stars; a 3½ fills
      exactly half the fourth star at both sizes.
- [ ] The app prototype's Rating filter lists _All ratings_, then `5`, `4+`
      … `0+`; under the switch `5`, `4.5` … `0`; the pill reads the picked
      chip's label after its star.
- [ ] The PosterCard prototype prints the percent under the switch and the
      score out of ten otherwise, the `TMDB` tag after either.
- [ ] The Settings prototype draws the switch's row, off by default, with
      the PRD's line.
- [ ] The six `COMPONENT-SPEC.md` sections match the prototypes.

---

## Phase 2: Whole-star bands, end to end

**User stories**: 1 to 17, 34 to 36, 42, 44 to 48

### What to build

The RED first: the movie browse suite, with TMDB ratings on, seeds a 5.9, a
6.0, an Unrated, a 10 and a household `0`, and asks for `4-6`, expecting
the 5.9 alone.

Then the path through every layer: `RatingBand` replacing `minRating` on
both query types; the route's `parseRatingBand` (`from` or `from-below`,
`400` otherwise, a bare `0` no filter); both browses' band term on
`shownRatingSql`; the client's `parseRatingBand` with both chip lists,
replacing `parseMinRating` and `RATING_CUTOFFS`; `parseLibraryQuery` and
`toLibraryQueryParams` round-tripping the band; `useLibraryQuery`'s
`setRatingBand`; `ratingOptions` and `ratingLabel` listing the whole-star
chips under _All ratings_; the pill's caption _Rating_ and its label after
the star. The half-star chips are not listed yet, though a half-star band
in the URL already reads and filters. The four grids' and rows' empty
states key on `ratingBand`. Movies and Series change together.

### Acceptance criteria

- [ ] Both browses, TMDB ratings on: a 5.9 is in `4-6` and not `6-8`, a 6.0
      the other way; an Unrated is in no band; a 10 is in `10` alone; a
      household `0` is in `0-2`.
- [ ] Both browses, TMDB ratings off: only the household's ratings band.
- [ ] Routes: `rating=4-6` and `rating=10` filter; `rating=6-4`,
      `rating=4-11` and `rating=x` answer `400`; a bare `0` filters nothing.
- [ ] `parseRatingBand` (client): each mode's chips read; `7.5`, `8`,
      `4-5.5`, `6-4`, empty and junk read as none; `10` reads as the top
      band.
- [ ] `parseLibraryQuery` and `toLibraryQueryParams` round-trip a band and
      the top band; `setRatingBand` writes and clears `?rating=`.
- [ ] `ratingOptions`: _All ratings_, then `5`, `4+` … `0+`; the selected
      row by band; `ratingLabel` names each band and none.
- [ ] The pill reads `★ 3+`, is named `Rating: 3+`, and reads
      `★ All ratings` under _All ratings_; a band held across the Movies/Series switch
      stays.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: The switch

**User stories**: 18 to 33

### What to build

The RED first: the settings suite expects `halfStarBands` to default to
`false` and `POST /api/settings/half-star-bands` to set it.

Then the switch through every layer: the stored `half-star-bands` key and
its Single-signal route; `saveHalfStarBands` and `useHalfStarBands()` on the
**DisplayPreferenceProvider**, the pattern of every Display flag; the
`DisplaySection` row after _First genre only_, drawn only once the read
lands, no snackbar. The Rating pill waits for the switch's read, then lists
that mode's chips; a band from the other mode still filters and names
itself on the pill, with no row marked. `toPercentLabel` beside
`toScoreLabel`; `CardPreferences.halfStarBands`; `view` and
`seriesCardView` setting `scoreScale`; `PosterCard` handing it to
`StarRating` as `valueScale`, so cards print `87%` under the switch and
`8.7` until the read lands or with it off.

### Acceptance criteria

- [ ] Settings: the flag defaults off; its route sets it; the Display row
      is drawn only once the read lands, after _First genre only_, with the
      PRD's line.
- [ ] `LibraryFilters`: no Rating pill until the read lands; then whole-star
      chips with the switch off, `5`, `4.5` … `0` with it on.
- [ ] `ratingOptions` in half-star mode: rows and labels in order, no `+`
      and no trailing `.0`; no row selected for an other-mode band, whose
      label still reads on the pill.
- [ ] `toPercentLabel`: `87` → `87%`, `70` → `70%`, `0` → `0%`, `100` →
      `100%`, `86.99999` → `87%`.
- [ ] `useCardPreferences`: `halfStarBands` is `false` until the read lands.
      `view` and `seriesCardView` set `scoreScale` by the flag.
- [ ] `StarRating` prints both scales, the `TMDB` tag after either and no
      number when unrated; `PosterCard` passes its scale. The picker and the
      series page's meta line still print out of ten.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: The star

**User stories**: 37 to 41, 43, 49

### What to build

The RED first: the `StarIcon` suite expects the gradient's two stops at
`filled`%, a default of 100, and two icons on one screen with distinct
gradient ids.

Then the star everywhere one is drawn: `StarIcon` on `IconBase`;
`StarRating` drawing five of them by `starFill`, its overlay and clip gone;
the picker drawing them by `starFill`, its ten segments the two halves of
each drawn star; `FilterDropdown`'s `leadingStar` and the Enrichment note
drawing a full `StarIcon` in place of the text glyph. The fill suites read
each icon's `filled` instead of a clip; suites that matched `★★★★★` text
count drawn stars.

### Acceptance criteria

- [ ] `StarIcon`: stops at `filled`%, default 100, distinct gradient ids.
- [ ] `StarRating` and the picker fill each star by `starFill`: a 5.4 fills
      100, 100, 70, 0, 0; a 3½ fills the fourth star 50.
- [ ] The picker's clicks, clear, preview and spoken names
      (`Rate 3½ stars`) are unchanged.
- [ ] `FilterDropdown` draws a star icon with `leadingStar` and none
      without; the Enrichment note draws one.
- [ ] No `★` text glyph is left in a drawn star (`mol.FieldDiff`'s copy
      excepted).
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: Walk it live, then the documents

**User stories**: all, checked live

### What to build

The acceptance walk, done by the agent on the dev library, synced, with
**TMDB ratings** on:

1. Open the Rating filter on the Movies home: _All ratings_, then `5`, `4+`
   … `0+`. Pick each band in turn: every card left shows that many whole
   stars, the pill reads its label, and an empty band shows the "nothing
   here" message.
2. Switch to the Series tab: the band stays and filters the same way.
3. Open a saved `?rating=7.5` link: _All ratings_, no error. Open
   `?rating=10`: the `5` band.
4. Turn _Half-star rating filter_ on in Settings → Display: the dropdown
   lists `5`, `4.5` … `0`; `2.5` shows titles from 2.5 to 2.9 stars; cards
   print percents, the `TMDB` tag after a TMDB one; a household 3½ ★ prints
   `70%`. Go back in history to a whole-star band: it still filters and
   names itself on the pill.
5. A 3½ fills exactly half the fourth star on a card and on the movie page;
   the picker's left half of a star sets that half; the pill's and the
   Enrichment note's stars look like the rest.
6. Turn the switch and TMDB ratings off: cards print out of ten, and only
   the household's ratings band.

Then the documents: the docblocks of every unit whose contract changed
(`RatingBand`, both `parseRatingBand`s, `ratingOptions`, `StarIcon`,
`StarRating`, `RatingPicker`, `PosterCard`, `DisplaySection`, the browses'
band term); the checklist's step 65 entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's six checks passes, and the result is recorded on
      the issue.
- [ ] Every changed unit's docblock describes the new face. CLAUDE.md and
      the README are untouched.
- [ ] The checklist's step 65 entry describes the initiative and stays ⏳.
- [ ] The full suite and the typecheck (`--force`) are green.
