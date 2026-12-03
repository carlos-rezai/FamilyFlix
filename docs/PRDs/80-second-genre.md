> **Initiative:** `second-genre`
> **Issue:** #750 (the PRD, step 62)
> **Design log:** `docs/design-logs/80-second-genre.md`
> **Handoff:** `docs/handoff/handoff-second-genre/README.md`, until phase 1 amends `page.GenrePage.dc.html`, the model in `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` to it.
> **Build order:** step 62, **Second genre**. No migration, no new dependency, two new routes.

## Problem Statement

The **Genre page** (`/genre/:name`, and its series under `?tab=series`) lists every title whose genres hold its **Genre**, at any place in the list. A horror film with some comedy and a comedy with some horror both land on Horror's page and on Comedy's, and nothing tells them apart.

So when the family wants "a horror film, but a funny one", the Horror page gives them every horror title and every comedy that brushes horror, mixed together. They have no way to say "Horror, and then Comedy".

The order that would tell them apart is already held. `movie_genres` and `series_genres` keep each genre's `position`, and every writer (a Sync, the **Library sheet** import, the **Movie form**) writes a title's whole list in the order it was given. Nothing reads that order to narrow by it.

## Solution

**On a Genre page, a _Then_ pill keeps the titles whose genres begin with the page's Genre and the pick; a second _Then_ pill picks a third the same way.** Movies and series alike.

- **The chain.** A title is kept when its **Genre order** begins with the page's Genre, then the **Second genre**, then the **Third genre**, as far as they are picked. Horror, Comedy, Drama is kept for Horror then Comedy; Comedy, Horror and Drama, Horror, Comedy are not. "First" and "second" are read by rank, never by the literal `position`.
- **The pills.** Up to two `mol.FilterDropdown`s captioned _Then_, between the **Search bar** and the Sort pill, each with a 220px menu as Sort's. A pill's value is its pick, or _Any_.
- **What a pill offers.** _Any_ first, counting the titles in the chain so far, then the **Next genres**: each genre found at the next rank among those titles, with its count, busiest first, A to Z on a tie. A genre no title has next is not offered, so a pick never opens an empty grid. The counts ignore the search; they follow the tab and the chain only.
- **When a pill is drawn.** Once its read lands and only with something to offer: the first when some title in the Genre has a second genre, the second when a second is picked and some title in that chain has a third. A failed read draws none unless its pick is in the URL; then it is drawn with _Any_ alone, so the way out is there to press. The _Other movies_ and _Other series_ pages draw no pill.
- **In the URL.** `?second=&third=` sits beside `?q=&sort=`, each omitted when unset, so Back and a bookmark keep the chain. Choosing _Any_ or a new second also takes the third off. A third without a second is dropped; a stale pick is applied as written and its pill shows it.
- **What the screen says.** The heading stays the page's Genre. The count line keeps `{shown} of {all} titles`, `all` unchanged by a pick. A pick that leaves nothing reads _No matches_ over `Nothing in Horror, then Comedy matches “{search}”.` with a search, or `No movies are filed as Horror, then Comedy.` without (`series` on the Series tab).
- **Elsewhere, nothing changes.** The Browse home's Genre filter still matches a genre at any place, and its **Genre rows** are unchanged. The search's genre arm still matches any place. The Movie form's chips are unchanged; the Library sheet's Genres cell stays the hand reorder.

## User Stories

