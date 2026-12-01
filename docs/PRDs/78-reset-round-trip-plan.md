# Plan: Reset round trip, every title's art back after a Factory reset

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/735

After a **Factory reset**, linking the Library folders again and importing
their sheets gives back the library as it was, art included. The **Layout
fill** follows every storage change (a **Touched fill**), so a Decision
settled by `pick` and a **Season poster** chosen in review reach their
**Title folder** with no call of their own, and so will any write path added
later. A fill that writes touches its folder's **Library sheet**, and the
**Ordered shutdown** flushes the fill before the sheet. Nothing drawn
changes. The spec is design log 78; the prototype is not amended.

## Running the phases

**Every phase is AFK and runs under `issue-loop`, in order. There is no HITL
phase.** The agent walks phase 4 itself in the shell. Log 78 settled every
decision, so none is left open.

- The phases follow log 78's _Implementation Plan_, with one change: the
  round-trip suite (log 78's step 4) is phase 1's RED, not a phase of its
  own. Written after the fix it would pass from the start and prove nothing;
  written first it fails on today's code (Tidewater comes back bare) and
  passes once the pick fills.
- **Phases 1, 2 and 3 each start from their own RED test** (`tdd`). Phase 2
  needs phase 1's fill to touch anything; phase 3 needs phase 1's `flush`.
- **Every existing test stays green after every phase.** The one-argument
  `(ids) => writer.touch(ids)` listeners and their suites keep working
  unchanged. `createEnrichment`, `createImporter`, `fillLayout` and the
  routes gain no code: their explicit fills and `↓` lines stay as they are.
- The glossary's terms (**Reset round trip**, **Touched fill**, **Library
  change**, the updated **Layout fill** and **Ordered shutdown**) were
  written in the grill-me. The checklist's step 60 row stays 🔜 until the
  refactor. The README is not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new, none changed. The suite drives the existing
  link, scan, Sync, `pick` and `POST /reset` through the composed router.
- **Schema**: no migration. The **Sheet columns** stay 22; no resume point
  and no settings are written out.
- **Dependencies**: none new. No new unit.
- **The Library change**: `ChangeListener` is
  `(folderIds: string[], titleIds: string[]) => void`; `Changes.touch`
  takes `titleIds` as an optional second argument (default none). A touch
  with no folder still tells no one.
  - `onTitle`, `onCreated` and `beforeTitle` name the title; `onEpisode` and
    `onCrossing`'s episode kind name the series (a new `selectEpisodeSeries`
    read beside `selectEpisodeFolder`); `setSourceFolder` names its title;
    `markScanned` names none.
  - No art-only signal and no filter: every write's titles are filled.
- **The Touched fill**: `LayoutFill` gains `touch(titleIds)` and `flush()`
  beside `fill(titleId)`. `LAYOUT_FILL_DELAY_MS` is 3000, the sheet's own
  delay, restarted on every touch. Each noted title is filled once, in turn,
  behind any fill in flight; its outcome's lines are dropped.
- **The sheet touch**: `LayoutFillDeps` gains
  `librarySheet: Pick<LibrarySheet, 'touch'>`. A fill, explicit or touched,
  touches `[source.folderId]` only when its outcome wrote a file.
- **The shutdown order**: server closes, then `layoutFill.flush()`, then
  `librarySheet.flush()`.
- **The fill only adds.** A file already in a slot is never replaced
  (step 62, **Replaced art**). A **Frame still** is never written out.
- **Not built**: a repair in the app, a **Layout sweep** on start, logging a
  Touched fill, step 61's Playwright specs.

---

## Phase 1: The pick fills

**User stories**: 1, 2, 3, 4, 5, 6, 7, 11, 12, 13, 14, 17, 18, 19, 20, 21,
22, 23, 24, 26, 27, 28, 29, 30, 33, 34, 35, 36, 37

### What to build

The RED first: `routes.resetRoundTrip.test.ts` drives the router as the app
composes it over the fixture's Die Hard and Tidewater, copied into a
sandboxed Library folder, with a real `Media`, the Library sheet writer and
the Layout fill wired to `onChange` as `main.ts` wires them. `fakeTmdb`
answers Die Hard Confident and Tidewater with several possible matches. It
links the folder, scans, Syncs, picks Tidewater's Decision, flushes, and
snapshots the library; then `POST /reset`, links and scans again, and
expects the snapshot back, art included, with Tidewater's Title folder
holding `Images/poster.jpg`, its Season poster and its Stills. On today's
code Tidewater comes back bare.

Then the fix: every storage write names the titles it touched as the
listener's second argument, `LayoutFill` notes them and fills each once
3 seconds after the last touch, and `main.ts` wires one listener touching
both the sheet (folders) and the fill (titles). A save answers before its
Touched fill runs. A title with no Library folder, an unreachable one or a
deleted one fills nothing and fails no write. During a Sync the debounce
waits until the run quiets, so the loop's own fill keeps its `↓` lines.
`idleLayoutFill` gains a `touch` and a `flush` that do nothing.

### Acceptance criteria

- [ ] `routes.resetRoundTrip.test.ts` fails on today's code and passes after
      this phase: the library after the reset equals the snapshot, and
      Tidewater's folder holds its poster, Season poster and Stills. Die
      Hard's Frame still comes back from the video, not the sheet.
