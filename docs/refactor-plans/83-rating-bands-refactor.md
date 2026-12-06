# Refactor plan: Rating bands, one statement of the chips, the star by the house's rules, comments that fit, the house's spelling in the suites, and the docs that close step 65

> Source initiative: `rating-bands`, issue 777 (step 65).
> Shipped by issues 778 (the prototype amended), 779 (whole-star bands, end
> to end), 780 (the half-star switch, end to end), 781 (the SVG star in every
> strip) and 782 (the walk and the documents), `de5d3e86` to `7b3923b4`.
> Design log: `docs/design-logs/83-rating-bands.md`.
> PRD: `docs/PRDs/83-rating-bands.md` (777). Plan:
> `docs/PRDs/83-rating-bands-plan.md`.
> This is the initiative's closing round. It ticks **Rating bands** and
> closes 777. Filed as issue #783.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`rating-bands` shipped every phase of its plan, and 782's walk passed all
six checks on the dev library. The Rating filter picks a **Rating band**:
_All ratings_, then `5`, `4+` down to `0+` by default, or `5`, `4.5` down to
`0` under _Half-star rating filter_ (**Half-star bands**). The band travels
explicit on the URL in **Points** (`?rating=4-6`, `?rating=10`), the client
reads only a chip's band, the route takes any band on the 0–10 scale, and
both browses write `shown >= from AND shown < below` through
`ratingBandSql`. Under the switch a Poster card prints the **Percent label**
(`87%`). Every drawn star is the SVG `StarIcon`, filled by `starFill`.

Read against its siblings and the house's rules, the build left five
things a later session would trip over.

### 1. Which bands are chips is said twice

`parseRatingBand` (`src/utils/`) finds a URL value among
`[...WHOLE_STAR_BANDS, ...HALF_STAR_BANDS]`, comparing by
`ratingBandParam`. `ratingOptions`' private `isChip`, the guard that keeps
`ratingLabel` from naming a band no chip offers, rebuilds the same spread
and compares by its own `sameBand`. Two statements of one set, in two
layers; a third mode, or a chip dropped from one list, would have to be
remembered in both.

### 2. The star off the house's rules

- **`StarIcon`'s gradient id** strips `useId`'s output with `/:/g`. The
  house's rule for an id that lands in an SVG `url(#…)`, written by
  `LogoLoader` and followed by `WelcomeSplash`, is
  `/[^A-Za-z0-9_-]/g`: whatever React spells an id with, the reference
  survives. React 19.2 spells it `_r_1_`, so `/:/g` strips nothing today;
  the two rules agree by accident, not by the code's shape.
- **`RatingPicker`'s `Star` box** still sets `font-size` off `size`, a
  glyph-era line: the box holds a `StarIcon` and two text-less segments
  now, and nothing in it reads a font size.

### 3. Two docblocks the build wrapped badly

- **`useDisplayPreference`**'s docblock lists the API's fields on one line
  of 101 columns (`halfStarBands, setHalfStarBands, startTab, …`).
- **`DisplayPreferenceProvider`**'s docblock breaks mid-term: _the
  \*\*Start_ ends one short line and _tab\*\*_ begins the next, where the
  build inserted _Half-star rating filter_ without rewrapping.

### 4. The new suites' spelling

- **Two headers** read `// 83: Rating bands, Phase 3 (issue #780): …`
  (`settings.test.ts`, `routes.settings.test.ts`), where their siblings
  directly above read `// 81, Lead genre only, Phase 2 (issue #765): …`
  and every other suite of this initiative reads
  `83, Rating bands, Phase <n> (issue #<n>): …`.
- **One new `describe` title** carries an em dash,
  `GET /api/home?rating= — a Rating band` (`routes.test.ts`), where the
  newest route suites read `<route>: <what>`
  (`GET /api/settings: halfStarBands`, `GET /api/settings: leadGenreOnly`).

### 5. The documents

The release checklist's _Precise ratings_ step still asks for _`8.5+` down
to `5.0+`_ and a `7.5+` pick, cut-offs no screen draws any more, and there
is no _Rating bands_ step. The build has **no journal entry**, and the
feature checklist's row and step 65 read 🚧.

The README is untouched: no top-level folder or rule changes, and it names
no cut-off (log 83 Q19). CLAUDE.md does not change. The glossary already
carries log 83's **Rating bands** section, and the prototype was amended
by 778.

## Solution

One round in five groups, each commit leaving the suite green and the
typecheck clean:

1. **One statement of the chips**: every band either mode offers named
   once, beside the two lists, and read by both the parser and the label.
2. **The star by the house's rules**: the gradient id stripped as
   `LogoLoader`'s is; the picker's box without its glyph-era font size.
3. **Comments that fit**: the two docblocks rewrapped, their words
   unchanged.
4. **The house's spelling in the suites**: the two headers and the one
   `describe` title. No claim changes.
