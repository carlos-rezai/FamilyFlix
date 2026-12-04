> **Initiative:** `lead-genre-only`
> **Issue:** #763 (the PRD, step 63)
> **Design log:** `docs/design-logs/81-lead-genre-only.md`
> **Handoff:** none; phase 1 amends `page.SettingsPage.dc.html` and `COMPONENT-SPEC.md`'s SettingsPage row first.
> **Build order:** step 63, **Lead genre only**. No migration, no new dependency, one new route.

## Problem Statement

A title is in every genre it carries. A film filed Comedy, Action, Horror sits in the Comedy, Action and Horror **Genre rows** on the **Browse home**, on all three **Genre pages**, and in all three counts of the Genre pill and of each _View all_. Scrolling the home, the household meets the same film three times; opening Horror, they find a comedy.

After **Genre pick** (issue 758) and **Genre with** (issue 760), the household asked for a title to sit under its first genre alone. The maintainer has doubts about the idea, and a library filed by hand in press order would reshuffle if it became the rule for everyone, so it has to be a choice, with today's behaviour kept for a household that prefers it.

The order that would decide "first" is already held and already read: log 80's **Genre chain** keeps the titles whose **Genre order** begins with the page's Genre. Nothing applies that rule to membership itself.

## Solution

**A household switch in Settings, Display, _First genre only_, off by default. On, a title belongs to its Lead genre alone, everywhere membership is decided, Movies and Series alike. Off, nothing changes.**

- **The rule.** Under the switch a title is "in" a genre only when that genre is first in its **Genre order**: log 80's chain rule applied before any pick. The Comedy, Action, Horror film is in the Comedy row and on Comedy's page, and under `Comedy with: Action` and `Comedy with: Action · and: Horror`; never under Action or Horror.
- **What follows it.** The home's **Genre rows** (each title in one row per tab), the Genre pill's counts, _View all_'s count, the Genre page's grid and its **Genre count label** (the **Genre total**). Under the switch the Genre total equals the first **Then pill**'s _Any_ count.
- **What stays.** The **Other row** and its page; _All Genres_' total (titles on the shelf); the **Next genres** and the Then pills (already a chain from the page's Genre); the search's genre arm, so a search for "Horror" still finds the film, in its Comedy row.
- **A genre no title leads** has no row and no pill option, as an empty genre has none today. A held `/genre/Horror` opens on a total of `0` and the empty state an emptied genre already draws; never a 404 or a redirect.
- **The row.** In Display, after _Show video quality_ and before _Start on_: title _First genre only_, line _Show each title only under its first genre, so it sits in one row and on one genre page. Off, a title shows under every genre it's filed in._ Blank until the settings read lands; no snackbar.
- **One switch** for Movies and Series.
- **Read by the server per query**, as **TMDB ratings** is: a flip is seen by the next request, and no browse route, wire type or browse feature learns of it.

## User Stories

