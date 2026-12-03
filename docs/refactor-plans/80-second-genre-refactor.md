# Refactor plan: Second genre, one chain, one spelling of its SQL, a read per kind, one Then pill, the house's spelling in the new suites, and the docs that close step 62

> Source initiative: `second-genre`, issue 750 (step 62).
> Shipped by issues 751 (the prototype amended), 752 (Horror then Comedy,
> for movies, end to end), 753 (series alike), 754 (the third), 755 (what
> the screen says) and 756 (the walk and the documents), `8d0e468d` to
> `141f48f8`.
> Design log: `docs/design-logs/80-second-genre.md`.
> PRD: `docs/PRDs/80-second-genre.md` (750). Plan:
> `docs/PRDs/80-second-genre-plan.md`.
> Handoff: `docs/handoff/handoff-second-genre/`, amended into the prototype
> by 751.
> This is the initiative's closing round. It ticks **Second genre** and
> closes 750. Filed as issue #757.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`second-genre` shipped every phase of its plan. A Genre page draws up to
two **Then pills** between the **Search bar** and Sort; each offers _Any_
and the **Next genres** of the **Genre chain** before it, read once per tab
and chain from `GET /api/genre/:name/next` (series:
`/series/genre/:name/next`); a pick writes `?second=` or `?third=` and
keeps only the titles whose **Genre order** begins with the chain, by rank.
The walk (756) passed all six checks in the dev app on a seeded library.

At `141f48f8` the full suite has **13662 tests passing across 977 files**
(one skipped), and `tsc -b --force` is clean. `eslint` over every code file
the initiative touched reports **0 errors and 0 warnings**.

The design held: log 80's units are the ones that changed, the chain is a
clause beside `genre` (Q18), each kind has its own `next` read (Q19), and
the routes stayed thin. What is left is what four phases landing one at a
time leave behind: the same chain built in four places and its SQL spelled
twice, a series clause glued on by string surgery, a wire call that takes a
kind flag where the house splits calls by kind, a hook with a sentinel
argument, one pill's drawing rule written twice, the house's spelling in
the new lines, and the documents a closing round always writes. Every
finding below was checked against the code at `141f48f8`.

### 1. The chain is built in four places