1. As a parent, I want a _Then_ pill on the Horror page, so that I can ask for horror with some comedy.
2. As a parent, I want Horror then Comedy to keep a film filed Horror, Comedy, Drama, so that a horror comedy with some drama is found.
3. As a parent, I want Horror then Comedy to leave out a film filed Comedy, Horror, so that a comedy with some horror doesn't show up as horror.
4. As a parent, I want Horror then Comedy to leave out a film filed Drama, Horror, Comedy, so that a drama is never offered as horror.
5. As a parent, I want the pill to offer only the genres that come next in some title, so that no pick opens an empty grid.
6. As a parent, I want each offered genre to show how many titles it narrows to, so that I know what I'll get before I press.
7. As a parent, I want the busiest genres first, A to Z on a tie, so that the pill reads like the Genre dropdown I already know.
8. As a parent, I want _Any_ at the top with the count of titles so far, so that I can see what I'd go back to.
9. As a parent, I want choosing _Any_ to show the whole Genre page again, so that undoing a pick is one press.
10. As a parent, I want the pill's counts to stay put while I type in the search, so that the list doesn't move under my finger.
11. As a parent, I want the search and a pick to narrow together, so that "Horror then Comedy, with 'house'" finds what I mean.
12. As a parent, I want the Sort pill to keep working with a pick, so that I can still see the newest first.
13. As a parent, I want a second _Then_ pill once I've picked a second genre, so that I can narrow to Horror, Comedy, then Drama.
14. As a parent, I want the second _Then_ pill to appear only when some title has a third genre in that chain, so that I'm never shown a pill with nothing in it.
15. As a parent, I want changing the second genre to clear the third, so that I never narrow by a chain I didn't choose.
16. As a parent, I want choosing _Any_ on the first pill to clear the second pill too, so that one press takes me back to the whole Genre.
17. As a parent, I want no _Then_ pill on a Genre page where no title has a second genre, so that the header isn't cluttered with a control that does nothing.
18. As a parent, I want no _Then_ pill on the _Other movies_ page, so that a page of titles with no genre doesn't pretend to have a chain.
19. As a parent, I want Back from a title to land on the narrowed grid, so that I don't lose my picks after watching a trailer.
20. As a parent, I want a reload to keep my picks, so that the page is as I left it.
21. As the maintainer, I want the picks in the URL as `?second=&third=`, so that a bookmark opens the same narrowed page.
22. As the maintainer, I want a bookmark naming a genre the library no longer holds to open with its pill showing that genre, so that the page explains itself.
23. As a parent, I want a stale pick to read _No matches_ with `No movies are filed as Horror, then Comedy.`, so that I know why the grid is empty.
24. As a parent, I want a pick and a search that leave nothing to read `Nothing in Horror, then Comedy matches “house”.`, so that I know which part to change.
25. As a parent, I want the existing _Nothing here_ and search-miss states unchanged when I've picked nothing, so that the page reads as it always did.
26. As a parent, I want the count line to keep saying `{shown} of {all} titles` with the Genre's whole total, so that I can see how much a pick narrowed.
27. As a parent, I want the heading to stay the Genre's name, so that a narrow window truncates nothing important.
28. As a parent, I want the header to fit at the 1024px minimum with both pills, so that nothing wraps or overlaps.
29. As a parent, I want the same _Then_ pills on the Series tab of a Genre page, so that I can find a horror series with some comedy too.
30. As a parent, I want the Series tab's pills to offer the series' Next genres with series counts, so that a movie's genres never appear there.
31. As a parent, I want switching tabs to read that tab's Next genres, so that each tab's pill is honest.
32. As a parent, I want the series empty state to say `No series are filed as Horror, then Comedy.`, so that the wording fits the tab.
33. As a parent, I want a pill whose read failed to stay hidden unless a pick is in the URL, so that a broken read never shows an empty control.
34. As a parent, I want a pill whose read failed while a pick is in the URL to show _Any_ alone, so that I can still take the pick off.
35. As a parent, I want no pill drawn until its read lands, so that it never flashes in with wrong options.
36. As a parent, I want no snackbar when I pick, so that the page stays as quiet as with a search.
37. As a parent, I want _View all_ on the Browse home to keep carrying only the sort, so that a Genre page always opens unnarrowed.
38. As a parent, I want the Browse home's Genre filter and rows to stay as they are, so that the home I know doesn't change.
39. As the maintainer, I want the Library sheet's Genres cell order to decide a title's Lead and Second genre, so that I can reorder a title's genres by hand.
40. As the maintainer, I want a Sync to keep TMDB's genre order, so that a synced title's chain reflects TMDB's weighting.
41. As the maintainer, I want a title whose genre positions have a gap to be kept by rank, so that a future writer leaving a gap never hides a title.
42. As the maintainer, I want a third without a second in the URL or on the route to be dropped, so that the chain is always well formed.
43. As the maintainer, I want an empty `?second=` to mean no pick, so that a hand-edited URL behaves.
44. As the maintainer, I want only an unknown sort to be a 400, so that a stale pick answers an empty 200 as a stale genre already does.
45. As a developer, I want the chain as its own `genreChain` field on the browse queries, so that `genre`'s "any place" meaning never drifts.
46. As a developer, I want the pills to read their options from their own route, so that `features/search` never imports `features/library`'s provider.
47. As a developer, I want the Next genres answered as the existing `GenreListPayload`, so that the pill's options are built the way the Genre dropdown's are.

