# Plan: Lead genre only, a title under its first genre alone

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/763

A household switch in Settings, Display, _First genre only_, off by default.
On, a title belongs to its **Lead genre** alone, everywhere membership is
decided, Movies and Series alike. Off, nothing changes. The spec is design
log 81 and the PRD until phase 1 amends the prototype.

## Running the phases

**Phases 1 to 4 are AFK and run under `issue-loop`, in order. Phase 5 is the
agent's walk, then the documents.** Log 81 settled every decision, so none is
left open.

- The phases follow log 81's _Implementation Plan_, with the prototype
  amendment split out as phase 1, as in plan 80, and log 81's first slice cut
  in two: the switch stored and drawn (phase 2), then the movie browse
  reading it (phase 3). Log 81's slices 2 and 3 are phases 4 and 5.
- **Phases 2 to 4 each start from their own RED test** (`tdd`). Phase 1 is
  the prototype and the spec, proved by reading them against log 81. Phase
  5's documents are proved by the walk and a green suite.
- **Every existing test stays green after every phase.** With the switch
  off, every read, route and screen answers exactly as today.
- The glossary's **Lead genre only** section was written in the grill-me.
  The checklist's step 63 row stays ⏳ until the refactor. CLAUDE.md and the
  README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - `POST /api/settings/lead-genre-only` (new) takes `{ value: boolean }`,
    stores it and echoes it; anything else is a 400. The `tmdb-ratings`
    route's twin.
  - `GET /api/settings` (changed) carries `leadGenreOnly`.
  - No browse route changes: `/home`, `/genres`, `/genre/:name` and their
    series twins take no new parameter and answer the same shapes.
- **Schema**: no migration. The flag is stored as `lead-genre-only` with the
  other settings. `movie_genres` and `series_genres` are read by **rank**
  (log 80), never the literal `position`, so a gap never changes a title's
  Lead genre.
