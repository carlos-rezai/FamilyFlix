# 82: Precise ratings

> **Initiative:** `precise-ratings`
> **PRD:** to be written; step 64 of the build order
> **Handoff:** none; phase 1 amends `prim.StarRating.dc.html`,
> `mol.RatingPicker.dc.html`, `FamilyFlix.dc.html` and `COMPONENT-SPEC.md`'s
> StarRating and RatingPicker sections first

This log is the `grill-me` session for **Precise ratings** (step 64), held
against the code as it stood on 2026-12-05 (`153d8242`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the codebase stay consistent
with its naming, code conventions, patterns and architecture. Its input was
step 64's checklist entry (`153d8242`).

## Background

What exists, read off the code:

- **One scale, two grains.** The household **Rating** is `INTEGER` 0–10
  half-star units (log 01 Q6); the **TMDB score** is `REAL` 0–10 to one
  decimal (log 23). One star is two of either, so a household 3½ ★ (`7`) and
  a TMDB `7.0` are the same place on the same scale.
- **The TMDB rating rounds.** `tmdbRating` in `src/utils/shownRating/` is
  `Math.round(tmdbScore)`, and `shownRatingSql` in `library/browse/` is
  `COALESCE(m.rating, CAST(ROUND(m.tmdb_score) AS INTEGER))` (log 43 Q3,
  Q13). A 6.6 and a 7.4 both become `7`: three and a half stars.
- **The number is stars out of five.** `toStarLabel(percent)` rounds to the
  nearest half star and prints one decimal: `StarRating` prints `3.5`, the
  `RatingPicker` `3.5 / 5`, its TMDB placeholder `3.5 / 5 TMDB`.
- **Two ways of filling stars.** `StarRating` clips one run of five `★`
  glyphs to `rating`% of the run's width. That width counts the
  `letter-spacing` after every star, the last one too, so 70% lands short of
  the middle of the fourth star's visible shape. The `RatingPicker` already
  draws each star in its own `size`-wide box with its own overlay (`fillOf`),
  but its glyph sits at the box's left edge, so its half is a hair off too.
- **The Minimum rating is in units.** `RATING_CUTOFFS = [8, 6, 4]`, drawn
  `4+ stars` / `3+ stars` / `2+ stars` by `ratingOptions`; the URL carries
  `?rating=8`; `parseMinRating` (client) drops any value with no row; the
  route's `parseMinRating` takes an integer 0–10 and answers `400` otherwise.
- **The sheet is the household's.** `readSheet` reads `Rating` on its 0–10
  scale, rounded to whole units, and `TMDB rating` as the score; the Export
  writes `Rating` alone (log 43 Q17).

## Problem

A parent reads `3.5` under a film TMDB scores 6.6 and under one it scores
7.4, and can hold neither against TMDB or IMDb, which both print the score
out of ten. Draw every rating at its exact score, print that score, and
filter and sort on it, with no rounding the screen doesn't draw.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `precise-ratings`, step 64: the fill,
   the number, the filter, the sort, Movies and Series alike. ❌ Not changed:
   the household Rating's storage and grain, the sheet's columns, the Export,
   **TMDB ratings**' rule (the household's Rating still wins, log 43 Q4),
   the **TMDB-marked stars**, a `vote_count` threshold.

### Names

2. **What are the new things called?** ✅ Two terms, one retired:
   - **Points**: a rating's place on the shared 0–10 scale, one star two
     points. The household Rating is whole points (its half-star units, the
     same numbers); TMDB's is points to one decimal. `ShownRating.units`
     becomes `ShownRating.points`.
   - **Score label**: the number beside the stars, the **Shown rating** in
     points to one decimal: `5.4`, a household 3½ ★ `7.0`. `toScoreLabel`
     in `src/utils/toScoreLabel/` replaces `toStarLabel`.
   - **TMDB rating** stays the name of TMDB's stars, now the **TMDB score**
     itself, unrounded; the `tmdbRating` function is retired, since it was
     only the rounding.

   ❌ "score" for the household's (it is a **Rating**), "units" for a TMDB
   value (it has no half-star grain), "stars out of ten".

