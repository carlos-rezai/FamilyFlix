> **Initiative:** `precise-ratings`
> **Issue:** #770 (the PRD, step 64)
> **Design log:** `docs/design-logs/82-precise-ratings.md`
> **Handoff:** none; phase 1 amends `prim.StarRating.dc.html`, `mol.RatingPicker.dc.html`, `FamilyFlix.dc.html` and `COMPONENT-SPEC.md`'s StarRating and RatingPicker sections first.
> **Build order:** step 64, **Precise ratings**. No migration, no new dependency, no new route.

## Problem Statement

A TMDB score is rounded to whole half stars before it is drawn, so a film TMDB scores 6.6 and one it scores 7.4 both draw three and a half stars, and both print `3.5` beside them. A parent who looks a film up on TMDB or IMDb sees `6.6/10` there and `3.5` here, and cannot hold one against the other. Two films a point apart look alike on the shelf.

The stars don't even draw the half they claim. `StarRating` clips one run of five `★` glyphs to a percent of the run's width, but that width counts the letter-spacing after every star and each glyph's side bearings, so a half star is cut off the middle of its shape.

The Rating filter offers `4+ stars`, `3+ stars` and `2+ stars` over the rounded value, so it can neither ask for what a parent reads on TMDB nor tell the 6.6 from the 7.4.

## Solution

**Every star strip fills to the exact Shown rating and prints it out of ten; the Rating filter and _Highest rated_ read it unrounded.**

- **One scale.** One star is two **Points**. The household **Rating** is whole points (its half-star units, the same numbers); the **TMDB score** is points to one decimal. The **TMDB rating** is the score itself, never rounded.
- **The fill.** Each star fills on its own glyph: a 5.4 is two stars and 70% of the third. Both the display stars and the **Rating picker** read one fill rule, and the glyph sits centred in its box, so a half star is a clean half.
- **The number.** Beside the stars, the **Score label**: the Shown rating out of ten to one decimal, `5.4`, a household 3½ ★ `7.0`. The picker reads `7.0 / 10`, its TMDB placeholder `7.4 / 10 TMDB`, `Not rated` when **Unrated**. The `TMDB` tag stays.
- **The picker** still sets a Rating in ten **Half-star segments**, each a whole point, and still speaks in stars to a screen reader (`Rate 3½ stars`).
- **The filter.** _All ratings_, then `8.5+` down to `5.0+` in half points, compared with the unrounded Shown rating: a 7.6 passes `7.5+` and not `8.0+`. **Unrated** titles pass none.
- **The sort.** _Highest rated_ orders by the unrounded Shown rating, the unrated last.
- **Old links.** `?rating=8` and `?rating=6` keep meaning `8.0+` and `6.0+`; `?rating=4` has no row now and reads as _All ratings_.
- **Movies and Series alike**: the Poster card, the movie page's meta line, the series page's meta line, both tabs' filter and sort.

## User Stories

