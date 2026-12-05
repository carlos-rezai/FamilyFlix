# Refactor plan: Precise ratings, one value per strip, the comments that fit, the house's spelling in the suites, and the docs that close step 64

> Source initiative: `precise-ratings`, issue 770 (step 64).
> Shipped by issues 771 (the prototype amended), 772 (the fill), 773
> (precise points and the Score label), 774 (precise floors and _Highest
> rated_) and 775 (the walk and the documents), `6d40ba18` to `cccd04d3`.
> Design log: `docs/design-logs/82-precise-ratings.md`.
> PRD: `docs/PRDs/82-precise-ratings.md` (770). Plan:
> `docs/PRDs/82-precise-ratings-plan.md`.
> This is the initiative's closing round. It ticks **Precise ratings** and
> closes 770. Filed as issue #776.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`precise-ratings` shipped every phase of its plan, and 775's walk passed
all seven checks on the dev library. Every star strip fills star by star
through `starFill` and prints the **Score label** (`toScoreLabel`); the
**Rating picker** reads `7.0 / 10` and `7.4 / 10 TMDB`; `ShownRating`
carries **Points**, TMDB's unrounded; `shownRatingSql` is
`COALESCE(rating, tmdb_score)`, so the **Minimum rating** (`8.5+` down to
`5.0+`) and _Highest rated_ read the score the cards print, Movies and
Series alike. The route takes any finite floor on the 0–10 scale.

Read against its siblings and the house's rules, the build left five
things a later session would trip over.

### 1. The strip reads its value two ways

Log 82's glossary adds an invariant: _a star strip and its Score label
read the same Points, so a strip can never fill past the number beside
it._ `StarRating` computes `clamped` (the rating held to 0–100, `0` when
**Unrated**) and prints the label from it, but hands the stars the raw
`rating`. The two agree today only because `starFill` clamps each star on
its own; the invariant is kept by accident, not by the code's shape.

### 2. Six comment lines past 80 columns, two new em dashes in shipping code

- **Past 80 columns**: `RatingPicker`'s docblock (85), `ratingOptions`'
  `pointsFor` docblock (91), `StarRatingProps.showValue` (83),
  `parseMinRating`'s (client) docblock (117), `PosterCard.stars.test.tsx`'s
  `fills` docblock (87) and `LibraryFilters.test.tsx`'s rows docblock (81).
- **Em dashes on lines the initiative rewrote**: `placeholderTag`'s
  docblock (`x / 10` — whose rating it is) and the same `parseMinRating`
  line.
- **`RatingPickerProps.size`** still reads _Star glyph size in px_, where
  both strips now draw a `size`-square box with the glyph centred in it,
  as `StarRatingProps.size` now says.
- **`MovieQuery.minRating`** still reads _Keep only movies with
  `rating >= minRating`_: since log 43 it is a floor on the **Shown
  rating**, and since log 82 one in **Points**, between whole points.

### 3. The new suites' headers and titles

- **Seven headers** read `82 — Precise ratings (issue #772): …` (one adds
  `Phase 2`, as a line comment); `shownRating.test.ts`'s reads
  `26 — TMDB ratings (issue #370), 82 — Precise ratings (issue #773): …`.
  The house's header, as logs 80 and 81 spell it, is
  `<log>, <Initiative>, Phase <n> (issue #<n>): <what>`, and two logs join
  with _and_ (`genreChainLabel.test.ts`).
- **Five new `describe` titles** carry an em dash
  (`StarRating — five boxed stars`, `StarRating — the Score label`,
  `RatingPicker — the fill through starFill`, `RatingPicker — the Score
label out of ten`, `PosterCard — the stars at the exact score`), where
  the house's title is `<unit>: <what>` and the newest siblings in those
  files already read so (`PosterCard: the Lazy poster`).

### 4. A vocabulary the app no longer speaks

`FilterDropdown`'s comment was moved to `Minimum rating: 6.0+`, but its
suite still drives the pill with `3+ stars`, a value no screen draws any
more. The molecule knows no ratings, so the claim does not change; the
example should be the one the app hands it.

### 5. The documents

The release checklist has no _Play_ step for the initiative, the build has
**no journal entry**, and the feature checklist's step 64 reads 🚧.

The README is untouched: no top-level folder or rule changes. CLAUDE.md
does not change (log 82 Q13). The glossary already carries log 82's
section, and the prototype was amended by 771.

## Solution

