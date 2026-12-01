# Refactor plan: Reset round trip, the Touched fill spelled like the sheet writer, the house's spelling in the new suites, and the docs that close step 60

> Source initiative: `reset-round-trip`, issue 735 (step 60).
> Shipped by issues 736 (a write's titles get a Touched fill), 737 (a fill
> that writes touches its sheet), 738 (the shutdown flushes the fill
> first), 739 (the walk, the docblocks and the repair note) and 740 (In
> progress comes back), `c3650eb2` to `b3aa52fc`.
> Design log: `docs/design-logs/78-reset-round-trip.md`.
> PRD: `docs/PRDs/78-reset-round-trip.md` (735). Plan:
> `docs/PRDs/78-reset-round-trip-plan.md`.
> Handoff: none amended (log 78).
> This is the initiative's closing round. It ticks **Reset round trip** and
> closes 735. Filed as issue #741.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`reset-round-trip` shipped every phase of its plan. Every storage write
names the titles it touched (the **Library change**), `LayoutFill.touch`
fills each `LAYOUT_FILL_DELAY_MS` after the last touch (the **Touched
fill**), a fill that writes touches its folder's **Library sheet**, and the
**Ordered shutdown** flushes the fill before the sheet. Phase 5, added after
the walk found it, brings an In progress title back as the **Sheet resume
point**. The walk (739, 740) passed steps 1 to 4 on a sandbox copy of the
fixture against real TMDB; step 5, the repair, moved to the release smoke
on the installed app.

At `b3aa52fc` the full suite has **13518 tests passing across 965 files**
(one skipped), and `tsc -b --force` is clean. `eslint` over every code file
the initiative touched reports **0 errors and 20 warnings**: 19 are older
than this initiative (16 unused `root`s in `routes.import.test.ts`, 2
non-null assertions in `routes.clearDetails.test.ts`, 1 unused variable in
`routes.exportSeries.test.ts`), and **one is new**, in `changes.test.ts`.

The design held: log 78's units are the ones that changed, and no domain's
logic moved. What is left is that the Touched fill does not read like the
sheet writer it was modelled on, a few docblocks the build left stale or
ragged, the house's spelling in the new suites, and the documents a closing
round always writes. Every finding below was checked against the code at
`b3aa52fc`.

### 1. The Touched fill does not read like the sheet writer

Log 78 Q5 put the Touched fill in `createLayoutFill` _"the way the Library
sheet writer owns its own debounce"_, and the two debounces behave the
same, but they are spelled two ways:

- **The names differ for the same parts.** The sheet writer has
  `writeOne(folderId)`, `writePending()` and a `writing` promise; the fill
  has `fillNow(titleId)`, `drain()` and a `tail` promise. A reader moving
  between the two files learns the shape twice.
- **The timer differs.** The sheet writer holds
  `ReturnType<typeof setTimeout> | undefined` and calls `clearTimeout`
  unconditionally; the fill holds `| null` and guards each clear with
  `if (timer !== null)`.
- **A swallowed failure differs.** The sheet writer writes
  `await writeOne(folderId).catch(() => undefined)`; the fill wraps its call
  in `try { … } catch { /* comment */ }`.
- **The delay is "the sheet's own" by comment only.**
  `LAYOUT_FILL_DELAY_MS = 3000` sits beside a docblock calling it the
  sheet's own, while `LIBRARY_SHEET_DELAY_MS` is already exported from the
  module the fill imports its sheet type from. Change one and the comment
  lies.

### 2. Stale or ragged docblocks in shipping code

- **`LayoutFill`'s interface docblock still reads \_The **Layout fill** a
  save runs.\_**, though since 736 it also runs as the Touched fill after
  every Library change.
