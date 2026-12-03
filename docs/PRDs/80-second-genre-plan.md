# Plan: Second genre, a Genre page narrowed by the genres that follow

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/750

On a **Genre page**, a _Then_ pill keeps the titles whose **Genre order**
begins with the page's Genre and the pick; a second _Then_ pill picks a third
the same way. Movies and series alike, in the URL as `?second=&third=`. The
spec is design log 80 and `docs/handoff/handoff-second-genre/README.md`
until phase 1 amends the prototype.

## Running the phases

**Phases 1 to 5 are AFK and run under `issue-loop`, in order. Phase 6 is the
agent's walk, then the documents.** Log 80 settled every decision, so none is
left open.

- The phases follow log 80's _Implementation Plan_, with the prototype
  amendment split out as phase 1, as in plans 74 and 75. Log 80's slices 1
  to 5 are phases 2 to 6.
- **Phases 2 to 5 each start from their own RED test** (`tdd`). Phase 1 is
  the prototype and the spec, proved by reading them against the handoff.
  Phase 6's documents are proved by the walk and a green suite.
- **Every existing test stays green after every phase.** With nothing
  picked, every read, route and screen answers exactly as today.
- The glossary's **Second genre** section was written in the grill-me. The
  checklist's step 62 row stays ⏳ until the refactor. CLAUDE.md and the
  README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - `GET /api/genre/:name` and `GET /api/series/genre/:name` (changed) take
    `?second=&third=` beside `?q=&sort=`.
  - `GET /api/genre/:name/next` and `GET /api/series/genre/:name/next` (new)
    take an optional `?second=` (asked for the third's options) and answer
    `GenreListPayload`. A stale genre answers an empty payload, never a 404.
  - An empty `second` or `third` is no pick; a third without a second is
    dropped; only an unknown sort is a 400.
- **Schema**: no migration. `movie_genres` and `series_genres` keep each
  genre's `position`; the chain reads it by **rank** (the count of the
  title's genres at a lower `position`), never the literal value, so a gap
  never hides a title.
- **Key models**:
  - `GenreQuery` gains `second?: string` and `third?: string` (never
    without `second`).
  - `MovieQuery` and the series query gain
    `genreChain?: readonly string[]`: a separate clause ANDed beside
    `genre` and the search.
    `genre` keeps its "any place" meaning; the search's genre arm and
    `/home` are untouched.
  - `listNextGenres(chain)`, both kinds, through `LibraryStorage`: the
    genres at rank `chain.length` among titles beginning with `chain`,
    busiest first, A to Z on a tie, with that chain's `total`.
  - The genre aggregates pass `genre: name` with nothing picked (today's
    read) and `genreChain: [name, second, third]` as far as it goes when a
    pick is set. The **Genre total** stays the whole Genre's.
- **In the URL**: `?second=&third=`, each omitted when unset; every setter is
  a `replace`; a new second (or _Any_) takes the third off. _View all_ still
  carries the sort alone.
- **Frontend boundary**: the pills live in `features/search/` and read their
  own `next` route; `features/search` never imports `features/library`'s
  provider. The empty states live in `features/library/genre/`.
- **Dependencies**: none new.

---

## Phase 1: The prototype amended

**User stories**: the spec for every drawn story (1, 5 to 9, 13, 14, 17, 18,
23, 24, 26 to 28, 32 to 35)

### What to build

`page.GenrePage.dc.html`, the model in `FamilyFlix.dc.html` and
`COMPONENT-SPEC.md`'s GenrePage row amended to the handoff README: the two
_Then_ `mol.FilterDropdown`s between the **Search bar** and Sort with their
220px menus, _Any_ and the **Next genres** with counts, the drawing rule, the
chain's two _No matches_ wordings by tab, and no pill on the _Other_ pages.
From here the prototype rules.

### Acceptance criteria

- [ ] The prototype draws each row of the handoff's tables: the header's
      order, both pills' drawing conditions, the dropdown's rows and
      choices, the two empty states.
- [ ] The model filters by rank and offers only genres found next, with
      counts that ignore the search.
- [ ] `COMPONENT-SPEC.md`'s GenrePage row names the _Then_ pills.
- [ ] Nothing outside the Genre page changes in the prototype.

---

## Phase 2: Horror then Comedy, for movies, end to end

**User stories**: 1 to 12, 17, 19 to 21, 26, 27, 35 to 41, 43 to 47

### What to build

The RED first: the movie browse suite seeds titles filed Horror, Comedy,
Drama; Comedy, Horror; and Drama, Horror, Comedy, and asks for
`genreChain: ['Horror', 'Comedy']`.

Then the path through every layer for movies and the first pick:
`genreChain` and its rank clause, ANDed with the search and sorted as asked;
`listNextGenres` for movies; `getGenre` narrowing by the chain while the
Genre total stays whole; `genreQueryOr400` reading `second`;
`GET /api/genre/:name/next`; `parseGenreQuery` and `toGenreQueryParams`
carrying `second`; `useGenreQuery.setSecond`; `fetchNextGenres`,
`useNextGenres` (one read per tab and chain, never per search; a failure is
an empty list) and `nextGenreOptions`; `GenreControls` drawing the first
_Then_ pill once its read lands and only with something to offer;
`GenreTitles` forwarding `second` to the existing read.

### Acceptance criteria

- [ ] Horror then Comedy keeps Horror, Comedy, Drama and leaves out Comedy,
      Horror and Drama, Horror, Comedy; a gap in `position` keeps a title.
- [ ] `genreChain` ANDs with the search and sorts as asked; `genre` alone
      reads as today.
- [ ] `listNextGenres` counts the genres at the next rank, busiest first
      then A to Z, with the chain's total; a chain no title begins with
      answers an empty list and `0`.
- [ ] `getGenre` with a pick narrows the titles and keeps the Genre total;
      with none it is today's read.
- [ ] The routes: `?second=` narrows; an empty one is no pick; an unknown
      sort is still a 400; a stale second answers an empty 200; the `next`
      route answers `GenreListPayload`.
- [ ] The parser and serializer read and write `second`, omit it when unset,
      and round-trip; `setSecond` replaces.
- [ ] `nextGenreOptions`: _Any_ with the total, then the Next genres in
      `genreOptions`' order.
- [ ] `useNextGenres` reads once per chain, not per search; a failure is an
      empty list and the hook says it has landed.
- [ ] `GenreControls`: the pill is hidden before its read lands and with
      nothing to offer; picking writes `?second=`; _Any_ takes it off; no
      snackbar.
- [ ] _View all_ still carries the sort alone; the Browse home's Genre
      filter and rows are unchanged.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Series alike

**User stories**: 29 to 31

### What to build

The series browse gains the same `genreChain` clause and `listNextGenres`;
`getSeriesGenre` narrows by the chain; `GET /api/series/genre/:name` takes
`?second=` and `GET /api/series/genre/:name/next` is added. Under
`?tab=series` the pill reads the series `next` route, and switching tabs
reads that tab's Next genres.

### Acceptance criteria

- [ ] The series browse suite proves the same keeps, leaves and gap as
      phase 2's, and `listNextGenres` for series.
- [ ] `seriesGenre`'s suite: a pick narrows the series and keeps the Genre
      total.
- [ ] The series routes narrow by `?second=` and the `next` route answers
      `GenreListPayload` with series counts only.
- [ ] `GenrePage.series.test.tsx`: the pill under the Series tab reads the
      series `next` route; switching tabs reads again.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: The third

**User stories**: 13 to 16, 28, 42

### What to build

`third` through the same path, both kinds: the routes and the aggregates
extend the chain to three; the `next` routes answer the third's options for
`?second=`; the parser drops a lone third and the route does too;
`setThird` is added and `setSecond` (to a genre or _Any_) takes the third
off. The second _Then_ pill is drawn when a second is picked and some title
in that chain has a third genre. Both pills fit the header at 1024px.

### Acceptance criteria

- [ ] A third narrows further in both browse suites and through both
      routes.
- [ ] A third without a second is dropped by the route and by the parser.
- [ ] Both `next` routes with `?second=` answer the third's options and that
      chain's total.
- [ ] `useGenreQuery`: `setThird` sets it, `setSecond` clears it, both
      replace.
- [ ] `GenreControls`: the second pill drawn only with a second picked and
      something to offer; a new second or _Any_ on the first pill clears
      the third from the URL.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: What the screen says

**User stories**: 18, 22 to 25, 32 to 34

### What to build

`genreChainLabel` (`Horror, then Comedy`, `Horror, then Comedy, then
Drama`) and `GenreGrid`'s two chain empty states: _No matches_ over
`Nothing in Horror, then Comedy matches “{search}”.` with a search, or
`No movies are filed as Horror, then Comedy.` without (`series` on the
Series tab). The existing _Nothing here_ and search-miss states stay as they
are with nothing picked. The _Other movies_ and _Other series_ pages draw no
pill. A failed `next` read draws no pill unless its pick is in the URL; then
the pill is drawn with _Any_ alone, showing the pick. A stale pick is
applied as written and its pill shows it.

### Acceptance criteria

- [ ] `genreChainLabel`: table-driven, two and three steps.
- [ ] `GenreGrid`: both chain empty states, by tab; the two existing states
      unchanged with no pick.
- [ ] `GenreControls`: no pill in the `other` mode; a failed read with no
      pick in the URL draws none; with a pick, the pill shows it and offers
      _Any_ alone, which takes it off.
- [ ] A stale `?second=` opens with its pill showing it over the
      `No movies are filed as …` state.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 6: Walk it live, then the documents

**User stories**: all, checked live

### What to build

The acceptance walk, done by the agent on the dev library plus a few titles
filed Horror, Comedy and Comedy, Horror (through the **Library sheet**'s
Genres cell or the seed):

1. Open Horror; the _Then_ pill offers Comedy with its count; pick it and
   see only the horror comedies, the count line `{shown} of {all} titles`.
2. Pick a third where one is offered; change the second and see the third
   go.
3. Open a title and press Back; reload; the picks hold.
4. Switch to the Series tab and see its own Next genres.
5. Type a search over a pick and see the counts stay put; empty the grid
   and read the chain wording.
6. Check the header at 1024px with both pills.

Then the documents: the docblocks of `GenreQuery`, `MovieQuery.genreChain`,
`parseGenreQuery`, `toGenreQueryParams`, `useGenreQuery`, `GenreControls`
and `listNextGenres`; the checklist's step 62 entry rewritten to what
shipped.

### Acceptance criteria

- [ ] Each of the walk's six checks passes, and the result is recorded on
      the issue.
- [ ] Every changed unit's docblock describes the new face. CLAUDE.md, the
      README and the handoff are untouched.
- [ ] The checklist's step 62 entry describes the initiative and stays ⏳.
- [ ] The full suite and the typecheck (`--force`) are green.