One round in four groups, each commit leaving the suite green and the
typecheck clean:

1. **One value per strip**: `StarRating`'s stars and label read the same
   clamped percent. No behaviour changes.
2. **Comments that fit and say what is true**: the six long lines
   rewrapped, the two em dashes rewritten, the picker's `size` and the
   wire type's `minRating` describing the new face.
3. **The house's spelling in the suites**: the headers, the `describe`
   titles, and the dropdown suite's example value. No claim changes.
4. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and tick that close step 64 and issue 770.

## Commits

Every commit is `refactor:` unless it says otherwise, titled
`<type>: [precise-ratings] issue #776 <description>`. Each runs the
suites of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is added, removed or weakened, and none changes
its claim: a `describe` title, a comment, a header and an example value a
molecule passes through unread are not a claim.

### Group 1: one value per strip

1. **The strip and its label read one value.** `StarRating` hands
   `starFill` the `clamped` percent it already prints from, so the stars
   and the Score label read the same **Points**, the glossary's invariant
   in the code's own shape. `null` still fills nothing (`clamped` is `0`)
   and a percent past either end still fills as before, so no pixel
   moves. Runs `StarRating.test.tsx`, `StarRating.fill.test.tsx` and
   `PosterCard.stars.test.tsx`.

### Group 2: comments that fit and say what is true

2. **Comments to 80 columns, no new em dash.** The six lines of finding 2
   are rewrapped, their words unchanged; `placeholderTag`'s docblock reads
   _The word after the placeholder's `x / 10`: whose rating it is_, and
   `parseMinRating`'s em dash becomes a colon as its neighbours' do. Runs
   the typecheck only: no code moves.

3. **The picker's `size` and the wire's floor say what is true.**
   `RatingPickerProps.size` says each star is a `size`-square box with the
   glyph centred, the strip's gap and hit areas scaling off it, as
   `StarRatingProps.size` does. `MovieQuery.minRating` says it keeps only
   titles whose **Shown rating** is at least the floor, in **Points** on
   the 0–10 scale and not only whole ones, the **Unrated** never passing;
   `SeriesQuery.minRating` already points at it. Runs the typecheck only.

### Group 3: the house's spelling in the suites

4. **The suites' headers in the house's form.** The seven headers read
   `82, Precise ratings, Phase <n> (issue #<n>): <what>`, Phase 2 for 772
   and Phase 3 for 773, their _what_ unchanged; `PosterCard.stars`'s line
   comment becomes the docblock above its `describe`, as its siblings'
   are. `shownRating.test.ts`'s reads `26, TMDB ratings (issue #370), and
82, Precise ratings, Phase 3 (issue #773): …`. Runs the seven suites.

5. **The `describe` titles read `<unit>: <what>`.** The five of finding 3
   trade their em dash for a colon. The older titles in those files are
   not this initiative's and keep their spelling. Runs the three suites.

6. **The dropdown's suite speaks the app's vocabulary.** The four
   `FilterDropdown.test.tsx` cases that drive the rating pill pass `6.0+`
   for `3+ stars` and look for `Minimum rating: 6.0+`, the name its
   comment already gives. Runs `FilterDropdown.test.tsx`.

### Group 4: the documents

7. **`docs:` the release checklist knows Precise ratings.** One step after
   _Lead genre only_ in _Play_, on the installed app over the family's
   library with **TMDB ratings** on: two TMDB-scored films a few tenths
   apart draw different stars and print their scores out of ten, each with
   its `TMDB` tag; a household 3½ ★ draws a clean half of the fourth star
   and prints `7.0`; on its movie page the picker reads `7.0 / 10`, cleared
   it fills to TMDB's score and reads `{score} / 10 TMDB`, rated again it
   holds; the Rating filter lists _All ratings_, then `8.5+` down to
   `5.0+`, and `7.5+` leaves only cards reading 7.5 or more, the pill
   reading `7.5+`; _Highest rated_ follows the printed numbers; the Series
   tab follows; with TMDB ratings off only the household's ratings are
   drawn and filtered.

8. **`docs:` the build's journal entry.** _2026-12-05: Precise ratings,
   the build (issues 771 to 775)_, placed before this round's: what each
   slice shipped; the walk as 775's issue records it (seven checks passed
   on the dev library, Guardians of the Galaxy Vol. 2 and Rear Window the
   closest TMDB-scored pair it held); and the judgement calls a later
   session needs: one fill rule, `starFill`, lifted from the picker so the
   two strips cannot disagree; the glyph centred in its own box in both
   strips, never an SVG star (log 82 Q4); the picker keeps ten **Half-star
   segments**, whole points, and only its label moved to `/ 10` (Q6); the
   route takes any finite floor 0–10 while the client offers eight, the
   route a general API and the dropdown its own vocabulary (Q9); every
   cut-off is a multiple of a half, exact in binary, so the SQL needs no
   tolerance; an old `?rating=4` reads as _All ratings_ by the existing
   rule and nothing is migrated (Q10); the walk's one note, that the
   menu's 340px cap puts `5.0+` a short scroll below the fold, is the
   prototype's own cap. Its counts are 775's at `cccd04d3`.