## Implementation Decisions

### Types (`src/types/`)

- **`GenreQuery`** (changed) gains `second?: string`, the **Second genre** picked, and `third?: string`, the **Third genre**, never without `second`.
- **`MovieQuery`** and the series query (changed) gain `genreChain?: readonly string[]`: keep only titles whose genres begin with these names, in this order.
- **The `next` routes answer `GenreListPayload`** unchanged: `total` is the titles in the chain so far (_Any_'s count), `genres` the **Next genres** with their counts.

### Server: browse (`library/browse/`, `library/series/browse/`)

- **The chain clause** (new), both kinds: one subquery per step _k_, ANDed, keeping a title whose genre at rank _k_ is the chain's _k_-th name. Rank is the count of the title's genres at a lower `position`, so a gap never hides a title. The row set stays one row per title.
- **`genreChain` sits beside `genre`**, never in place of it: `genre` keeps its "any place" meaning for `/home`, the search's genre arm is untouched, and the chain is a separate clause ANDed beside the search.
- **`listNextGenres(chain)`** (new), both kinds: the genres at rank `chain.length` among titles beginning with `chain`, counted, busiest first, A to Z on a tie, with that chain's total. One new SQL read per kind, exposed through `LibraryStorage`.
- **The genre aggregates** (changed): `getGenre` and `getSeriesGenre` pass `genre: name` when nothing is picked, exactly as today, and `genreChain: [name, second, third]` (as far as they go) when a pick is set. The **Genre total** is still the whole Genre's.
- **Rejected:** overloading `genre` with an array; position-literal matching; reading the options out of the **Genre payload**.

### Server: routes

- **`genreQueryOr400`** (changed) reads `second` and `third` as plain strings. An empty one is no pick; a third without a second is dropped. Only an unknown sort is a 400.
- **`GET /api/genre/:name`** and **`GET /api/series/genre/:name`** (changed) take `?second=&third=`.
- **`GET /api/genre/:name/next`** and **`GET /api/series/genre/:name/next`** (new) take an optional `?second=` naming the second when the third's options are asked, and answer `GenreListPayload`. A stale genre answers an empty payload, never a 404.

### Frontend: the query

- **`parseGenreQuery`** (changed) reads `second` and `third`, dropping a lone third. **`toGenreQueryParams`** (changed) writes them, each omitted when unset; the round trip holds.
- **`useGenreQuery`** (changed) gains `setSecond` and `setThird`, each a `replace` like the others. `setSecond` (to a genre or to _Any_) also takes `third` off.
- **_View all_** is unchanged: it carries the sort alone.

### Frontend: the pills (`features/search/`)

- **`fetchNextGenres`** (new) in the feature's `api`: the movie and series `next` calls.
- **`useNextGenres`** (new): reads once per tab and chain, unfiltered by the search; a failure is an empty list, and the hook says whether the read has landed.
- **`nextGenreOptions`** (new, pure): _Any_ with the chain's total, then the Next genres with counts, in `genreOptions`' order.
- **`GenreControls`** (changed): draws the two _Then_ pills between the Search bar and the Sort pill by the drawing rule (drawn once landed with something to offer, or with _Any_ alone when the read failed and the pick is in the URL; none in the `other` mode).

### Frontend: the grid (`features/library/genre/`)

- **`genreChainLabel`** (new, pure): `Horror, then Comedy`, and `Horror, then Comedy, then Drama`.
- **`GenreGrid`** (changed): the two _No matches_ empty states for a chain, with and without a search, `movies` or `series` by tab. The existing two states are unchanged when nothing is picked.
- **`GenreTitles`** forwards `second` and `third` to the existing Genre read; no new provider.

### Documents

- **Phase 1, before any UI:** `page.GenrePage.dc.html`, the model in `FamilyFlix.dc.html` and `COMPONENT-SPEC.md`'s GenrePage row amended to the handoff README; after that the prototype rules.
- **Docblocks** at build: `GenreQuery`, `MovieQuery.genreChain`, `parseGenreQuery`, `toGenreQueryParams`, `useGenreQuery`, `GenreControls`, `listNextGenres`.
- **The checklist:** step 62's entry rewritten to what shipped.
- **Already done:** the glossary's **Second genre** section (log 80).
- **Untouched:** CLAUDE.md and the README; no rule or top-level folder changes.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface. Server suites drive a real in-memory database seeded with titles in known genre orders and assert on what the read returns; route suites drive the composed router over HTTP. Component suites render with a mocked wire and assert on what the user sees and what lands in the URL. No test asserts on SQL text or a private helper.
- **The browse suites, both kinds** (extended):
  - Horror then Comedy keeps Horror, Comedy, Drama and leaves out Comedy, Horror and Drama, Horror, Comedy.
  - A third narrows further.
  - A gap in `position` keeps a title (rank, not position).
  - `genreChain` ANDs with the search and sorts as asked.
  - `listNextGenres`: counts at the next rank, busiest first then A to Z, the chain's total; a chain no title begins with answers an empty list and `0`.
- **The genre aggregates** (extended): a pick narrows the titles and leaves the Genre total whole; no pick is today's read.
- **The routes** (extended): `?second=&third=` narrow; an empty one is no pick; a lone third is dropped; an unknown sort is still a 400; both `next` routes answer `GenreListPayload`, with `?second=` for the third's options.
- **`parseGenreQuery` and `toGenreQueryParams`** (extended): the picks read and written, omitted when unset, a lone third dropped, the round trip.
- **`useGenreQuery`** (extended): `setSecond` clears the third, `setThird` sets it, both replace.
- **`nextGenreOptions`** (new) and **`genreChainLabel`** (new): pure, table-driven.
- **`useNextGenres`** (new): one read per tab and chain, not per search; a failure is an empty list.
- **`GenreControls`** (extended): the pills drawn, hidden before the read lands, hidden with nothing to offer, _Any_ alone after a failure with a pick in the URL, none in the `other` mode; picking writes the URL, a new second clears the third.
- **`GenreGrid`** (extended): the two chain empty states, by tab.
- **`GenrePage.series.test.tsx`** (extended): the pills under the Series tab read the series `next` route.
- **Prior art:** the browse and `seriesGenre` suites for seeded SQL reads; the routes suites for the composed router; `parseGenreQuery.test.ts` for the round trip; `GenreControls.test.tsx` and `useGenreList` for a self-fetching dropdown; `GenreGrid.test.tsx` for the empty states.
- **The walk** (not a test): the dev library plus a few titles filed Horror, Comedy and Comedy, Horror; pick, Back, reload, switch tabs.

## Out of Scope

- A drawn genre order or a reorder control in the Movie form; it needs a prototype of its own. The form keeps a press adding a genre last.
- A fourth step.
- A _Then_ pill on the Browse home, or any change to its Genre filter, Genre rows or counts.
- Any change to the search's genre arm.
- Carrying picks between screens; _View all_ carries the sort alone.
- Step 63's Playwright specs (**End-to-end tests**).

## Further Notes

- **Build order** (log 80's plan):
  1. **Horror then Comedy, end to end.** The prototype amended first; `genreChain` and its clause for movies, `second` through the route, parser, serializer and `setSecond`; a _Then_ pill fed by `GET /api/genre/:name/next`.
  2. **Series alike.** The series clause, `listNextGenres` and routes; the pill under `?tab=series`.
  3. **The third.** `third` through the same path; its pill by the drawing rule; a new second clears it.
  4. **What the screen says.** `genreChainLabel` and the empty states; no pill in the `other` mode; a failed read with a pick in the URL.
  5. **Walk it live.**
- **One correction to log 80's units table:** the series genre aggregate is `getSeriesGenre` in `library/series/browse/`, not a sibling `genre/` folder.
- **The meaning rests on the held order**: a title filed in an odd order is found under its Lead genre only. The Library sheet's Genres cell is the hand fix.