- **`createLayoutFill`'s docblock joins two sentences with a comma**
  (_"Run explicitly by a save, or as the **Touched fill** after a **Library
  change**, every fill waits its turn behind the one in flight."_).
- **`idleLayoutFill`'s docblock** says only that every title answers no
  file and no line; it never says a touch is let go and a flush settles at
  once, as `idleLibrarySheet`'s does for its own two.
- **The Sheet reader's no-list** still says `In progress` reads as not
  watched, and nothing beside it says the same cell is read a second time
  as `inProgress`; `WATCHED`'s docblock points at the no-list for it.
- **Five comment lines run past 80 columns**: `LAYOUT_FILL_DELAY_MS`'s
  docblock (81), `Changes.onTitle`'s (81) and `Changes.onEpisode`'s (82),
  `ShutdownWorld.layoutFill`'s (81), and `NewEpisode.resumePositionSeconds`'s
  (82).
- **`insertEpisode`'s `VALUES` list is one 103-column line** after 740 added
  `@resume_position_seconds`, where its column list above was rewrapped by
  hand into three lines of the same shape. Prettier leaves SQL strings
  alone, so it stays ragged until someone wraps it.

### 3. The new suites' spelling

- **`changes.test.ts` lists `'E:\Movies'`**, which JavaScript reads as
  `E:Movies` (`\M` is no escape): the one new lint warning
  (`no-useless-escape`). The suite's own `world()` spells it `'E:\\Movies'`.
  The test passes either way, since nothing reads the path, but it is not
  the path it means.
- **`readSheet.inProgress.test.ts`'s `describe` title uses the em dash**
  (`readSheet — the Sheet resume point`), where every other `readSheet`
  suite writes `readSheet: …` and the repo adds no new em dash.
- **`orderedShutdown.test.ts`'s new block is headed `Issue #738:`**, where
  the house's header since log 71 is `78, Reset round trip, Phase 3 (issue
#738):`. (The file's own older `Issue #217 —` header and its `2b`, `3b`
  numbering are its moment's; the numbering is kept.)
- **`createLayoutFill.test.ts`'s header names
  `createLayoutFill({ storage, media })`**, the shape before 737 added the
  sheet.
- **Three suite comments run past 80 columns that this initiative wrote**:
  `createImporter.sheetFields.test.ts`'s header line (107, 740's sentence
  appended without rewrapping), and `createLayoutFill.test.ts`'s
  `Waits \`ms\` of real time…`(83) and`Ronin, linked in its Title folder…`
  (93) helpers. The 82-column helper docblocks the new suites copied
  verbatim from the importer's (_The snapshot once the run has reached
  review…_, _A file's content by its stored path…_) match their 40-odd
  siblings and stay.

### 4. The documents

- **The release checklist has no step for this initiative**, where each
  initiative that changes what the installed app keeps added one (prior
  art: _Whole add_, _Instant posters_). Log 78's walk moved its step 5, the
  repair on the family's library, to the release smoke, but only a
  maintainer note says so, and nothing walks the round trip itself on the
  installed app. The note also sits apart from the list below it, a blank
  line where the other bullets have none.
- **The build has no journal entry**, and the feature checklist's row reads
  ⏳ Planned with step 60 still in full, its _Grilled_ bullet saying _no
  resume point_, which phase 5 overturned.

The README is untouched: no top-level folder or rule changes. CLAUDE.md's
boundary on writers into a Library folder still holds (the Layout fill only
adds) and stays as written. The glossary already carries log 78's section,
the Sheet resume point included.

## Solution

One round in three groups, each commit leaving the suite green and the
typecheck clean:

1. **The Touched fill spelled like the sheet writer**: its parts named
   after the writer's, its timer and its swallowed failure written the same
   way, its delay the sheet's by construction. No behaviour changes.
2. **The docblocks and the suites' spelling**: the stale and ragged
   docblocks put right, the `insertEpisode` list wrapped, the path the test
   means, and the house's header and title in the new suites.
3. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and ticks that close step 60 and issue 735.

## Commits