- **`[name, second, third]` as far as it goes** is spelled by the movie
  aggregate (`createGenre.getGenre`), the series browse's
  `getSeriesGenre`, `GenreGrid` (for its empty state's wording) and the
  routes' `nextChain`, each with its own `third === undefined ? … : …`
  ternary. The glossary's **Genre chain** is one thing: the Genre, then
  the **Second genre** and the **Third genre** as far as they are picked.
- **The routes read the picks twice.** `genreQueryOr400` reads `second`
  and `third` (an empty one is no pick, a lone third dropped); `nextChain`
  reads `second` again by the same rule.

### 2. The chain's SQL is spelled twice

The movie browse holds `RANKED_GENRES` and `genreChainSql`; the series
browse holds `RANKED_SERIES_GENRES` and `seriesGenreChainSql`. The pairs
differ only in the join table, its id column and the alias. The house
already shares SQL fragments between the two browses through a builder
taking what differs (`shownRatingSql` and `highestRatedSql` by alias,
`qualityRankSql` in its own unit), so a change to how a rank is counted
has two places to land today. The two `next` reads stay one per kind, as
log 80 Q19 settled; only the fragments they are written over are twins.

### 3. The series clause is glued on

`listSeries` now builds its `WHERE` by taking `seriesWhere`'s finished
`WHERE …` string apart (`slice('WHERE '.length)`) to append the extra
clause and the chain. The movie side pushes its chain clause into
`buildListQuery`'s own list, beside the genre and the rating. The series
side's equivalent is `seriesWhere`, which already collects the search, the
genre and the rating.

### 4. The client's read

- **`fetchNextGenres(genre, series = false, second?)`** takes a kind flag.
  The same file pairs `fetchGenreList` with `fetchSeriesGenreList`, each
  with its endpoint named, and `useGenreList` picks between them with
  `(series ? fetchSeriesGenreList : fetchGenreList)()`.
- **`useNextGenres(genre, second?)` reads `''` as "ask nothing"**, so
  `GenreControls` passes `query.second ?? ''` to keep the second pill's read
  quiet. The hook's own docblock has to explain the sentinel, and one of
  its lines runs to 99 columns. The server's read takes a chain
  (`listNextGenres(chain)`); the client's could say the same thing.
- **The Then pill's drawing rule is written twice.** `GenreControls`
  spells `landed && (genres.length > 0 || (failed && picked))` once per
  pill, then the same `FilterDropdown` (caption _Then_, value the pick or
  _Any_, `nextGenreOptions`, 220px menu) twice. The **Then pill** is one
  glossary term with one rule.

### 5. The new lines' spelling

- **Eleven new `describe` titles use the em dash** (`GenreGrid — a Genre
chain that kept nothing`, `GenreControls — the first Then pill`, and the
  rest in `GenreTitles`, `useGenreQuery`, `parseGenreQuery` and
  `GenrePage`), where the house's title is `<unit>: <what>` and the repo
  adds no new em dash. The new server suites already read
  `library: listNextGenres`.
- **The movie browse's chain suite header reads `80 — Second genre, Phase
2: "…"`**, where every other new suite reads `80, Second genre, Phase
<n> (issue #<n>): …`.
- **Comment lines past 80 columns that this initiative wrote**:
  `useNextGenres`' `NO_GENRES` (82), its `list` field (81) and its
  docblock (99, rewritten by finding 4), `GenreQuery`'s docblock (81),
  `parseGenreQuery`'s **Second genre** comment (81) and
  `seriesGenre.test.ts`'s chain comment (81).
- **`GenreControls.test.tsx` prints 22 `act(...)` warnings.** Since 752
  the component reads the Next genres on mount, and this older suite
  stubs no `fetch`, so the read fails after each test and updates state
  outside `act`. Its tests pass. `LibraryFilters.test.tsx` met the same
  thing for `useGenreList` and settles the read in its render helper.

### 6. The documents

- **The release checklist has no Play step for this initiative**, where
  each initiative that changes what the installed app draws added one
  (prior art: _Instant posters_, _Replaced art_, the Row view's).
- **The build has no journal entry**, and the feature checklist's row
  reads ⏳ Planned with step 62 still in full.

The README is untouched: no top-level folder or rule changes. CLAUDE.md
does not change (log 80 Q22). The glossary already carries log 80's
section, and the prototype was amended by 751.

## Solution

One round in four groups, each commit leaving the suite green and the
typecheck clean:

1. **One chain, one spelling of its SQL**: a `genreChain` util every
   builder of the chain calls, the routes reading the picks once, the rank
   and chain fragments in one `library/` unit read by both browses, and
   the series chain clause collected by `seriesWhere`. No behaviour
   changes.
2. **The client's read, in the house's shape**: a wire call per kind, a
   hook that reads a chain or nothing, and one `ThenPill` that owns the
   drawing rule. No behaviour changes.
3. **The house's spelling**: comments to 80 columns, the `describe` titles
   and the header, and the older suite settling its read.
4. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and ticks that close step 62 and issue 750.

## Commits

Every commit is `refactor:` (or `docs:` where it says so), titled
`refactor: [second-genre] issue #757 <description>`. Each runs the suites
of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is removed or weakened, and none changes its
claim: a `describe` title, a comment, a header and the arguments a call
spells for an unchanged request are not a claim. Commits 1, 3 and 7 add
the suites their new units need.

### Group 1: one chain, one spelling of its SQL

1. **One builder of the chain.** A `genreChain(genre, picks)` util answers
   the **Genre chain**: the Genre, then `second`, then `third`, as far as
   they are picked, never a third without a second (`picks` is the
   `second`/`third` part of a `GenreQuery`). It lives in `src/utils/`
   because both build targets read it, as the server already reads
   `imageUrl`, and it gets its own suite (the house's rule for a util).
   `createGenre.getGenre` and `getSeriesGenre` pass
   `genreChain: genreChain(name, query)` only when a second is picked, as
   today; `GenreGrid` words its empty state from `genreChain(genre,
query)`. The four ternaries go. The browse chain suites, the series
   Genre suite and `GenreGrid`'s chain tests pass unchanged.

2. **The routes read the picks once.** A local `genrePicksOf(params)` in
   the router answers `{ second?, third? }` by today's rule (an empty one
   is no pick, a lone third dropped); `genreQueryOr400` spreads it, and the
   two `next` routes ask `genreChain(name, { second })` of it. `nextChain`
   goes. The two `next` routes' comments name both pills (_the first **Then
   pill**, and with `?second=` the second_), not only the first.
   `routes.secondGenre.test.ts` passes unchanged.

3. **One spelling of the chain's SQL.** A `genreChainSql/` unit in
   `library/`, beside `qualityRankSql/`, exports `rankedGenresSql(kind)`
   (each title's genres with their rank over `position`) and
   `genreChainSql(kind, chain)` (one term per name at its rank, its
   parameters beside it), `kind` being `'movie' | 'series'` as
   `mediaFolderOf` takes it; the kind picks the join table, its id column
   and the alias (`m`, `s`). Both browses import them; `RANKED_GENRES`,
   `RANKED_SERIES_GENRES` and the two private builders go.
   `listNextGenres` and `listNextSeriesGenres` stay in their own browse,
   one read per kind as log 80 Q19 settled, each written over the shared
   fragments. The unit gets a suite proving the clause over a small
   in-memory library of both kinds (a chain keeps only titles that begin
   with it; a gap in `position` keeps a title; the params are a name then
   its rank per term). Prior art: the browse chain suites' seeding.

4. **The series chain clause joins `seriesWhere`.** `seriesWhere(query,
tmdbRatings, genreChain = [])` pushes the chain's clause and params
   into its own lists, as `buildListQuery` does on the movie side;
   `listSeries` passes its `genreChain` option through and builds its
   filter as it did before log 80 (its `where` and the optional `extra`).
   The `slice('WHERE '.length)` goes. The series browse, Genre and rows
   suites pass unchanged.

### Group 2: the client's read, in the house's shape

5. **A wire call per kind.** `fetchNextGenres(chain)` and
   `fetchNextSeriesGenres(chain)` each name their endpoint as
   `fetchGenreList` and `fetchSeriesGenreList` do, and ask
   `…/genre/<first>/next`, with `?second=<second>` when the chain has
   one. The `series` flag goes. `api.nextGenres.test.ts` passes chains;
   the URLs it asserts are unchanged.

6. **`useNextGenres` reads a chain or nothing.** `useNextGenres(chain)`
   takes `readonly string[] | null`: `null` asks nothing and never lands,
   replacing the `''` sentinel. It picks its call by tab with
   `(series ? fetchNextSeriesGenres : fetchNextGenres)`, as `useGenreList`
   does, and keys its read by the chain and the tab. `GenreControls` asks
   for `[genre]` (nothing on the `other` page) and, with a second picked,
   `[genre, second]`. The docblock loses the sentinel and fits 80
   columns. `useNextGenres.test.tsx` passes chains; every claim (once per
   chain, never per search, a failure is an empty list that has landed)
   is unchanged, and the `GenreControls` and `GenrePage` suites pass.

7. **One Then pill.** A `ThenPill` feature component in `features/search/`
   takes a `useNextGenres` read, the pick and the setter, and owns the
   **Then pill**'s rule: drawn once its read lands with something to
   offer, or after a failed read when its pick is in the URL, then with
   _Any_ alone; nothing otherwise. It renders the one `FilterDropdown`
   (caption _Then_, value the pick or _Any_, `nextGenreOptions`, 220px
   menu). `GenreControls` draws two, the second only with a second picked,
   and its two `show…` expressions go. `ThenPill` gets its own suite on
   that rule (prior art: the `GenreControls.then` cases it lifts, rendered
   with a read handed in). `GenreControls.then.test.tsx` passes
   unchanged.

### Group 3: the house's spelling

8. **The shipping comments fit 80 columns.** `useNextGenres`' two field
   comments (its docblock went in commit 6), `GenreQuery`'s docblock and
   `parseGenreQuery`'s **Second genre** comment are rewrapped, no word
   changed. `seriesGenre.test.ts`'s chain comment goes in commit 9.

9. **The new suites in the house's spelling.** The eleven `describe`
   titles read `<unit>: <what>` (`GenreGrid: a Genre chain that kept
nothing`, `GenreControls: the first Then pill`, …, their `(issue #n)`
   tails kept); the movie browse chain suite's header reads
   `80, Second genre, Phase 2 (issue #752): "Horror then Comedy, for
movies, end to end".`; `seriesGenre.test.ts`'s chain comment is
   rewrapped. Only lines this initiative wrote change; every test runs
   under its title and passes.

10. **`GenreControls.test.tsx` settles its read.** The suite stubs
    `fetch` in `beforeEach` (the Next genres answering an empty list, so
    no pill is drawn and its older claims stand), restores it in
    `afterEach`, and its render helper becomes async and ends on
    `await act(async () => undefined)`, as `LibraryFilters.test.tsx`'s
    does, with the same docblock reason. Its tests keep their claims; the
    22 warnings go.

### Group 4: the documents

11. **`docs:` the release checklist knows Second genre.** One step after
    _Replaced art_ in _Play_, on the installed app over the family's
    library: open a Genre with titles filed in more than one genre, pick
    on the _Then_ pill and see only the titles that begin with that
    chain, the count line reading `{shown} of {all} titles`; pick a third
    where one is offered; open a title and press Back, and the picks
    hold; under the Series tab the pill offers series' own Next genres.

12. **`docs:` the build's journal entry.** _2026-12-03: Second genre, the
    build (issues 751 to 756)_, placed before this round's: what each
    slice shipped; the walk as 756's commit records it (six checks passed
    on a seeded dev library, the header at 1024px with the name
    truncating as log 80 Q15 accepts); and the judgement calls a later
    session needs: the chain is read by rank, never `position`; the Next
    genres ignore the search and the rating; `getGenre`'s total stays the
    whole Genre's; a stale pick is applied as written and its pill shows
    it with _Any_ alone; only the movie tab read `/next` until 753; the
    prototype was amended by hand (751) and the walk ran in Electron's
    Chromium over the DevTools protocol, there being no Chrome on the dev
    machine. Its counts are this plan's at `141f48f8`.

13. **`docs:` step 62 is done.** The feature checklist's row reads ✅
    Done; step 62 becomes one line and a link, as step 61 is (_62. ✅
    **Second genre**: on a Genre page, a \_Then_ pill keeps the titles
    whose genres begin with the page's Genre and the pick, and a second
    picks a third the same way ([log 80](design-logs/80-second-genre.md)).\_).
    The dev journal gains this round's entry: counts before and after,
    what each group changed, and the follow-ups below. The commit's body
    closes 750.

## Decision Document

- **The Genre chain is built once.** `genreChain(genre, picks)` is the one
  answer to "what chain is this page on", read by both aggregates, the
  routes and the grid. A chain of the Genre alone is passed to the browse
  only when a second is picked, because `genreChain: [name]` would mean
  _filed first under it_, not _filed under it_.
- **A shared pure helper both build targets read lives in `src/utils/`**,
  with its own suite; the server already reads `imageUrl` there.
- **The routes read a query parameter's rule once.** The picks' rule (an
  empty one is no pick, a lone third dropped) is one local function in the
  router, beside `queryString`; `genreQueryOr400` and the `next` routes
  both read it. Only an unknown sort is a 400, as today.
- **SQL both browses share is a fragment builder taking what differs**,
  as `shownRatingSql` and `qualityRankSql` are. The chain's fragments live
  in their own `library/` unit; the reads that use them stay one per kind
  in each browse (log 80 Q19).
- **A browse collects its own clauses.** The series chain clause joins
  `seriesWhere`'s lists as the movie one joins `buildListQuery`'s; no
  caller takes a finished `WHERE` apart.
- **A wire call per kind, and the hook picks by tab**, as
  `fetchGenreList`/`fetchSeriesGenreList` and `useGenreList` do. No kind
  flag on a wire call.
- **The client speaks in chains, as the server does.** `fetchNextGenres`,
  `fetchNextSeriesGenres` and `useNextGenres` take a chain; `null` asks
  nothing. No sentinel string.
- **One glossary term, one unit.** The **Then pill** is a `ThenPill`
  feature component owning its drawing rule; `GenreControls` composes two.
  It stays in `features/search/` beside `GenreControls`, which is its only
  user.
- **A comment line fits 80 columns.** SQL inside a template string is
  wrapped by hand.
- **A suite's header is `<log>, <Initiative>, Phase <n> (issue #<n>):`**,
  a `describe` title is `<unit>: <what>`. No new em dash. Lines this
  initiative did not write keep their dashes.
- **A suite settles a mount read in its render helper**, never by
  changing the hook.
- **Unchanged, as settled by log 80 or as built:** `MovieQuery.genreChain`
  and `GenreQuery`'s `second` and `third`; `listNextGenres` and
  `listNextSeriesGenres` and their `GenreListPayload`; the two `next`
  routes and their paths; `parseGenreQuery`, `toGenreQueryParams` and
  `useGenreQuery`; `nextGenreOptions`, `ANY_GENRE` and `genreChainLabel`;
  the empty states' wording; the prototype; the glossary; CLAUDE.md; the
  README.
- **No route, no wire shape, no schema, no visible change.**

## Testing Decisions

- A good test drives a unit through its public face and checks what comes
  out: the titles a chain keeps, the Next genres and their counts, the
  request a read makes, the URL a pick writes, the pills and empty states
  on screen. It never checks what a private helper is called or how a
  `WHERE` is assembled.
- **Group 1 is guarded by the suites the build wrote.** Both browse chain
  suites (Horror then Comedy, the gap in `position`, the search, the sort,
  the Next genres, the empty chain), the series Genre suite,
  `routes.secondGenre.test.ts` (narrowing, an empty pick, a stale pick, an
  unknown sort, both `next` routes with and without `?second=`, a lone
  third) and `GenreGrid`'s chain tests pass after each of commits 1 to 4.
  They read only exported faces, so a helper merged inside cannot break
  them, and a slip in the chain would.
- **Commit 1's new suite** (`genreChain.test.ts`) proves the util's face:
  the Genre alone, with a second, with both, and a third without a second
  dropped. Prior art: `parseGenreQuery.test.ts`.
- **Commit 3's new suite** proves the fragments over an in-memory
  database of both kinds. Prior art: `browse.genreChain.test.ts`'s seeding.
- **Commits 5 and 6 change the arguments two suites pass**, not their
  claims: `api.nextGenres.test.ts` and `useNextGenres.test.tsx` pass a
  chain where they passed a genre and a second, and assert the same URLs,
  counts and landings.
- **Commit 7's new suite** (`ThenPill.test.tsx`) proves the rule with a
  read handed in: hidden before landing, hidden with nothing to offer,
  drawn with _Any_ alone after a failure with a pick, a pick and _Any_
  calling the setter. `GenreControls.then.test.tsx` and the `GenrePage`
  suites pass unchanged after it.
- **No other test changes its claim.** Commits 8 to 10 change comments,
  `describe` titles, a header, and one suite's fetch stub and render
  helper; the suites they touch run and pass with the same tests and
  assertions.
- **Commit 10's extra check** is the run itself: `GenreControls.test.tsx`
  prints no `act(...)` warning.
- **Group 4 touches no shipping code.** The full suite, `tsc -b --force`
  and `eslint` over the initiative's files (0 errors, 0 warnings) close
  each group.
- **No walk.** Nothing drawn, read or stored changes; 756's walk stands.
  The release checklist's new step is the next release's to run.

## Out of Scope

- **The two `next` reads stay one per kind** (log 80 Q19). Folding them
  into one function taking a kind is a change to the decision, not to its
  spelling.
- **The rest of `GenreControls`' em dash** (the docblock's first line) and
  the other dashes on lines this initiative only rewrapped.
- **The React Router future-flag warnings** the walk's console showed.
  They predate this initiative.
- **A drawn genre order or reorder control in the Movie form, a fourth
  step, carrying picks between screens**: everything log 80 put out of
  scope.
- **Step 63, End-to-end tests**: next.

## Further Notes

- Group 1's commits run in order (2 calls the util 1 adds; 4 edits the
  series lines 3 reshapes). Group 2 runs in order (6 calls the calls 5
  splits; 7 composes the hook 6 reshapes). Group 3's commits are
  independent of each other but land after group 2, since commit 6
  rewrites a docblock commit 8 would otherwise rewrap. Group 4 comes
  last, since commit 13 records this round's counts.
- **Follow-ups for the journal**: the React Router future flags, one
  `chore:` issue if wanted; the release checklist's Second genre step, run
  at the next release; step 63, **End-to-end tests**, next.
- Thirteen commits; the build was a clause, a read per kind and two pills
  landed in four phases, and the round is that chain built once, its SQL
  spelled once, the client's read in the house's shape, the pill given
  one rule, the spelling the phases left, and the documents a closing
  round always writes.