5. **The documents**: the release checklist's steps, the build's journal
   entry, and the entry and tick that close step 65 and issue 777.

## Commits

Every commit is `refactor:` unless it says otherwise, titled
`<type>: [rating-bands] issue #783 <description>`. Each runs the suites
of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is added, removed or weakened, and none changes
its claim: a constant two units now share, an id's spelling, a dead style
line, a comment, a header and a `describe` title are not a claim.

### Group 1: one statement of the chips

1. **Every chip named once.** `parseRatingBand`'s folder gains
   `RATING_CHIPS`, every band either mode's dropdown offers (the two lists
   together), documented beside `WHOLE_STAR_BANDS` and `HALF_STAR_BANDS`
   and exported through the utils barrel with them. `parseRatingBand`
   searches it in place of its own spread; `ratingOptions`' `isChip`
   searches it in place of its own. Each keeps its own comparison:
   `parseRatingBand` matches a URL string by `ratingBandParam`, and
   `ratingOptions` matches a band by `sameBand`, which its selected row
   also needs. Runs `parseRatingBand.test.ts`, `ratingOptions.test.ts`,
   both `LibraryFilters` band suites and the `parseLibraryQuery` and
   `toLibraryQueryParams` band suites.

### Group 2: the star by the house's rules

2. **The gradient id stripped as the house strips one.** `StarIcon` strips
   `useId`'s output with `/[^A-Za-z0-9_-]/g`, `LogoLoader`'s rule, and its
   docblock says so in `WelcomeSplash`'s words (_stripped as `LogoLoader`'s
   are_). React 19.2's `_r_1_` passes through unchanged, so no id moves.
   Runs `StarIcon.test.tsx`, the `StarRating` and `RatingPicker` suites
   and `drawnStars.test.ts`.

3. **The picker's box loses its glyph-era font size.** `RatingPicker`'s
   `Star` drops `font-size`: its `StarIcon` is sized by `size` and its
   segments draw no text. No pixel moves. Runs the `RatingPicker` suites
   and `PosterCard.stars.test.tsx`.

### Group 3: comments that fit

4. **Two docblocks rewrapped.** `useDisplayPreference`'s field list wraps
   at 80 columns; `DisplayPreferenceProvider`'s list of preferences is
   rewrapped so _the **Start tab**_ sits on one line. Their words are
   unchanged. Runs the typecheck only: no code moves.

### Group 4: the house's spelling in the suites

5. **The suites' headers and title in the house's form.** The two server
   headers read `// 83, Rating bands, Phase 3 (issue #780): …`, their
   _what_ unchanged; `routes.test.ts`'s new suite reads
   `GET /api/home: a Rating band in ?rating=`. The older em-dash titles in
   that file are not this initiative's and keep their spelling. Runs
   `settings.test.ts`, `routes.settings.test.ts` and `routes.test.ts`.

### Group 5: the documents

6. **`docs:` the release checklist knows Rating bands.** _Precise
   ratings_' step keeps what still holds (two TMDB-scored films a few
   tenths apart, the 3½ ★, the picker cleared and rated again, _Highest
   rated_ following the printed numbers, the Series tab, TMDB ratings
   off) and drops its two sentences on the `8.5+` cut-offs. A new step
   after it, on the installed app over the family's library with **TMDB
   ratings** on: the Rating pill draws its star and _All ratings_; the
   dropdown lists _All ratings_, `5`, `4+` down to `0+`; `3+` leaves only
   cards rated 3.0 to 3.9 stars, the pill reading `3+`, and the Series tab
   keeps it; a band with no titles shows the empty message; a saved
   `?rating=7.5` opens on _All ratings_; turn on _Half-star rating filter_:
   the dropdown lists `5`, `4.5` down to `0`, `3.5` leaves only 3.5 to 3.9
   stars, and cards print percents (`70%` for a household 3½ ★) with their
   `TMDB` tag; a 3½ fills exactly half the fourth star on a card, on its
   movie page and in the picker; the pill's and the Enrichment note's stars
   are drawn like the strips'; restart the app: the switch is still on;
   turn it off: whole-star chips and scores out of ten are back.

7. **`docs:` the build's journal entry.** _2026-12-06: Rating bands, the
   build (issues 778 to 782)_, placed before this round's: what each slice
   shipped; the walk as 782's issue records it (six checks passed on the
   dev library: each whole-star band holding only its stars, `1+` empty
   with its message; the Series tab keeping `4+`; `?rating=7.5` on _All
   ratings_ and `?rating=10` on `5`; the switch's half-star chips and the
   cards' percents, `?rating=6-8` held across the flip still filtering
   and naming itself `3+`; the 3½ at 100/100/100/50/0 on the card and in
   the picker, its segments the halves of the drawn star; TMDB ratings
   off banding only the household's); and the judgement calls a later
   session needs: the band explicit on the URL in Points, never a floor
   widened by the switch (Q7); the client reads either mode's chips, so a
   band survives a flip and the dropdown then marks no row (Q8); the
   route stays a general band over the scale and never reads the switch
   (Q10, Q14); a bare `0` is no band while `0-2` is one; the **Unrated**
   in no band (Q5); `StarIcon` reversing log 82 Q4, the glyph's bearings
   being what kept the clip off; `filled` and not `fill`, which `SVGProps`
   already owns (Q16); the percent on Poster cards only, through
   `CardPreferences` and `scoreScale` (Q20 to Q22). Its counts are this
   round's measurement of `7b3923b4`'s tree, since 782's issue records
   none.