Every commit is `refactor:` (or `docs:` where it says so), titled
`refactor: [reset-round-trip] issue #741 <description>`. Each runs the
suites of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is added, removed or weakened, and none changes
its claim: a `describe` title, a comment and a string no assertion reads
are not a claim.

### Group 1: the Touched fill spelled like the sheet writer

1. **The fill's parts take the sheet writer's names.** Inside
   `createLayoutFill`, `fillNow` becomes `fillOne` (the writer's
   `writeOne`), `drain` becomes `fillPending` (`writePending`), and `tail`
   becomes `filling` (`writing`); each keeps a one-line docblock in the
   writer's voice (_Take every pending title and queue its fill behind any
   in flight._). The `inTurn` helper stays: the explicit `fill` queues
   through it too, which the writer has no counterpart for. The exported
   face (`fill`, `touch`, `flush`) and every behaviour are unchanged:
   `createLayoutFill.test.ts`, `orderedShutdown.test.ts` and the round-trip
   suite pass as they are.

2. **The fill's timer and swallowed failure written as the writer's.** The
   timer is `ReturnType<typeof setTimeout> | undefined`, cleared
   unconditionally, and set back to `undefined` when it fires; the touched
   loop calls `await fillOne(titleId).catch(() => undefined)`, its comment
   moved above the loop (_a title the fill cannot reach fills nothing and
   fails no write_). `touch` still returns at once for no titles, so a
   write that names none (a scan stamp) never restarts the delay; that line
   gains a comment saying so, since the writer has no such guard. The same
   suites pass unchanged.

3. **The fill's delay is the sheet's by construction.**
   `LAYOUT_FILL_DELAY_MS` is `LIBRARY_SHEET_DELAY_MS`, imported from
   `createLibrarySheet` beside the type the fill already takes from it; its
   docblock, rewrapped to 80 columns, says so. The suite's _waits the
   sheet's own delay, 3000 ms_ still reads 3000.

### Group 2: the docblocks and the suites' spelling

4. **The shipping docblocks say what is built.** `LayoutFill`'s interface
   reads _The **Layout fill**: run after a save, and as the **Touched
   fill** after a **Library change**._; `createLayoutFill`'s comma splice
   becomes two sentences; `idleLayoutFill` adds _a touch is let go and a
   flush settles at once_, `idleLibrarySheet`'s words; the Sheet reader's
   no-list says _`in progress` is read again as `inProgress`, the **Sheet
   resume point**_. `Changes.onTitle`, `Changes.onEpisode`,
   `ShutdownWorld.layoutFill` and `NewEpisode.resumePositionSeconds` are
   rewrapped to 80 columns, no word changed.

5. **`insertEpisode`'s `VALUES` wrapped like its columns.** The one
   103-column line becomes two, each placeholder under its column, so the
   `VALUES` list has the column list's three-line shape. The SQL is the
   same string bar whitespace; the series write's suites and the
   round-trip suite pass.

6. **The path the test means.** `changes.test.ts`'s `changesOverWorld`
   lists `'E:\\Movies'`, as `world()` does. The lint warning goes; the test
   reads which listener heard what, never the path, and passes unchanged.

7. **The new suites in the house's spelling.** `readSheet.inProgress`'s
   `describe` reads `readSheet: the Sheet resume point`;
   `orderedShutdown.test.ts`'s new block is headed `78, Reset round trip,