- [ ] `changes.test.ts` proves each write's title ids: `onTitle` and
      `onCreated` name the title, `onEpisode` and an episode's Status
      crossing name the series, `beforeTitle` names the deleted title, a
      touch with no folder tells no one, and a one-argument listener still
      hears the folders.
- [ ] `LibraryStorage`'s suite proves `setSourceFolder` names its title.
- [ ] `createLayoutFill.test.ts`, under fake timers: `touch` fills nothing
      before `LAYOUT_FILL_DELAY_MS` and then fills the noted titles; a second
      touch restarts the delay and a title touched twice is filled once;
      `flush` fills every pending title now and settles once they are
      filled; a touched fill waits behind a fill in flight; a title with no
      reachable Source folder fills nothing and does not throw.
- [ ] `idleLayoutFill.test.ts` proves `touch` and `flush` do nothing.
- [ ] A Sync's and a Folder scan's logs still carry their `↓` lines.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 2: The sheet sees it

**User stories**: 8, 9, 10

### What to build

A fill that writes a file touches its Library folder's sheet, so the sheet
reads the filled folder and its **Path cells** are never left blank by
timing. After a pick, with no other edit, the sheet's Poster cell names
`Images/poster.jpg`. A fill that writes nothing touches nothing, so the fill
and the sheet never trigger each other. A run's review that holds the sheet
still holds it, because `touch` only notes the folder. `main.ts` creates the
sheet before the fill and passes it in.

### Acceptance criteria

- [ ] `createLayoutFill.test.ts`: a fill that writes, explicit or touched,
      touches its folder's sheet once; a fill that writes nothing touches no
      sheet.
- [ ] The round-trip suite reads the sheet after the pick and its flushes:
      Tidewater's Poster cell names `Images/poster.jpg`.
- [ ] A sheet held by a run's review is not rewritten by the fill's touch
      until the hold is released.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: The shutdown

**User stories**: 15, 16

### What to build

`ShutdownWorld` gains `layoutFill: { flush(): Promise<void> }`. The Ordered
shutdown closes the server, flushes the Layout fill, then flushes the sheet,
so a pending fill and the sheet touch it makes are both written in the same
shutdown. Quitting within 3 seconds of a pick still fills the folder and
writes the sheet naming the files just filled. `main.ts` passes the fill to
the shutdown.

### Acceptance criteria

- [ ] `orderedShutdown.test.ts`: the Layout fill is flushed after the
      server closes and before the sheet.
- [ ] A shutdown right after a touch fills the title and writes its sheet
      with the filled Path cells, with no timer advanced.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Walk it live, then the documents

**User stories**: 25, 31, 32, and all the others checked live

### What to build

The acceptance walk in the shell (`npm run electron:dev`), done by the agent,
followed by the documents. The walk:

1. On the dev library, Sync with one title left in review, pick its match,
   and within a few seconds read its `Images/`, `Season NN/Images/` and
   `Stills/` and the sheet's Poster cell.
2. Pick another and quit at once: on the next start the folder and the sheet
   hold its art.
3. Factory reset, link the Library folders again and import their sheets:
   every title comes back with its art, ratings, hearts and Status.
4. A heart and a rating save as quickly as ever.
5. The repair: on the maintainer's library, one Sync of every title, then
   read the `Images/` folders of Guardians of the Galaxy, Mr. Robot and The
   Boys and the Poster cells of their sheets.

A Season poster re-chosen after the fill wrote TMDB's first leaves the first
in place; the walk notes it as step 62's, not a failure.

Then the documents: the docblocks of `createLayoutFill`, `changes`,
`LibraryStorage.onChange`, `orderedShutdown` and `main.ts`'s wiring; the
release checklist's repair note (one Sync of every title); the checklist's
step 60 entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's five checks passes in the shell, and the repair's
      result for the three titles is recorded on the issue.
- [ ] Every changed unit's docblock describes the new face; the release
      checklist carries the repair note. The README and the handoff are
      untouched.
- [ ] The checklist's step 60 entry describes the initiative and stays 🔜.
- [ ] The full suite and the typecheck (`--force`) are green.

## Phase 5: In progress comes back

**User stories**: 29

Added after the walk (issue 739): log 78 Q9, amended.

### What to build

The **Sheet resume point**. The RED first: the round-trip suite's original
library holds an In progress film and an In progress episode (a resume
position written before the snapshot); after the reset each comes back
In progress with a resume position of 1 second and no `last_watched_at`,
where today's code brings it back Unwatched. Then the fix: the **Sheet
reader** reads a Status cell of `in progress` (case folded) as
`inProgress: true` beside `watched`, which is unchanged; every import path
that carries a row's Watched carries it as a resume position of 1 second,
not watched: a new film, a new episode, a film added from a folder pick
with a row, and a held title's sheet fill, there only when the held one is
Unwatched with no resume position. The Sheet writer and its columns are
untouched.

### Acceptance criteria

- [ ] The round-trip suite fails on today's code and passes after: an
      In progress film and episode come back In progress, at 1 second, with
      no `last_watched_at`.
- [ ] `readSheet`'s suite: `In progress` reads as `inProgress: true` and
      not watched; `Watched` and `Unwatched` read as before.
- [ ] The importer's suites: each path that carries Watched carries the
      Sheet resume point; a held title that is Watched or already has a
      resume position keeps it.
- [ ] The walk's step 3 run again on the sandbox (by the loop's driver,
      after GREEN): Status comes back.
- [ ] The full suite and the typecheck (`--force`) are green.