8. **`docs:` step 65 is done.** The feature checklist's row reads ✅, and
   step 65's line keeps its words with ✅ for 🚧. The dev journal gains
   this round's entry: counts before and after, what each group changed,
   and the follow-ups below. The commit's body closes 777 and this plan's
   issue.

## Decision Document

- **The chips are named once.** `RATING_CHIPS` is the set; how a caller
  compares against it (a URL string, or a band's two ends) stays the
  caller's. `ratingLabel` keeps its guard: it is a pure function with a
  public contract, and a band no chip offers must never be given a chip's
  label, whatever its callers happen to pass today.
- **An SVG id from `useId` is stripped to `[A-Za-z0-9_-]`**, one rule for
  every `url(#…)` the app draws (`LogoLoader`, `WelcomeSplash`,
  `StarIcon`).
- **The two `parseRatingBand`s stay different.** The client's reads only a
  chip and answers `undefined`; the route's reads any band on the scale and
  answers `null` for a `400`. The same split log 82 kept for the two
  `parseMinRating`s: the dropdown's vocabulary is not the endpoint's.
- **The house's suite header** is `<log>, <Initiative>, Phase <n> (issue
#<n>): <what>`; a `describe` title is `<unit>: <what>`; no new em dash.
  Only this initiative's lines change.
- **No behaviour, route, wire shape, schema or prototype changes.** Commits
  1 to 3 move no pixel and no request; commit 4 is comments.

## Testing Decisions

- A good test here states what a household sees or what a read answers
  (which chips the dropdown lists and which is marked, what the pill names,
  which titles a band keeps, how full each drawn star is, what a card
  prints), never which constant, styled box or SQL string did it.
- Coverage is already thorough, and is the round's safety net:
  `parseRatingBand.test.ts` (each mode's chips, the other mode's band, old
  floors, backwards and junk values, `ratingBandParam`'s round trip);
  `ratingOptions.test.ts` (both modes' rows, the marked row, the
  other-mode band, `ratingLabel`); the `LibraryFilters` band and switch
  suites; the `parseLibraryQuery` and `toLibraryQueryParams` band suites;
  `StarIcon.test.tsx` (the stops at `filled`%, distinct ids);
  `StarRating.fill`, `StarRating.valueScale`, the `RatingPicker` suites
  and `PosterCard.stars` through `drawnStars`; both `browse.ratingBand`
  suites against real SQLite; the route suites for `rating=4-6`,
  `rating=10`, the `400`s and the bare `0`.
- **No claim changes.** The test count is the same before and after the
  round, measured on `7b3923b4`'s tree at its start.
- Each group ends on the full suite and `tsc -b --force`; a lone failure in
  the enrichment, `loopbackGuard` or backdrop and `.warm` suites under load
  is rerun once before it is believed.

## Out of Scope

- **The `half-star-bands` route as `lead-genre-only`'s twin**, and
  `saveHalfStarBands` as `saveLeadGenreOnly`'s: every Display flag has its
  own **Single-signal write** and saver, by the house's pattern. Folding
  them is a change to that pattern, not to this initiative.
- **`FilterDropdown`'s and `EnrichmentSetup`'s `Star` wrappers**, each a
  span carrying the accent to its `StarIcon`: two units with two contexts
  (a pill's caption slot, a line of copy), and the molecule and the
  feature share no styles by the Atomic rules.
- **The one unmarked dropdown state** (a band held across a flip):
  log 83 Q8's decision, reachable only through history.
- **The older em-dash `describe` titles** in `routes.test.ts`,
  `routes.series.test.ts`, `routes.settings.test.ts` and
  `settings.test.ts`, and the long `it` titles: earlier initiatives' lines,
  or Prettier's to keep.
- **Step 64's checklist line**, which records what _Precise ratings_
  shipped (`8.5+` down to `5.0+`) and stays a record. The glossary's older
  sections keep their words; log 83's section already retires **Minimum
  rating**.
- **A minimum alongside the bands, Unrated as a chip, a finer grain, the
  picker's segments, the Genre page** (log 83's _Out of scope_).

## Further Notes

- Nothing in this round is visible to a household: commits 1 to 3 draw the
  same pixels and ask for the same titles, and the rest is comments, test
  spelling and documents.
- The release checklist's new step is the next release's to run.
- This plan files nothing else.