1. As a parent, I want a _First genre only_ switch in Settings, Display, so that I can choose to see each title once on the home.
2. As a parent, I want the switch off until someone turns it on, so that the library looks as it always has unless we choose otherwise.
3. As a parent, I want the row's line to say what on and off do, so that I know what I'm changing before I press.
4. As a parent, I want the switch beside the other display toggles, after _Show video quality_ and before _Start on_, so that I find it where similar choices live.
5. As a parent, I want the row drawn only once my settings have loaded, so that it never flashes the wrong state.
6. As a parent, I want no snackbar when I flip it, so that Settings stays as quiet as with its sibling toggles.
7. As a parent, with the switch on, I want a film filed Comedy, Action, Horror to appear only in the Comedy row, so that I don't scroll past the same film three times.
8. As a parent, with the switch on, I want that film on Comedy's Genre page and not on Action's or Horror's, so that a genre page holds what leads with that genre.
9. As a parent, with the switch on, I want the Genre pill's count for each genre to count only the titles it leads, so that the number matches what opens.
10. As a parent, with the switch on, I want _View all_'s count to match the Genre page's grid, so that nothing goes missing between the row and the page.
11. As a parent, with the switch on, I want the Genre page's count line to show the titles the genre leads, so that `{shown} of {all}` adds up.
12. As a parent, with the switch on, I want the Genre total to equal the first Then pill's _Any_ count, so that the page and its pill agree.
13. As a parent, with the switch on, I want `Comedy with: Action` and `Comedy with: Action · and: Horror` to keep working as they do, so that narrowing a page is unchanged.
14. As a parent, with the switch on, I want a genre that no title leads to have no row and no pill option, so that I'm never offered an empty genre.
15. As a parent, with the switch on, I want a bookmarked Genre page for a genre no title leads to open on its usual empty state, so that a bookmark reads "nothing here" rather than an error.
16. As a parent, with the switch on, I want a title with no genre to stay in the Other row, so that nothing disappears from the home.
17. As a parent, with the switch on, I want _All Genres_' total to stay the number of titles on the shelf, so that the library's size doesn't seem to change.
18. As a parent, with the switch on, I want a search for "Horror" to still find the Comedy, Action, Horror film, so that a half-remembered genre still finds what I'm after.
19. As a parent, with the switch on, I want that search result to show in the film's Comedy row, so that the home stays consistent with the switch.
20. As a parent, I want the switch to apply to the Series tab as well, so that a genre means one thing on both tabs.
21. As a parent, with the switch on, I want each series in one Genre row on the Series tab, so that the Series home reads like the Movies home.
22. As a parent, with the switch on, I want the Series Genre page, its count line and the Series Genre pill's counts to follow the switch, so that the Series tab's counts match what opens.
23. As a parent, I want leaving Settings after a flip to show the home under the new rule, so that I see the change without restarting.
24. As a parent, I want turning the switch off to bring back every genre a title carries, exactly as before, so that the choice is fully reversible.
25. As the maintainer, I want the switch stored with the other settings, so that it survives a restart.
26. As the maintainer, I want the switch never written into a title, so that a Library sheet and an Export still carry every genre in held order, on or off.
27. As the maintainer, I want the Library sheet's Genres cell to remain the way I reorder a title's genres, so that I can fix a title that lands under an unexpected genre.
28. As the maintainer, I want a Sync to keep TMDB's genre order, so that a synced title's Lead genre is TMDB's first.
29. As a developer, I want `POST /api/settings/lead-genre-only` to echo a boolean and refuse anything else, so that it behaves as `tmdb-ratings` does.
30. As a developer, I want the browses to ask the setting per query through a thunk, so that no route, query parameter or client browse unit has to carry it.
31. As a developer, I want the membership clause and the genre counts spelled once beside the chain SQL, so that the two kinds and the two shapes never drift apart.
32. As a developer, I want the series browse to use the same helpers as the movie browse, so that the rule is written once.

## Implementation Decisions

### Types (`src/types/`)

- **`Settings`** (changed) gains `leadGenreOnly: boolean`, the **Lead genre only** preference.
- **`DEFAULT_LEAD_GENRE_ONLY`** (new) is `false`.
- No browse wire type changes: a Genre payload, a home payload and `GenreListPayload` are the same shapes either way.

### Server: settings (`library/settings/`)

- **`createSettings`** (changed): a `lead-genre-only` flag beside `tmdb-ratings`, read into `settings().leadGenreOnly` with its default, written by a new `setLeadGenreOnly(on)`.
- **`createSqliteStorage`** (changed) exposes `setLeadGenreOnly` and builds the thunk `() => settingsRepository.settings().leadGenreOnly`, handed to both browses beside `tmdbRatings`.

### Server: the genre SQL (beside `genreChainSql`)

- **`genreMemberSql(kind, name, leadGenreOnly)`** (new): off, today's any-place subquery; on, `genreChainSql(kind, [name])`. Answers a clause and its params. The two browses' inline any-place subqueries move into it, so the clause is spelled once.
- **`genreCountsSql(kind, leadGenreOnly)`** (new): each populated genre and its titles, busiest first then A to Z. Off, today's join; on, the rank-0 rows of `rankedGenresSql(kind)` grouped. A genre no title leads never appears, as a genre with no titles never appears today.
- **Rejected:** branching in the Genre and home aggregates, which would have to agree with `listGenres` by hand.

### Server: the browses (`library/browse/`, `library/series/browse/`)

- **`createBrowse`** and **`createSeriesBrowse`** (changed) take `leadGenreOnly: () => boolean` beside `tmdbRatings`, asked per query.
- **The genre clause**: a query's `genre` (movies) and `SeriesNarrowing.genre` (series) go through `genreMemberSql` with the thunk's answer.
- **The genre counts**: `listGenres` and the series counts read `genreCountsSql` by the thunk's answer. Both are prepared statements today, so each kind prepares both shapes once and picks one per call.
- **The aggregates are untouched in shape**: `createHome`, `getGenre` and their series twins already take their rows and totals from `listGenres` and narrow by `genre: name`, so they follow the switch through the browse alone. With a pick set, `genreChain` already starts at the page's Genre.
- **Unchanged**: the search's genre arm (any place), `listNextGenres`, the genre-less clause, `countMovies`.