1. As a parent, I want a film TMDB scores 6.6 to draw fewer stars than one it scores 7.4, so that two films a point apart don't look alike.
2. As a parent, I want the number beside the stars to be the score out of ten, so that I can compare it with what TMDB or IMDb shows.
3. As a parent, I want a TMDB score of 5.4 to fill two stars and most of the third, so that the stars show the score as it is.
4. As a parent, I want a half star to look like a clean half, so that three and a half stars never reads as three or four.
5. As a parent, I want the stars on a card and the stars on the movie page to fill the same for the same title, so that the two never disagree.
6. As a parent, I want our own 3½-star rating to print `7.0`, so that every number on the shelf is on the same scale.
7. As a parent, I want a TMDB rating still marked `TMDB` after its number, so that I can tell TMDB's from ours when both print out of ten.
8. As a parent, I want an unrated title to show empty stars and no number, as before, so that "nobody rated it" never reads as a nought.
9. As a parent, I want a title the sheet rated `0` to print `0.0`, so that a nought is still a rating.
10. As a parent, I want the movie page's picker to read `7.0 / 10` for our rating, so that I know the scale the number is on.
11. As a parent, on an unrated film with TMDB ratings on, I want the picker to fill to TMDB's exact score and read `7.4 / 10 TMDB`, so that I see TMDB's number before I rate.
12. As a parent, I want to still rate in half stars, so that rating stays a quick click.
13. As a parent, I want clicking my current rating's half star to still clear it, so that the picker works as it always has.
14. As a parent, I want the preview under the pointer to fill the stars as before, so that I see what a click will set.
15. As a parent using a screen reader, I want each half star still announced as `Rate 3½ stars`, so that I hear what a click sets.
16. As a parent, I want the Movie form's _Your rating_ to read out of ten too, so that the form and the page agree.
17. As a parent, I want the Rating filter to offer `8.5+` down to `5.0+` in half-point steps, so that I can ask for a score the way TMDB writes one.
18. As a parent, I want `7.5+` to keep a 7.6 and drop a 7.4, so that the filter agrees with the number on the card.
19. As a parent, I want `7.0+` to keep our own 3½-star films, so that our ratings filter on the same scale as TMDB's.
20. As a parent, I want _All ratings_ still first in the list, so that the way out of the filter is where my finger is.
21. As a parent, I want the pill to show the floor I chose, like `7.5+`, so that I can see the filter is on.
22. As a parent, I want unrated titles hidden by any floor, as before, so that a floor means "rated at least this".
23. As a parent, I want _Highest rated_ to put a 7.4 above a 6.6, so that the order follows the numbers on the cards.
24. As a parent, I want two titles with the same score sorted by title, so that the order is stable.
25. As a parent, I want the Series tab's filter, sort, cards and series page to work the same way, so that ratings mean one thing on both tabs.
26. As a parent, I want a saved link with `?rating=8` to still mean `8.0+`, so that my bookmarks keep working.
27. As a parent, I want a saved link with `?rating=4` to open on _All ratings_ rather than an error, so that an old bookmark still opens.
28. As a parent, with TMDB ratings off, I want only our own ratings drawn and filtered, as before, so that the switch still means what it says.
29. As the maintainer, I want our stored ratings and the sheet's `Rating` column unchanged, so that nothing is migrated and an Export still round-trips.
30. As the maintainer, I want a Sync never to write our rating, as before, so that TMDB's score can't overwrite the family's.
31. As a developer, I want `/home`, `/series` and the rows routes to take a half-point floor like `7.5`, and refuse anything off the 0–10 scale with a 400, so that the API stays general over the scale.
32. As a developer, I want a posted rating to stay a whole point, so that a stored Rating keeps its grain.
33. As a developer, I want one fill rule shared by both star strips, so that they can never fill differently.

## Implementation Decisions

### Utils (`src/utils/`)

- **`starFill(percent, nth)`** (new): how full star `nth` (1–5) is for a 0–100 percent, as 0–100 of itself; `null` fills nothing. Lifted from the picker's local `fillOf`, so both strips read it.
- **`toScoreLabel(percent)`** (new, replaces `toStarLabel`): the **Score label**, the percent as points to one decimal (`54` → `5.4`, `70` → `7.0`). `toStarLabel` and its suite are removed.
- **`shownRating`** (changed): `ShownRating.units` becomes `points`; a TMDB source carries the score unrounded. `tmdbRating` is retired.
- **`RATING_CUTOFFS`** (changed): `[8.5, 8, 7.5, 7, 6.5, 6, 5.5, 5]`. `parseMinRating` keeps its rule: only a cut-off with a row reads as a minimum.
- **`toRatingPercent`** (unchanged in shape) now meets fractional points.

### Primitive and molecule

- **`StarRating`** (changed): five stars, each a `size`-square box holding the dim glyph, centred, and an overlay clipped to `starFill(rating, n)`%, spaced by the flex gap rather than letter-spacing. The value prints `toScoreLabel`. Props unchanged.
- **`RatingPicker`** (changed): reads `starFill` instead of `fillOf`, centres its glyph, and prints `{Score label} / 10`, the placeholder `{Score label} / 10 {tag}`. Segments, their percents, their spoken names, the preview and the clear are unchanged.

### Features

- **`detailView`** (changed): `tmdbPercent` is `toRatingPercent(tmdbScore)` while **TMDB ratings** is on, else `null`.
- **`view`**, **`seriesCardView`**, **`seriesView`** (changed only through `shownRating`): `points` in place of `units`.
- **`ratingOptions`** (changed): labels `8.5+` … `5.0+` (`toFixed(1)` and `+`); _All ratings_ first and the fallback, as before.

### Server

