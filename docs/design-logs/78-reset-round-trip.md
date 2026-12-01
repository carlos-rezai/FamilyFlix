# 78: Reset round trip

> **Initiative:** `reset-round-trip`
> **PRD:** none yet; step 60 of the build order
> **Handoff:** none amended; nothing drawn changes

This log is the `grill-me` session for step 60 of the build order, **Reset
round trip**, held against the code as it stood on 2026-12-01 (`a4030a30`).
It is an immutable snapshot of that moment. The session ran alone, and the
maintainer approved every recommendation in advance, asking that the
codebase stay consistent with its naming, code conventions, patterns and
architecture.

## Background

Testing v0.2.x on 2026-11-29, a **Factory reset** followed by linking the
Library folders again and importing their `_meta/familyflix-library.csv`
gave back every title, but Guardians of the Galaxy, Mr. Robot and The Boys
came back without art. Each had been settled in a Sync's review, and none
had an `Images/` folder: the art lived only in the **Managed media
directory**, which the reset empties. The step's plan read the cause off the
code; this session checked every write that changes a title's held art:

| Write                                       | Where                                  | Runs the **Layout fill**?                            |
| ------------------------------------------- | -------------------------------------- | ---------------------------------------------------- |
| A Sync's title, Confident or in conflict    | `createEnrichment`'s loop, `fillTitle` | ✅ after each title, logged as `↓` lines             |
| A Decision settled by `pick`                | `createEnrichment.pick`                | ❌ writes poster, backdrop, seasons, stills; no fill |
| A **Field conflict** settled by `apply`     | `createEnrichment.apply`               | ❌ (its images were stored by the loop, filled then) |
| A **Season poster** chosen in review        | `createEnrichment.chooseSeasonPoster`  | ❌                                                   |
| A Folder scan's title, a Sheet fill         | `createImporter`, `fillTitleFolder`    | ✅                                                   |
| The **Movie form**, the series add and edit | `routes/index.ts`, `fillAfterSave`     | ✅                                                   |

The Sync's loop fills a title right after looking it up, so an unsettled
title is filled while it holds no art, and nothing fills it again once a
pick writes its art. Every one of these writes already goes through
`LibraryStorage`'s `Changes` (`onTitle`, `onEpisode`, `onCreated`), which
tells its listeners the **Library folders** touched; `main.ts` wires the
one listener, the **Library sheet writer**. The sheet's **Path cells** come
from the **Layout read** of each Title folder, so a late fill also leaves
the sheet's Poster cell blank until another change rewrites it.

The **Round trip** (log 59, `createImporter.roundTrip.test.ts`) already
proves a library written to its sheet and folders comes back whole; what it
never covered is the path from a Sync's review to the folder.

## Problem

After a Factory reset, linking the Library folders again and importing their
sheets must give back the library as it was, art included: every write that
changes what a title holds must reach its **Title folder**, not only the
writes that remember to call the fill.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `reset-round-trip`, step 60, log 78: the
   fill driven off storage changes (Q2 to Q5), its sheet touch (Q6), the
   shutdown (Q7) and the suite (Q11). ❌ Folding in step 61's Playwright
   specs: they need their own harness grilled, and the server suite proves
   the fix without them.

2. **Fix `pick` alone, or every write?** ✅ **Every write, off the storage
   change.** `pick` is the first path found, `chooseSeasonPoster` a second;
   a call added to each would leave the next write path to forget it again.
   The Layout fill follows `LibraryStorage.onChange`, the signal that already
   rewrites the Library sheet. ❌ A `fillTitle` call in `pick` and
   `chooseSeasonPoster`: two more call sites of a rule every write must keep.

### The change signal