### The arithmetic

3. **How is a rating drawn?** ✅ **Unrounded, star by star.** The percent
   is still `toRatingPercent(points)` (points × 10, now fractional); star
   `n` fills `clamp(percent / 20 − (n − 1), 0, 1)` of itself. A 5.4 is 54%:
   two stars and 70% of the third. One pure unit, lifted from the picker's
   `fillOf` so the two strips cannot disagree:

   ```ts
   // src/utils/starFill/starFill.ts
   /** How full star `nth` (1–5) is for a 0–100 percent, as 0–100 of itself. */
   export function starFill(percent: number | null, nth: number): number;
   ```

4. **The fill bug?** ✅ **Each star fills on its own glyph.** `StarRating`
   draws five `Star`s, each a `size`-square box with the dim glyph and a
   clipped overlay `starFill(rating, n)`% wide, spaced by the flex `gap`
   rather than `letter-spacing`. The glyph is centred in its box in both
   strips (`text-align: center`), so a `★`'s symmetric shape puts 50% on its
   middle. ❌ An SVG star: new art the prototype doesn't draw, and the picker
   would need it too; the glyph is the house's star. ❌ Correcting the one-run
   clip for the spacing: it still cuts through the side bearings.

### The number

5. **What does a card print?** ✅ **The Score label**, `toScoreLabel(percent)`
   = `(percent / 10).toFixed(1)`: `5.4`, `7.0`, a stored household `0` as
   `0.0`. Still nothing when **Unrated**, still the `TMDB` tag after a TMDB
   one. ❌ Two numbers (`5.4 · 2.7 ★`): the stars already say the stars.

6. **The Rating picker?** ✅ **Still ten Half-star segments**, each a
   whole point: a parent rates in half stars, and the stored grain stays. Its
   label prints the **Score label** out of ten, `7.0 / 10`, `Not rated` when
   **Unrated**; the TMDB placeholder fills to the exact score and reads
   `7.4 / 10 TMDB`. A segment's spoken name stays in stars (`Rate 3½ stars`):
   it names the click, not the scale. The Movie form's _Your rating_ is the
   same control.

7. **The movie page's percent?** ✅ **Unrounded.** `detailView`'s
   `tmdbPercent` is `toRatingPercent(movie.tmdbScore)` while **TMDB ratings**
   is on, else `null`; `ratingPercent` is the household's, as before. The
   series page's `seriesView` and both card mappers read `shownRating`, which
   now carries TMDB's points unrounded.

### Filter and sort

8. **The Minimum rating?** ✅ **Points, in half-point steps.**
   `RATING_CUTOFFS = [8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5]`, labelled
   `8.5+` … `5.0+` (`toFixed(1)` and `+`), under _All ratings_ as before. The
   wire carries the points (`?rating=7.5`). A 7.6 passes `7.5+`, not `8.0+`;
   a household 3½ ★ (`7`) passes `7.0+`. Unrated titles still pass none.
   ❌ Whole points only: the household's own grain would then be the only one
   the filter can't name.

9. **On the server?** ✅ **The unrounded Shown rating.** `shownRatingSql` is
   `COALESCE(m.rating, m.tmdb_score)` while **TMDB ratings** is on, `m.rating`
   off; `highestRatedSql` and the `minRating` term read it, in both browses.
   Every cut-off is a multiple of a half, exact in binary, so `>= 7.5` needs
   no tolerance. The route's `parseMinRating` takes any finite number 0–10
   (`400` off the scale), the API staying general over the scale;
   `isRatingValue` keeps the stored Rating an integer.