9. **`docs:` step 64 is done.** The feature checklist's row reads ✅;
   step 64 stays the one line and link it already is. The dev journal
   gains this round's entry: counts before and after, what each group
   changed, and the follow-ups below. The commit's body closes 770 and
   this plan's issue.

## Decision Document

- **A star strip reads one value.** Whatever a strip fills and whatever it
  prints come from the same clamped percent; the per-star clamp in
  `starFill` is the unit's own guard, not the strip's.
- **A cut-off's label is not a Score label.** `ratingOptions`' `pointsFor`
  prints a floor already in **Points** (`7.5+`); `toScoreLabel` prints a
  0–100 percent beside a strip. The two share `toFixed(1)` and nothing
  else, so neither calls the other.
- **"Units" stays the household Rating's storage word.** Log 82 Q2
  rejects _units_ only for a TMDB value; `toRatingUnits`, the rating
  route's "stored units" and the movie-form API's comments describe the
  household's whole points, the same numbers, and stay.
- **The house's suite header** is `<log>, <Initiative>, Phase <n> (issue
#<n>): <what>`, two logs joined with _and_; a `describe` title is
  `<unit>: <what>`; no new em dash. Only this initiative's lines change.
- **No behaviour, route, wire shape, schema or prototype changes.** Commit
  1 moves no pixel; commit 3 changes a type's docblock, not the type.

## Testing Decisions

- A good test here states what a household sees or what a read answers
  (how full each star is drawn, what the label prints, which titles pass
  a floor and in what order), never which styled span or SQL string did
  it.
- Coverage is already thorough: `starFill.test.ts` and
  `toScoreLabel.test.ts` the two new units; `StarRating.fill.test.tsx`,
  `PosterCard.stars.test.tsx` and the picker's two new suites the fill and
  the label through both strips; `shownRating.test.ts` and
  `detailView.test.ts` the unrounded points; both browse suites the
  precise floor and sort against real SQLite, on and off; `routes.test.ts`
  the fractional floor and the off-scale 400; the client `parseMinRating`
  and `ratingOptions` suites the cut-offs and the old URL. Group 1 leans on
  them as its safety net and adds nothing.
- **No claim changes.** The test count is 775's before and after the
  round.
- Each group ends on the full suite and `tsc -b --force`; a lone failure in
  the enrichment, `loopbackGuard` or backdrop and `MovieDetail` `.warm`
  suites under load is rerun once before it is believed.

## Out of Scope

- **One star shared by both strips.** `StarRating` and `RatingPicker` each
  define a `Star` box, a `StarFill` overlay, a `StarGlyph`, `STAR` and
  `STARS`, alike but for the picker's segments, cursor and gap. The
  handoff draws them as two units, `prim.StarRating` and
  `mol.RatingPicker`, with no `prim.Star` between them, and the prototype
  is the spec: a shared primitive needs the prototype amended in a
  grill-me first. `starFill` already keeps the one rule that matters. A
  candidate for its own initiative.
- **The older em-dash `describe` titles** in the `StarRating`,
  `RatingPicker` and `PosterCard` suites, and their long `it` titles:
  earlier initiatives' lines.
- **The filter menu's 340px cap** (775's walk, check 4): the prototype's
  `mol.FilterDropdown` draws it.
- **A finer household grain, two numbers per card, SVG stars, a
  `vote_count` threshold** (log 82's _Out of scope_).
- **The Library sheet, Export and Sync**, untouched by log 82 Q11.

## Further Notes

- Nothing in this round is visible to a household: commit 1 draws the
  same pixels, and the rest is comments, test spelling and documents.
- The release checklist's new step is the next release's to run.
- If the shared star is wanted, it starts as a grill-me that amends the
  prototype; this plan files nothing else.