Phase 3 (issue #738): quitting within the fill's delay of a pick.`;
   `createLayoutFill.test.ts`'s header names
   `createLayoutFill({ storage, media, librarySheet })` and says the
   Touched fill's phase follows below; the three over-wide comments
   (`createImporter.sheetFields.test.ts`'s header line and
   `createLayoutFill.test.ts`'s two helpers) are rewrapped. Only lines this
   initiative wrote change; every test runs under its title and passes.

### Group 3: the documents

8. **`docs:` the release checklist knows the Reset round trip.** One step
   after _Instant posters_ in _Play_, on the installed app over the family's
   library: one Sync of every title, then every title settled by a pick in
   its review has `Images/` in its Title folder (Guardians of the Galaxy,
   Mr. Robot and The Boys first among them) and its sheet's Poster cell
   names it; heart a film and mark one In progress; Factory reset, link the
   Library folders again and import: every title comes back with its art,
   ratings and hearts, the In progress one in Continue watching at its
   start. The maintainer note loses its stray blank line, so the list reads
   as one, and points at the new step.

9. **`docs:` the build's journal entry.** _2026-12-01: Reset round trip,
   the build (issues 736 to 740)_, placed before this round's: what each
   slice shipped; the walk as 739's and 740's comments record it (steps 1,
   2 and 4 passed; step 3 found In progress coming back Unwatched, which
   amended log 78 Q9 and became 740, then passed; step 5 could not run on
   the dev database, whose Source folders predate the move into `Movies\`
   and `Series\`, and moved to the release smoke); and the judgement calls a
   later session needs: the explicit fills and their `↓` lines stay beside
   the Touched fill, the fill only adds so a re-chosen Season poster is
   step 62's, `originalTitle` comes back null because it is no Sheet
   column, and a film takes its resume point through `updateMovie` while
   an episode needed its own `setEpisodeResumePoint`, having no general
   write path. Its counts are this plan's at `b3aa52fc`.

10. **`docs:` step 60 is done.** The feature checklist's row reads ✅ Done;
    step 60 becomes one line and a link, as step 59 is (_60. ✅ **Reset
    round trip**: after a Factory reset, linking the Library folders again
    and importing their sheets gives back the library as it was, art and
    In progress included ([log 78](design-logs/78-reset-round-trip.md))._),
    and its bullets go, their substance kept in the journal. The dev
    journal gains this round's entry: counts before and after, what each
    group changed, and the follow-ups below. The commit's body closes 735.

## Decision Document

- **One shape for a debounce in this codebase.** The Touched fill and the
  Library sheet writer are the two debounced followers of the Library
  change; they name their parts alike (`…One`, `…Pending`, a promise named
  for what it does), hold their timer alike and swallow a failure alike.
  Where they differ in behaviour they keep it, with a comment: the fill
  queues explicit fills through `inTurn` and ignores a touch naming no
  title; the sheet holds and releases folders.
- **The fill's delay is the sheet's, by import.** Log 78 Q5 chose the
  sheet's own delay; the constant now says so in code. The fill importing a
  value from `createLibrarySheet` stays inside `import-export/`, the domain
  both live in.
- **A docblock says what is built**, and a comment line fits 80 columns.
  SQL inside a template string is wrapped by hand, since Prettier will not.
- **A suite's header is `<log>, <Initiative>, Phase <n> (issue #<n>):`**,
  a `describe` title is `<unit>: <what>`. No new em dash. Only this
  initiative's own lines are respelled; an older file's own numbering
  (`orderedShutdown`'s `2b`, `3b`) and older headers stay.
- **A test string is what it means**, even where no assertion reads it:
  `'E:\\Movies'`, not `'E:\Movies'`.
- **Behaviour changes go to their own issue.** Nothing in this round
  changes what is filled, when, or what the sheet or the database holds.
- **Unchanged, as settled by log 78 or as built:** `ChangeListener`'s two
  arguments and `Changes.touch`'s optional second; which writes name which
  titles, `selectEpisodeSeries` and `seriesOfEpisode`; `LayoutFill`'s
  face, `touch`, `flush` and `fill`; the sheet touch only on a write;
  `main.ts`'s one listener; the shutdown's order; the Sheet resume point,
  its constant, `marksResumePoint`, `SheetRow.inProgress` and
  `SheetFill.inProgress`; a film's resume point through `updateMovie` and
  an episode's through `setEpisodeResumePoint`; the importer's three
  spread sites, each mirroring the `watched` line beside it; the explicit
  fills and their `↓` lines; the glossary; CLAUDE.md; the README; the
  prototype.
- **No route, no wire, no schema, no visible change.**

## Testing Decisions

- A good test drives a unit through its public face and checks what comes
  out: the files in a Title folder, the cells of a sheet read back, the
  order a shutdown flushes in, the Status a title derives after a reset. It
  never checks what a private helper is called or how a comment is
  spelled.
- **Group 1 is guarded by the suites the build wrote.**
  `createLayoutFill.test.ts` (the Touched fill under fake timers: the
  delay, its restart, one fill per title, `flush`, waiting behind a fill
  in flight, an unreachable title; the sheet touch only on a write, a held
  sheet), `orderedShutdown.test.ts` (a quit right after a touch) and
  `routes.resetRoundTrip.test.ts` (the whole trip through the router) pass
  unchanged after each of commits 1 to 3. They read only the exported
  face, so a rename inside cannot break them, and a slip in the timer or
  the queue would.
- **No test changes its claim.** Commits 4 to 7 change comments, a
  `describe` title, a header, whitespace inside one SQL string and one
  test string no assertion reads; the suites they touch (`changes`,
  `readSheet.inProgress`, `orderedShutdown`, `createLayoutFill`,
  `createImporter.sheetFields`, the series write's, `idleLayoutFill`) run
  and pass with the same tests and assertions. Prior art: instant posters'
  groups 1 and 2, poster pick's group 1.
- **Commit 6's extra check** is the lint itself: `eslint` over the
  initiative's files reports the 19 older warnings and no new one.
- **Group 3 touches no shipping code.** The full suite and
  `tsc -b --force` close each group.
- **No walk.** Nothing drawn, fetched or stored changes; 739's and 740's
  walks stand. The release checklist's new step is the next release's to
  run, and it is where the repair is proved on the family's library.

## Out of Scope

- **One Layout fill per composed router in the route suites.** 74
  route suites build two `createLayoutFill`s (one for the enrichment, one
  for the router) where `main.ts` builds one; since 737 each spells
  `librarySheet: idleLibrarySheet()` twice. It is older than this
  initiative and harmless while no suite wires the fill to `onChange`, but
  a shared composition helper for the route suites is a sweep of its own;
  the journal names it as a follow-up.
- **The 19 older lint warnings** in `routes.import`, `routes.clearDetails`
  and `routes.exportSeries`.
- **A dedicated film mutator for the Sheet resume point.** `updateMovie`
  is the film's general write path and stamps nothing it is not given;
  adding `setResumePoint` would widen `LibraryStorage` for one caller.
- **A helper for the importer's three `resumePositionSeconds` spreads**:
  each mirrors the `watched` spelling on the line above it, which is not
  extracted either.
- **The older em dashes and headers** around this initiative's lines
  (`orderedShutdown`'s `Issue #217 —`, `setEpisodeWatched`'s docblock): the
  maintainer's repo-wide pass.
- **Everything log 78 put out of scope**: replacing a held file (step 62,
  **Replaced art**), a resume column or settings in the sheet, a repair in
  the app or a **Layout sweep** on start, step 61's Playwright specs,
  logging a Touched fill.

## Further Notes

- Group 1's commits run in order (2 edits the lines 1 renames). Group 2's
  commits are independent of each other and of group 1, except that
  commit 4's `createLayoutFill` docblock lands after group 1. Group 3 comes
  last, since commit 10 records this round's counts.
- **Follow-ups for the journal**: a shared composition for the route
  suites' Layout fill; the repair and the round trip on the installed app,
  the release checklist's new step, run at the next release; step 62,
  **Replaced art**, still planned.
- Ten commits; the build was a signal widened, a debounce, two lines of
  shutdown and a sheet cell read twice, and the round is that debounce
  spelled like its sibling, the docblocks and suite spellings the build
  left, and the documents a closing round always writes.
