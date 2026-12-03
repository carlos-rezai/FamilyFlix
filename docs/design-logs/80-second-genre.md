# 80: Second genre

> **Initiative:** `second-genre`
> **PRD:** none yet; step 62 of the build order
> **Handoff:** `docs/handoff/handoff-second-genre/README.md`, until phase 1
> amends `page.GenrePage.dc.html`, the model in `FamilyFlix.dc.html` and
> `COMPONENT-SPEC.md` to it

This log is the `grill-me` session for **Second genre**, held against the
code as it stood on 2026-12-03 (`810c354f`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the codebase stay consistent with its
naming, code conventions, patterns and architecture, and asking that a third
genre be considered too. Planned as step 62 in `810c354f`, ahead of
**End-to-end tests** (step 63).

## Background

The **Genre page** (`/genre/:name`, log 06; series under `?tab=series`, log 63) lists every title whose genres hold its **Genre**, at any place in the
list. A horror film with some comedy and a comedy with some horror both land
on Horror's page and on Comedy's, and nothing tells them apart.

The order is already held. `movie_genres` and `series_genres` keep each
genre's `position`, and every writer writes a title's whole list, `0` to
`n - 1`, in the order it was given:

| Writer                             | Order it keeps                                  |
| ---------------------------------- | ----------------------------------------------- |
| A Sync (`tmdbGenres`, `enrich.ts`) | TMDB's, pool names only, compounds split        |
| The **Library sheet** import       | the Genres cell's, left to right                |
| The **Movie form** (`toggleGenre`) | the order the chips were pressed (a press adds) |
| The sheet writer (`exportRows`)    | writes the held order back into the Genres cell |
| `read.ts`, both kinds              | reads them back ordered by `position`           |

Nothing reads the order to narrow by it. The Genre header holds a
**Search bar** and the Sort pill (`GenreControls`); the **Genre query** is
`?q=&sort=`, parsed by `parseGenreQuery` and served by
`GET /api/genre/:name` and `GET /api/series/genre/:name`.

## Problem

On a Genre page, let the family say "Horror, and then Comedy": keep the
titles whose genres begin Horror, Comedy, and leave out the comedy with some
horror. Movies and series alike, with a third step if it earns its place.

## Questions and Answers

### What "second" means

1. **Must the page's Genre be first, or only come before the pick?** ✅
   **First, and the pick second.** A title is kept when its genre list
   begins with the page's Genre and then the pick, in that order: Horror,
   Comedy, Drama is kept for Horror then Comedy; Drama, Horror, Comedy is
   not, because a film filed Drama first is a drama. ❌ "Comes before": it
   keeps the drama, and "Horror then Comedy" would stop meaning what it says.
   ❌ "Adjacent anywhere": the same drama again.

2. **Is "first" and "second" the literal `position` or the rank?** ✅ **The
   rank**: a genre is a title's _k_-th when exactly _k_ of its genres sit at
   a lower `position`. Every writer writes `0` to `n - 1` today, so the two
   agree, but a rank can never hide a title behind a gap a future writer
   leaves. ❌ `position = k`: correct only while every writer stays
   contiguous, and nothing guards that.

3. **Is TMDB's order trustworthy enough to mean "how much"?** ✅ **Taken as
   held.** TMDB lists a film's genres roughly by weight, which is the order
   a Sync stores; where the family disagrees, the **Library sheet**'s Genres
   cell is the hand reorder, read left to right on import and written back
   in held order. ❌ A reorder control in the Movie form: the chips are drawn
   in pool order and show no order at all, so it needs a prototype of its
   own; out of scope (Trade-offs). The form keeps today's rule, a press
   adding a genre last.

### A third

4. **A third pick?** ✅ **Yes, by the same rule**: a title is kept when its
   genres begin with the page's Genre, the second and the third. Its pill is
   drawn only once a second is picked, and only when some title in that
   chain has a third genre. A family library of a few hundred titles leaves
   a handful at the third step, so the pill is often not drawn at all, which
   costs nothing; when it is, it lists what is there. ❌ A fourth: TMDB
   rarely gives four pool genres, and the pills would crowd the header.
   ❌ Leaving the third for later: one more parameter through the same code
   paths, no new mechanism.

### The control

5. **What does the control look like?** ✅ **A `mol.FilterDropdown` per
   step**, captioned _Then_, between the search box and the Sort pill,
   `menuWidth={220}` as Sort: `Search in Horror` · `Then: Any` · `Sort`.
   Its value is the picked genre, or _Any_. ❌ A second Genre pill named
   _Genre_: the page's Genre is the screen, not a choice, and a second pill
   with the home's caption reads as a filter that replaces it. ❌ Chips under
   the header: a new molecule the prototype never drew.

6. **What does a pick offer?** ✅ **Only the genres that come next, with
   counts**: _Any_ first, counting the titles in the chain so far, then each
   genre found at the next place among those titles, busiest first, A to Z
   on a tie, the order `genreOptions` draws. A genre no title has next is not
   offered, so a pick never opens an empty grid. ❌ The whole **Genre pool**:
   most rows would open nothing. ❌ Every populated genre: the same, less
   often.

7. **Do the counts follow the search?** ❌ **No.** Like the Genre dropdown
   (`useGenreList`), the options are read unfiltered and once per chain: a
   list that reshuffled while the search settled would move under a finger
   already reaching for it. They follow the tab and the chain only.

8. **Where do the options come from?** ✅ **Their own read**,
   `GET /api/genre/:name/next` (and `GET /api/series/genre/:name/next`),
   `?second=` naming the second when the third's options are asked, answering
   a `GenreListPayload` (`total`: the titles in the chain so far; `genres`:
   the **Next genres** with their counts). The pills live in
   `features/search/` beside the Genre dropdown and fetch for themselves, as
   `useGenreList` does. ❌ Options inside the **Genre payload**: the controls
   would read `features/library`'s provider, and no feature imports
   another's. ❌ Counting on the client from the loaded grid: the grid is
   narrowed by the search, and the counts must not be (Q7).

9. **When is a pill drawn?** ✅ **Once its read lands, and only with
   something to offer.** The second's pill is drawn when some title in the
   genre has a second genre; the third's when a second is picked and some
   title in that chain has a third. Before the read lands, or after it
   fails, a pill is not drawn, unless its parameter is already in the URL:
   then it is drawn with _Any_ alone, the way out still there to press.
   The `other` mode (`/genre-less`) draws none. ❌ A pill with only _Any_:
   a control whose mechanism doesn't exist isn't drawn. ❌ A filter applied
   with no pill showing it (log 06 Q9).

### The query

10. **Does it live in the URL?** ✅ **Yes, beside `?q=&sort=`**:
    `/genre/Horror?second=Comedy&third=Drama`, each omitted when unset.
    `GenreQuery` gains `second?: string` and `third?: string`;
    `parseGenreQuery` reads them, `toGenreQueryParams` writes them, and the
    round-trip test covers them. Back out of a title lands on the narrowed
    grid, as with the search. ❌ Component state: lost on Back. ❌ One
    `?then=Comedy,Drama`: a list inside one parameter is a second grammar,
    and every other parameter here is one scalar.

11. **A third without a second, or a stale pick?** ✅ **The parser drops a
    third without a second**; a pick the library does not hold is applied as
    written, so its pill shows it and the empty state says why (Q14). An old
    bookmark still opens. ❌ A 400: the route answers stale genres with an
    empty 200 already (log 06 Q18).

12. **What do the setters do?** ✅ `useGenreQuery` gains `setSecond` and
    `setThird`, each a `replace` like the others; choosing _Any_ or another
    second also takes `third` off the URL, since a third belongs to the
    second it followed. ❌ Keeping the third under a new second: it would
    narrow by a chain nobody chose.

13. **Do the picks carry anywhere?** ❌ **No.** _View all_ carries the sort
    alone (log 06 Q7); a pick is made on this page, and the Browse home has
    nothing to carry it from.

### What the screen says

14. **The heading, the count line and the empty states?** ✅ The heading
    stays the page's Genre; the pills show the rest. The count line keeps
    its rule, `{shown} of {all} titles`, `all` the **Genre total**
    unchanged by a pick, as by a search. A pick that leaves nothing (a stale
    URL, or a search) reads _No matches_ over a body worded by a pure
    `genreChainLabel` (`Horror, then Comedy`): with a search,
    `Nothing in Horror, then Comedy matches “{search}”.`; without,
    `No movies are filed as Horror, then Comedy.` (`series` under the
    Series tab).

        ❌ A heading that spells the chain: the pills already do, and the
        heading would truncate first in a narrow window.

15. **Does the header still fit?** ✅ **Yes**: the name already truncates
    with an ellipsis (`page.GenrePage.dc.html`), and two pills of about 150px
    fit beside a 250px search and the Sort pill at the 1024px minimum. No
    wrap rule like the Browse header's (log 73) is needed.

### The rest of the app

16. **What does the Browse home's Genre filter do?** ✅ **Nothing new.** It
    still keeps every title holding the genre at any place, and the **Genre
    rows** and their counts are unchanged; the home's header is already full
    (log 73). ❌ A _Then_ pill on the home: a fourth pill in a header that
    had to learn to wrap.

17. **Does the search's genre arm change?** ❌ **No.** A search still matches
    a genre name at any place; the chain is a separate clause ANDed beside
    it.

### The server

18. **Where does the chain live in the query?** ✅ **`genreChain`**, a new
    field on `MovieQuery` and the series query: titles whose genres begin
    with these names, in order. `createGenre.getGenre` passes `genre: name`
    when no pick is set, as today, and `genreChain: [name, second, third]`
    (as far as they go) when one is; the series aggregate the same. The
    clause is one subquery per step, by rank (Q2), so the row set stays one
    row per title. ❌ Overloading `genre` with an array: `?genre=` on `/home`
    means any place, and one field with two meanings is how they drift.

19. **What reads the Next genres?** ✅ `Browse.listNextGenres(chain)` and
    its series sibling: the genres at rank `chain.length` among the titles
    whose genres begin with `chain`, counted, with that chain's total. One
    new SQL read per kind, in `library/browse/` and
    `library/series/browse/`, served by the two `next` routes through
    `LibraryStorage`.

20. **An unknown parameter on the routes?** ✅ `genreQueryOr400` gains
    `second` and `third` as plain strings; an empty one is no pick; a third
    without a second is dropped, as the parser does. Only an unknown sort is
    a 400, as today.

### Proof and documents

21. **What proves it?** ✅ The browse suites, both kinds: Horror then Comedy
    keeps Horror, Comedy, Drama and leaves out Comedy, Horror and Drama,
    Horror, Comedy; the third narrows further; a gap in `position` keeps a
    title. `listNextGenres`' counts and total. The routes'
    `?second=&third=` and `next`. `parseGenreQuery`/`toGenreQueryParams`
    round trip, `useGenreQuery`'s third cleared by a new second,
    `nextGenreOptions` and `genreChainLabel`, `GenreControls` drawing,
    hiding and picking, and `GenrePage.series.test.tsx` under the Series tab.

22. **Which documents change?** ✅ This log; the handoff README; the
    checklist (step 62 grilled); the glossary (a **Second genre** section).
    At phase 1, `page.GenrePage.dc.html`, the model in `FamilyFlix.dc.html`
    and `COMPONENT-SPEC.md`'s GenrePage row; the docblocks of
    `GenreQuery`, `parseGenreQuery`, `toGenreQueryParams`, `useGenreQuery`
    and `GenreControls` at build. CLAUDE.md does not change.

## Design

### Chosen and rejected

- ✅ The page's Genre first, the pick second, a third by the same rule; ❌
  "comes before", ❌ a fourth.
- ✅ Rank by order; ❌ the literal `position`.
- ✅ The held order, the sheet as the hand reorder; ❌ a reorder control in
  the form.
- ✅ A _Then_ `FilterDropdown` per step, offering only the Next genres with
  counts, unfiltered by the search, from its own read; ❌ the pool, ❌
  options in the Genre payload.
- ✅ `?second=&third=` in the URL; ❌ component state, ❌ a list parameter.
- ✅ The Browse home unchanged; ❌ a _Then_ pill there.

### Types

```ts
// src/types/browse.ts
export interface GenreQuery {
  sort: MovieSort;
  /** @see MovieQuery.search */
  search?: string;
  /** The **Second genre** picked: the page's Genre first, this one next. */
  second?: string;
  /** The **Third genre** picked; never without `second`. */
  third?: string;
}

// MovieQuery (and the series query) gains
/** Keep only titles whose genres begin with these names, in this order. */
genreChain?: readonly string[];
```

The `next` routes answer the existing `GenreListPayload`: `total` is the
titles in the chain so far (_Any_'s count), `genres` the **Next genres**.

### Server

```ts
// server/src/library/browse/browse.ts (and series/browse/browse.ts)
/** The genres at rank `chain.length` among titles beginning with `chain`. */
listNextGenres(chain: readonly string[]): GenreListPayload;
```

```sql
-- one clause per step k (rank, not position), ANDed:
m.id IN (
  SELECT mg.movie_id FROM movie_genres mg
  JOIN genres g ON g.id = mg.genre_id
  WHERE g.name = ?
    AND (SELECT COUNT(*) FROM movie_genres x
         WHERE x.movie_id = mg.movie_id AND x.position < mg.position) = ?
)
```

| Route                                    | Query                          | Answers            |
| ---------------------------------------- | ------------------------------ | ------------------ |
| `GET /api/genre/:name` (ch.)             | `q`, `sort`, `second`, `third` | `GenrePayload`     |
| `GET /api/series/genre/:name` (ch.)      | the same                       | its series payload |
| `GET /api/genre/:name/next` (new)        | `second` (optional)            | `GenreListPayload` |
| `GET /api/series/genre/:name/next` (new) | the same                       | `GenreListPayload` |

### Frontend

```mermaid
flowchart LR
  URL["/genre/:name?q=&sort=&second=&third="]
  CTRL["features/search/GenreControls: Search, Then, Then, Sort"]
  NEXT["features/search/useNextGenres"]
  PROV["features/library/genre/GenreTitles"]
  API1["GET .../genre/:name/next"]
  API2["GET .../genre/:name"]
  URL --> CTRL
  CTRL -->|writes second, third| URL
  CTRL --> NEXT --> API1
  URL --> PROV --> API2
```

### The units

| Unit                             | Where                                          | What                                                 |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------- |
| `GenreQuery`, `MovieQuery` (ch.) | `src/types/browse.ts`                          | `second`, `third`; `genreChain`                      |
| `browse` (ch.), both kinds       | `server/src/library/browse/`, `series/browse/` | the chain clause; `listNextGenres`                   |
| `genre` aggregate (ch.)          | `server/src/library/genre/`, series sibling    | `genre` or `genreChain` by the picks                 |
| routes (ch.)                     | `server/src/routes/index.ts`                   | `genreQueryOr400` reads the picks; two `next` routes |
| `parseGenreQuery` (ch.)          | `src/utils/parseGenreQuery/`                   | reads `second`, `third`; drops a lone third          |
| `toGenreQueryParams` (ch.)       | `src/utils/toGenreQueryParams/`                | writes them, omitted when unset                      |
| `useGenreQuery` (ch.)            | `src/features/search/useGenreQuery/`           | `setSecond` (clears `third`), `setThird`             |
| `fetchNextGenres` (new)          | `src/features/search/api/`                     | movie and series `next` calls                        |
| `useNextGenres` (new)            | `src/features/search/useNextGenres/`           | once per tab and chain, a failure an empty list      |
| `nextGenreOptions` (new)         | `src/features/search/nextGenreOptions/`        | _Any_ then the Next genres; pure, with a test        |
| `GenreControls` (ch.)            | `src/features/search/GenreControls/`           | the two _Then_ pills by Q9                           |
| `genreChainLabel` (new)          | `src/features/library/genre/genreChainLabel/`  | `Horror, then Comedy`; pure, with a test             |
| `GenreGrid` (ch.)                | `src/features/library/genre/GenreGrid/`        | the two empty states of Q14                          |

## Implementation Plan

1. **Horror then Comedy, end to end.** `genreChain` and its clause for
   movies, `second` through the route, the parser and serializer, and
   `setSecond`; a _Then_ pill fed by `GET /api/genre/:name/next`. The
   prototype amended first.
2. **Series alike.** The series clause, `listNextGenres` and routes; the
   pill under `?tab=series`.
3. **The third.** `third` through the same path; its pill by Q9; a new
   second clears it.
4. **What the screen says.** `genreChainLabel` and the empty states; the
   `other` mode draws no pill; a failed read with a pick in the URL.
5. **Walk it live.** The dev library plus a few titles filed Horror, Comedy
   and Comedy, Horror; pick, Back, reload, switch tabs.

## Trade-offs

- **Easier:** "a horror film with some comedy" is two presses on a page the
  family already opens; the order the sheet and TMDB give finally means
  something; the chain is in the URL, so Back and a bookmark keep it.
- **Harder:** two more pills and one more read on the Genre page; the
  meaning rests on the held order, so a title filed in an odd order is found
  under its first genre only; one more SQL clause per kind to keep in step.
- **Kept as is:** the Browse home, its Genre filter and its rows; the search's
  genre arm; the Genre total; the Movie form's chips.
- **Out of scope:** a drawn genre order or reorder control in the Movie form
  (it needs a prototype of its own); a fourth step; carrying picks between
  screens; step 63's Playwright specs.