- **Key models**:
  - `Settings` gains `leadGenreOnly: boolean`; `DEFAULT_LEAD_GENRE_ONLY` is
    `false`. No browse wire type changes.
  - Both browses take a thunk `leadGenreOnly: () => boolean` beside
    `tmdbRatings`, asked per query, built from the settings repository where
    the storage is composed. A flip is seen by the next request.
  - The membership clause and the genre counts are spelled once, beside the
    chain SQL and shared by both kinds: off, today's any-place read; on, a
    title is in a genre only at rank 0 (log 80's chain from that genre).
  - The Genre and home aggregates are untouched in shape: they follow the
    switch through the browse alone.
- **What never follows the switch**: the **Other row** and its page,
  _All Genres_' total, the **Next genres** and the Then pills, the search's
  genre arm, the Library sheet, Export and Sync.
- **Frontend boundary**: the client only stores and draws the setting. No
  browse feature, hook or wire call reads it; leaving Settings remounts the
  screen, which reads again.
- **Dependencies**: none new.

---

## Phase 1: The prototype amended

**User stories**: the spec for 1, 3, 4

### What to build

`page.SettingsPage.dc.html` gains the _First genre only_ `Toggle` row in
Display, after _Show video quality_ and before _Start on_, off by default,
its line _Show each title only under its first genre, so it sits in one row
and on one genre page. Off, a title shows under every genre it's filed in._
`COMPONENT-SPEC.md`'s SettingsPage row names it in Display's order. From
here the prototype rules.

### Acceptance criteria

- [ ] The prototype draws the row with log 81's title and line, in Display's
      order, off by default, with no snackbar on a press.
- [ ] `COMPONENT-SPEC.md`'s SettingsPage row names the row between _Show
      video quality_ and _Start on_.
- [ ] Nothing outside Settings, Display changes in the prototype.

---

## Phase 2: The switch, stored and drawn

**User stories**: 1 to 6, 25, 29

### What to build

The RED first: the settings suite asks for `leadGenreOnly` on a fresh
database and expects `false`.

Then the path through every layer for the setting alone: `leadGenreOnly` and
`DEFAULT_LEAD_GENRE_ONLY` in the shared types; the `lead-genre-only` flag,
read with its default and written by `setLeadGenreOnly`; the storage exposing
the setter; `POST /api/settings/lead-genre-only` and the settings read
carrying the flag; `saveLeadGenreOnly`; the display preference provider
landing, holding and saving it as it does `tmdbRatings`, `null` until the
read lands; `DisplaySection` drawing the _First genre only_ row once landed.
Nothing reads the flag yet.

### Acceptance criteria

- [ ] The flag defaults to `false`, is written and read back, and survives a
      new connection to the same database.
- [ ] The route echoes `true` and `false` and refuses a non-boolean or a
      missing value with a 400; the settings read carries the flag.
- [ ] `saveLeadGenreOnly` posts the value and answers the boolean echo.
- [ ] The provider lands and saves `leadGenreOnly` the same way as
      `tmdbRatings`.
- [ ] `DisplaySection`: the row is absent until the read lands, shows the
      held value, sits after _Show video quality_ and before _Start on_, and
      a press saves the flipped value with no snackbar.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Movies follow the switch

**User stories**: 7 to 19, 23, 24, 26 to 28, 30, 31

### What to build

The RED first: the genre SQL suite seeds a film filed Comedy, Action, Horror
and asks for the membership clause and the counts with the switch on,
expecting Comedy alone.

Then the movie path: the membership clause and the genre counts beside the
chain SQL, both ways; the movie browse's inline any-place subquery moved into
the clause; the movie browse taking the `leadGenreOnly` thunk, asked per
query, with both shapes of the counts prepared once and one picked per call;
the storage handing it the thunk. The Movies Genre rows, the Genre pill's
counts, _View all_, the Genre page's grid and its **Genre total** follow
through the browse alone.

### Acceptance criteria

- [ ] The membership clause: off keeps a title with the genre at any place;
      on keeps it only at rank 0; a gap in `position` still ranks by order.
- [ ] The counts: off count a title under each genre; on under its first
      only; a genre no title leads is absent.
- [ ] The movie browse, on: the Comedy, Action, Horror film is listed under
      Comedy alone and `listGenres` counts it once; off, as today. A flip
      between two reads is seen by the second.
- [ ] The home, on: one Genre row per title; a genre no title leads has no
      row; the Other row unchanged; a search for "Horror" still finds the
      film, in its Comedy row.
- [ ] The Genre page, on: the Genre total equals the grid and the first Then
      pill's _Any_ count; `Comedy with: Action` still narrows as before; a
      genre no title leads answers a total of `0` and no titles, never a 404.
- [ ] _All Genres_' total is the number of films on the shelf, on or off.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Series alike

**User stories**: 20 to 22, 32

### What to build

The series browse takes the same thunk and reads the same membership clause
and counts, its inline any-place subquery moved into the shared clause. The
Series tab's Genre rows, its Genre pill's counts and the Series Genre page
follow the one switch.

### Acceptance criteria

- [ ] The series browse suite proves the same lists, counts and flip as
      phase 3's, for a series filed Comedy, Action, Horror.
- [ ] The series rows, on: one Genre row per series; a genre no series leads
      has no row; the Other row unchanged.
- [ ] The series Genre aggregate, on: the total equals the grid; a genre no
      series leads answers `0` and no series.
- [ ] Off, every series read answers as today.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: Walk it live, then the documents

**User stories**: all, checked live

### What to build

The acceptance walk, done by the agent on the dev library plus a film and a
series filed Comedy, Action, Horror (through the **Library sheet**'s Genres
cell or the seed):

1. In Settings, Display, see _First genre only_ off, between _Show video
   quality_ and _Start on_; turn it on; no snackbar.
2. Back on the Movies home, the film sits in the Comedy row alone; the Genre
   pill's counts and each _View all_'s count match what opens.
3. Open Comedy; the count line's total equals the first Then pill's _Any_.
   Open a held `/genre/Horror` that no title leads and see the empty state.
4. Search "Horror" on the home and find the film, in its Comedy row.
5. Switch to the Series tab and see the same rule.
6. Restart; the switch holds. Turn it off; every genre a title carries is
   back, exactly as before.

Then the documents: the docblocks of `listGenres`, `createHome`,
`createGenre`, their series twins and `DisplaySection`; the checklist's step
63 entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's six checks passes, and the result is recorded on
      the issue.
- [ ] Every changed unit's docblock describes the new face. CLAUDE.md and
      the README are untouched.
- [ ] The checklist's step 63 entry describes the initiative and stays ⏳.
- [ ] The full suite and the typecheck (`--force`) are green.