### Server: routes

- **`POST /api/settings/lead-genre-only`** (new): takes `{ value: boolean }`, stores it, echoes it; anything else is a 400. The `tmdb-ratings` route's twin.
- The settings read (changed) carries `leadGenreOnly`.
- No browse route changes.

### Frontend

- **`saveLeadGenreOnly`** (new) in `App/`: `postValue` with a boolean echo, as `saveTmdbRatings`.
- **`DisplayPreferenceProvider`** (changed): lands, holds and saves `leadGenreOnly` as it does `tmdbRatings`, `null` until the read lands.
- **`DisplaySection`** (changed): the _First genre only_ `Toggle` row after _Show video quality_, before _Start on_; drawn only once landed; a press saves the flipped value; no snackbar.
- **No browse feature, hook or wire call reads it.** Leaving Settings remounts the home or the Genre page, which reads again, as after a **TMDB ratings** flip.

### Documents

- **Phase 1, before any UI:** `page.SettingsPage.dc.html` gains the row; `COMPONENT-SPEC.md`'s SettingsPage row names it in Display's order.
- **Docblocks** at build: `listGenres`, `createHome`, `createGenre`, the series twins, `DisplaySection`.
- **The checklist:** step 63's entry rewritten to what shipped.
- **Already done:** the glossary's **Lead genre only** section (log 81).
- **Untouched:** CLAUDE.md and the README.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface. Server suites drive a real in-memory database seeded with titles in known genre orders and assert on what the read returns; the route suite drives the composed router over HTTP; component suites render with a mocked wire and assert on what the user sees and what was saved. No test asserts on SQL text.
- **`genreChainSql.test.ts`** (extended): `genreMemberSql` both ways (off keeps a title with the genre at any place, on only at rank 0, a gap in `position` still ranks by order); `genreCountsSql` both ways (off counts a title under each genre, on under its first only; a genre no title leads is absent).
- **The browse suites, both kinds** (extended): with the switch on, a Comedy, Action, Horror title is listed under Comedy alone and `listGenres` counts it once; off, as today. A flip between two reads is seen by the second (the thunk is asked per query).
- **`home.test.ts` and the series rows** (extended): on, one Genre row per title; a genre no title leads has no row; the Other row unchanged.
- **`genre.test.ts` and the series Genre aggregate** (extended): on, the Genre total equals the grid; a genre no title leads answers a total of `0` and no titles.
- **`settings.test.ts`** (extended): the flag defaults to `false`, is written and read back.
- **The routes** (extended): `POST /api/settings/lead-genre-only` echoes `true` and `false` and refuses a non-boolean with a 400; the settings read carries the flag.
- **`DisplaySection.test.tsx`** (extended): the row is absent until the read lands, shows the held value, and a press saves the flipped value.
- **`DisplayPreferenceProvider`** (extended, if its suite covers `tmdbRatings`): it lands and saves `leadGenreOnly` the same way.
- **Prior art:** the `tmdbRatings` thunk's browse tests (a flip seen by the next read); `genreChainSql.test.ts` for the shared SQL; the `tmdb-ratings` route tests; `DisplaySection.test.tsx`'s _Fill in ratings from TMDB_ row.
- **The walk** (not a test): the dev library plus a title filed Comedy, Action, Horror; switch on, it sits in Comedy only on both tabs and the counts match what opens; switch off, as before.

## Out of Scope

- A genre reorder control in the Movie form; it needs a prototype of its own. A title added by hand keeps its chips' press order.
- A switch per tab.
- "In its first two genres" or any other membership rule.
- Any change to the search's genre arm, the Then pills, the Other row, the Library sheet, Export or Sync.
- Step 64's Playwright specs (**End-to-end tests**).

## Further Notes

- **Build order** (log 81's plan):
  1. **Movies, end to end.** The prototype's row amended first; the setting stored, its route, `saveLeadGenreOnly`, the provider and the Display row; `genreMemberSql` and `genreCountsSql` read by the movie browse, so the Movies rows, the pill's counts, _View all_ and the Genre page follow the switch.
  2. **Series alike.** The series browse reads the same thunk and helpers; the Series tab's rows, pill and Genre page follow.
  3. **Walk it live.**
- **The known weakness**: under the switch, membership trusts the held **Genre order**. TMDB's order and a sheet's column order are good; a title added by hand takes the order its chips were pressed in. The Library sheet's Genres cell is the hand fix.
- **The maintainer's doubt is recorded** (log 81 Q2): the switch is off by default and the behaviour off is exactly today's.