3. **How does a change name its titles?** ✅ **A second argument on the
   listener**, the **Library change** now folders and titles: `ChangeListener` becomes
   `(folderIds: string[], titleIds: string[]) => void`, and `Changes.touch`
   takes `titleIds` as an optional second argument (default none). `onTitle`
   and `onCreated` pass the title, `onEpisode` and `onCrossing`'s episode the
   series (a new `selectEpisodeSeries` read beside `selectEpisodeFolder`),
   `setSourceFolder` the title (a title gaining a Source folder is one the
   fill can now reach). `beforeTitle` (a delete, a clear's read-first) passes
   the title too; a deleted one fills nothing. `markScanned` passes none. A
   write that touches no folder still tells no one: a title with no Library
   folder has no Title folder to fill. ❌ A listener taking one
   `{ folderIds, titleIds }` object: every existing wiring and suite (`(ids)
=> writer.touch(ids)`) changes for no reader's gain. ❌ A second,
   art-only signal (`onArtChange`): it needs its own list of which writes are
   art, the list `pick` fell out of.

4. **Is a fill after a heart or a rating too much?** ✅ **No, it stays.** A
   write that changes no art fills nothing: `fillLayout` reads the Title
   folder's places and writes only into an empty slot, a few `readdir`s per
   title, debounced (Q5). Filtering to art writes is the list Q3 rejected.

### Who runs it

5. **Where does the change-driven fill live?** ✅ **In `createLayoutFill`**,
   the way the Library sheet writer owns its own debounce: `LayoutFill`
   gains `touch(titleIds)` and `flush()`, beside `fill(titleId)`: the
   **Touched fill**. A touch
   notes the titles; `LAYOUT_FILL_DELAY_MS` (3000, the sheet's own delay)
   after the last touch, each noted title is filled in turn behind any fill
   in flight, its outcome's lines dropped (no run log is open to take them).
   `main.ts` wires it beside the sheet:

   ```ts
   // server/src/main.ts
   storage.onChange((folderIds, titleIds) => {
     librarySheet.touch(folderIds);
     layoutFill.touch(titleIds);
   });
   ```

   ```ts
   // server/src/import-export/createLayoutFill/createLayoutFill.ts
   export interface LayoutFill {
     /** Fill one title's **Title folder** from what the library holds of it. */
     fill(titleId: string): Promise<LayoutFillOutcome>;
     /** Note the titles a write touched; their fills follow later. */
     touch(titleIds: readonly string[]): void;
     /** Fill every pending title now, settling once they are filled. */
     flush(): Promise<void>;
   }
   ```

   The explicit fills stay: a Sync's, a scan's and a save's `fill` still log
   their `↓` lines, and the touched fill that follows finds every slot
   filled. The debounce restarts on every touch, so during a Sync, whose
   writes touch continuously, the touched fill waits until the run quiets
   and the loop's own fill has logged. ❌ A new unit (`createLayoutFollow`):
   two units over one rule, the way the sheet writer is one. ❌ No debounce:
   a touched fill would race the loop's own and take its `↓` lines. ❌
   Dropping the explicit fills: the Sync and scan logs lose the lines log 58
   gave them.

### The sheet and the shutdown

6. **How does the sheet see a late fill?** ✅ **A fill that writes a file
   touches its Library folder's sheet**: `LayoutFillDeps` gains
   `librarySheet: Pick<LibrarySheet, 'touch'>`, and `fill`, explicit or
   touched, calls `librarySheet.touch([source.folderId])` when its outcome
   wrote anything. The sheet then reads the filled folder, so its Path cells
   are never left blank by timing. A fill that writes nothing touches
   nothing, so the two never loop. A run's review holding the sheet holds
   it still: `touch` only notes the folder. ❌ Ordering by delay (a shorter
   fill delay than the sheet's): correct only while every fill is quicker
   than the gap.

7. **What does the Ordered shutdown do?** ✅ **Flush the Layout fill, then
   the sheet**: `ShutdownWorld` gains `layoutFill: { flush(): Promise<void> }`,
   flushed after the server closes and before `librarySheet.flush()`, so a
   fill's sheet touch is written in the same shutdown. ❌ Leaving pending
   fills to the next start: nothing runs them then.

### What comes back

8. **Does a held file replace the one in its slot?** ✅ **No, the fill only
   adds**, as CLAUDE.md's boundary on writers into a Library folder says. A
   **Season poster** re-chosen in a Sync's review, after the loop's fill
   wrote TMDB's first, never reaches the folder, and a reset brings back the
   first. Replacing a file in a household's folder needs a record of which
   files FamilyFlix wrote and has not since been changed; that is its own
   step (62, **Replaced art**), grilled before it is built. ❌ Replacing in
   this step: it breaks a boundary this step was not asked to move.

9. **What else must come back?** ✅ **What the Library sheet carries, as it
   carries it**: titles, fields, ratings, TMDB ratings and ids, hearts,
   Status, Quality, subtitles, posters, backdrops, Season posters and
   `tmdb`/`picked` Stills. A **Frame still** is never written out; the
   **Frame fill** takes it again from the video after the import. ❌ A resume
   point column: the **Sheet columns** stay 22, and an In progress title
   coming back In progress is the sheet's promise. ❌ Settings: a Factory
   reset erases them by design (log 37).

   **Amended after the walk (issue 739).** The promise did not hold: the
   **Sheet reader** put `In progress` on its no-list and the importer started
   such a row unwatched, since a Status is derived from a resume position the
   sheet has no column for. The round-trip snapshot held no In progress
   title, so it never saw this. Settled in a short grill:
   - ✅ **The Sheet resume point**: a Status cell reading `In progress`
     imports as a resume position of 1 second, not watched, so the title
     derives In progress, sits in Continue watching and plays from the
     start. ❌ Unwatched (the household loses its place in a half-seen
     show); ❌ a resume column (as above).
   - ✅ **No invented date**: `last_watched_at` stays `null`, so the title
     sits at the end of Continue watching, which sorts `null` last.
   - ✅ **Every path that carries Watched from a row** carries it: a new
     film, a new episode, a film added from a folder pick with a row, and a
     held title's sheet fill, there only when the held one is Unwatched with
     no resume position (the fill only adds).
   - ✅ **The Sheet reader** reads `in progress` (case folded) as
     `inProgress: true` beside `watched`, which is unchanged; the Sheet
     writer and its columns are untouched.
   - ✅ **The proof**: the round-trip snapshot holds an In progress film and
     episode, each with the Sheet resume point after the reset; the walk's
     step 3 run again.

10. **How is a library already hit repaired?** ✅ **One Sync of every
    title**: the loop runs `fillTitle` for every title in its scope,
    settled or not, and each holds its art; once Q2 ships, a Decision
    settled in that Sync's review fills too. The release notes say so. ❌
    An offered repair in the app, or a **Layout sweep** on every start: a
    start sweep would put back, at every launch, art the household took out
    of a Title folder on purpose.

### The proof

11. **What proves it?** ✅ **`routes.resetRoundTrip.test.ts`**, through the
    real router as the app composes it: the fixture's Die Hard and Tidewater
    copied into a sandboxed Library folder, a real `Media`, the Library
    sheet writer and the Layout fill wired to `onChange` as `main.ts` wires
    them, `fakeTmdb` answering Die Hard Confident and Tidewater with several
    possible matches. Link the folder, scan, Sync, `pick` Tidewater's
    Decision, flush; snapshot the library; `POST /reset`; link and scan
    again; the library equals the snapshot, art included, and Tidewater's
    Title folder holds `Images/poster.jpg`, its Season poster and its
    Stills. Its RED is today's code: Tidewater comes back bare. Unit suites
    beside it: `changes.test.ts` (each write's title ids),
    `createLayoutFill.test.ts` (touch, debounce, flush, the sheet touch only
    on a write) and `orderedShutdown`'s order. ❌ Only the Playwright spec of
    step 61: it is not built, and the bug lives below the UI.

### Documents

12. **Which documents change?** ✅ This log; the checklist's step 60 entry
    (grilled, its open questions answered) and a planned step 62,
    **Replaced art**; the glossary (a **Reset round trip** section, the
    **Layout fill**, `onChange` and the **Ordered shutdown** updated); the
    docblocks of `createLayoutFill`, `changes`, `orderedShutdown` and
    `main.ts`'s wiring; the release checklist's repair note (Q10) at build.

## Design

### Chosen and rejected

- ✅ The Layout fill follows every storage change; ❌ a fill call per write
  path.
- ✅ Title ids as the listener's second argument; ❌ an object, ❌ an
  art-only signal.
- ✅ `touch` and `flush` on `LayoutFill`, debounced 3000ms; ❌ a new unit,
  ❌ no debounce, ❌ the explicit fills dropped.
- ✅ A fill that writes touches its sheet; ❌ ordering by delay.
- ✅ The Ordered shutdown flushes the fill before the sheet.
- ✅ Add only, a re-chosen Season poster left to step 62; ❌ replacing now.
- ✅ The sheet's columns as they are; ❌ a resume column, ❌ settings.
- ✅ In progress imports as the Sheet resume point (1 second); ❌ Unwatched.
- ✅ Repair by one Sync of every title; ❌ an app repair, ❌ a start sweep.

### The units

| Unit                     | Where                                        | What                                                                |
| ------------------------ | -------------------------------------------- | ------------------------------------------------------------------- |
| `changes` (ch.)          | `server/src/library/changes/`                | `ChangeListener` and `touch` carry title ids                        |
| `LibraryStorage` (ch.)   | `server/src/library/index.ts`                | `setSourceFolder` passes its title; `onChange`'s docblock           |
| `createLayoutFill` (ch.) | `server/src/import-export/createLayoutFill/` | `touch`, `flush`, `LAYOUT_FILL_DELAY_MS`; a write touches the sheet |
| `idleLayoutFill` (ch.)   | `server/src/test-support/idleLayoutFill/`    | `touch` and `flush` that do nothing                                 |
| `orderedShutdown` (ch.)  | `server/src/shell/orderedShutdown/`          | `layoutFill.flush()` before the sheet's                             |
| `main.ts` (ch.)          | `server/src/main.ts`                         | one listener touching both; the sheet passed to the fill            |

Nothing in `createEnrichment`, `createImporter`, `fillLayout` or the routes
changes: their explicit fills stay as they are.

### A pick, end to end

```mermaid
sequenceDiagram
  participant R as Review (pick)
  participant S as LibraryStorage
  participant F as Layout fill
  participant W as Library sheet writer
  R->>S: enrichSeries, setSeasonPoster, stills
  S-->>W: touch(folderIds)
  S-->>F: touch(titleIds)
  Note over F: 3000ms after the last touch
  F->>F: fill(title): Images/, Season NN/Images/, Stills/
  F-->>W: touch(folderId), only when a file was written
  Note over W: 3000ms after the last touch
  W->>W: rewrite _meta/familyflix-library.csv from the Layout read
```

## Implementation Plan

1. **The pick fills.** `Changes` passes title ids, `LayoutFill.touch` and
   `flush` debounce and fill, `main.ts` wires both: a picked Decision's art
   lands in its Title folder with no other call.
2. **The sheet sees it.** A fill that writes touches its folder's sheet: the
   sheet after a pick names `Images/poster.jpg` in its Poster cell.
3. **The shutdown.** The Ordered shutdown flushes the fill, then the sheet.
4. **The round trip.** `routes.resetRoundTrip.test.ts` as Q11 sets it out,
   RED before phase 1 and GREEN after.
5. **Walk it live.** The maintainer's library: one Sync of every title (the
   repair, Q10), the three titles' `Images/` folders read, then the documents
   of Q12. The walk ran on a sandbox copy of the fixture; the repair moved
   to the release smoke on the installed app, since the dev database's
   Source folders predate the library's move into `Movies\` and `Series\`.
6. **In progress comes back.** The **Sheet resume point** (Q9's
   amendment), RED first through the round-trip snapshot.

## Trade-offs

- **Easier:** no write path can again leave a Title folder unfilled, the
  next one included; the fill and the sheet follow the same signal the same
  way; the fix touches no domain's logic, only the wiring under it.
- **Harder:** every sheet-touching write costs a debounced fill, a few
  directory reads per title; a Title folder's files may appear a few
  seconds after the save, not with it; a touched fill logs nowhere, so a
  folder it cannot write is silent until the next logged fill.
- **Kept as is:** the fill only adds (Q8); the Sync and scan fills and their
  `↓` lines; the Sheet columns.
- **Out of scope:** replacing a held file in its slot (step 62); a resume
  point or settings in the sheet; a repair the app offers; step 61's
  Playwright specs.