10. **An old `rating=` URL?** ✅ **The existing rule.** Units and points are
    the same numbers, so `?rating=8` and `?rating=6` keep meaning `8.0+` and
    `6.0+`; `?rating=4` has no row now and reads as _All ratings_, as any
    value with no row does (`parseMinRating`). Nothing is migrated.

### What does not change

11. **Sheet, Export, Sync?** ✅ **Untouched.** The `Rating` column stays the
    household's 0–10 in whole points, `TMDB rating` the score; no Sync writes
    `rating`; the **Shown rating**'s rule and **TMDB ratings** switch are log
    43's.

### Prototype and docs

12. **Prototype first?** ✅ **Yes**: `prim.StarRating` (five boxed stars,
    the Score label), `mol.RatingPicker` (`/ 10`, the centred glyph),
    `FamilyFlix.dc.html` (`starParts`, `starText`, `ratingDefs`), and
    `COMPONENT-SPEC.md`'s two sections, before any of it is built.

13. **Which documents change?** ✅ The glossary now; the checklist's step 64
    to one line and this link. The README names no cut-off or star count,
    so it is untouched. Ticked ✅ only after the refactor.

## Design

### Chosen and rejected

- ✅ Points, one star two; the TMDB rating unrounded; ❌ the half-star
  rounding (log 43 Q3).
- ✅ The Score label out of ten; ❌ stars out of five; ❌ both.
- ✅ Star-by-star fill, `starFill`, centred glyphs; ❌ SVG; ❌ a corrected
  one-run clip.
- ✅ The picker keeps half-star segments, prints `/ 10`.
- ✅ Cut-offs `8.5+` to `5.0+` in half points, on the unrounded Shown
  rating; old URLs by the existing rule.

### The units

| Unit                   | Where                          | Change                                    |
| ---------------------- | ------------------------------ | ----------------------------------------- |
| `starFill`             | `src/utils/starFill/`          | new: one star's fill, from the picker     |
| `toScoreLabel`         | `src/utils/toScoreLabel/`      | new: replaces `toStarLabel`               |
| `shownRating`          | `src/utils/shownRating/`       | `points`, unrounded; `tmdbRating` retired |
| `RATING_CUTOFFS`       | `src/utils/parseMinRating/`    | `[8.5 … 5]`                               |
| `ratingOptions`        | `src/features/search/`         | `8.5+` labels                             |
| `StarRating`           | `src/primitives/StarRating/`   | five boxed stars, the Score label         |
| `RatingPicker`         | `src/components/RatingPicker/` | `starFill`, centred glyph, `/ 10`         |
| `detailView`           | `src/features/movie-detail/`   | `tmdbPercent` unrounded                   |
| `shownRatingSql`       | `server/src/library/browse/`   | `COALESCE(rating, tmdb_score)`            |
| route `parseMinRating` | `server/src/routes/index.ts`   | any number 0–10                           |

## Implementation Plan

1. **Prototype.** The four files of Q12.
2. **The fill.** `starFill`, `StarRating`'s five boxed stars, the picker on
   `starFill` with a centred glyph. Thinnest end-to-end: a household 3½ ★
   draws a clean half on a card.
3. **Precise and printed.** `shownRating`'s `points` unrounded,
   `tmdbRating` retired, `detailView`, `toScoreLabel` on both strips; a 6.6
   and a 7.4 draw and print apart.
4. **Filter and sort.** The cut-offs and labels, the route's parse,
   `shownRatingSql`, both browses.
5. **Docs.** The glossary's follow-ups per Q13.

## Trade-offs

- **Easier:** a parent can read a film's score against TMDB or IMDb; two
  films a point apart look a point apart; the filter can ask for what the
  stars show; one fill rule for both strips.
- **Harder:** the household's own number now reads `7.0` where it read
  `3.5`, a change the family has to learn once; the filter has eight rows
  where it had three.
- **Out of scope:** a finer household grain, the sheet's scale, two
  numbers per card, SVG stars.