- **`shownRatingSql`** (changed): `COALESCE(alias.rating, alias.tmdb_score)` while TMDB ratings is on, `alias.rating` off. `highestRatedSql` and both browses' `minRating` term read it unchanged. Every cut-off is a multiple of a half, exact in binary, so the comparison needs no tolerance.
- **The route's `parseMinRating`** (changed): any finite number 0–10 is a floor; off the scale, not a number, or empty is as today. `isRatingValue` is untouched, so a posted Rating stays a whole point.
- No migration, no schema change, no new route; `/home`, `/series` and the rows routes keep `?rating=`.

### Documents

- **Phase 1, before any UI:** the four prototype files and `COMPONENT-SPEC.md`'s StarRating and RatingPicker sections (five boxed stars, the Score label, `/ 10`, the `8.5+` rows).
- **Docblocks** at build: `StarRating`, `RatingPicker`, `shownRating`, `shownRatingSql`, `parseMinRating` (both), `ratingOptions`.
- **The checklist:** step 64's line rewritten to what shipped.
- **Already done:** the glossary's **Precise ratings** section (log 82).
- **Untouched:** CLAUDE.md and the README, which name no cut-off.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a pure function answers, what a component draws and emits, what a read returns from a real in-memory database, what a route answers over HTTP. No test asserts on SQL text or on a styled component's CSS.
- **`starFill.test.ts`** (new): whole, half and fractional fills (54% → 100, 100, 70, 0, 0), `null`, values past either end clamped.
- **`toScoreLabel.test.ts`** (new): `54` → `5.4`, `70` → `7.0`, `0` → `0.0`, `100` → `10.0`, a float such as `66.00000000000001` → `6.6`.
- **`shownRating.test.ts`** (changed): a TMDB score is carried unrounded as `points`; the household's wins, `0` included; off, no TMDB.
- **`parseMinRating.test.ts`** (changed): every new cut-off reads; `4` and other values with no row read as none; `8` and `6` still read.
- **`ratingOptions` suite** (changed): the rows and their labels, `8.5+` first after _All ratings_; the pill's label for a held cut-off.
- **`StarRating.test.tsx`** (changed): the Score label (`5.4`), no number when unrated, the tag after the number; five stars drawn.
- **`RatingPicker.test.tsx`** (changed): `7.0 / 10`, `Not rated`, the placeholder `7.4 / 10 TMDB`; clicks, the clear and the spoken names as before.
- **`detailView.test.ts`** (changed): `tmdbPercent` unrounded; `null` with TMDB ratings off.
- **The browse suites, both kinds** (extended): with TMDB ratings on, a 7.6 passes a `7.5` floor and a 7.4 does not; a household `7` passes `7`; _Highest rated_ puts 7.4 above 6.6 and above a household `7`; off, the household's alone.
- **The routes** (changed): `routes.test.ts`' _rejects a fractional rating_ for `/home` becomes _takes a half-point floor_ (`?rating=7.5` narrows); `?rating=11` still a 400 on every rating route; posting a fractional Rating still refused.
- **Prior art:** `toStarLabel.test.ts` for the label suite; `shownRating.test.ts`; the `tmdbRatings` browse tests (`highest-rated` with the preference on and off); `routes.test.ts`' `GET /api/home?rating=` block.
- **The walk** (not a test): the dev library synced, with TMDB ratings on; a 6.6 and a 7.4 draw and print apart; a half star is a clean half at both sizes; the filter at `7.5+` keeps what reads 7.5 and above; the Series tab the same.

## Out of Scope

- A finer household grain than half stars.
- The sheet's `Rating` column scale, the Export, Sync.
- Two numbers per card (out of ten and out of five).
- SVG stars.
- A `vote_count` threshold.
- Step 65's Playwright specs (**End-to-end tests**).

## Further Notes

- **Build order** (log 82's plan):
  1. **Prototype.** The four files and the spec's two sections.
  2. **The fill.** `starFill`, `StarRating`'s boxed stars, the picker on `starFill` with a centred glyph.
  3. **Precise and printed.** `shownRating`'s `points`, `tmdbRating` retired, `detailView`, `toScoreLabel` on both strips.
  4. **Filter and sort.** The cut-offs and labels, the route's parse, `shownRatingSql`, both browses.
  5. **Walk it live.**
- **The family learns one change**: their own 3½ ★ now reads `7.0` where it read `3.5`. The stars themselves look as they did.
- **Ties** between a household `7` and a TMDB `7.0` sort by title, as any tie does.
