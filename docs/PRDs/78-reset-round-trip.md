> **Initiative:** `reset-round-trip`
> **Issue:** #735 (the PRD, step 60)
> **Design log:** `docs/design-logs/78-reset-round-trip.md`
> **Handoff:** none amended; nothing drawn changes.
> **Build order:** step 60, **Reset round trip**. No migration, no new dependency, no new route, no new unit.

## Problem Statement

I tested v0.2.x on 2026-11-29. I ran a **Factory reset**, linked the Library folders again and imported their `_meta/familyflix-library.csv`. Every title came back, but Guardians of the Galaxy, Mr. Robot and The Boys came back with no art. All three had been settled in a Sync's review, and none of them had an `Images/` folder. Their art lived only in the **Managed media directory**, and the reset empties that directory.

The code shows why:

- **The Sync's loop fills a title right after looking it up.** A title left unsettled, with "several possible matches" or "no result", is filled while it holds no art.
- **Nothing fills it again once its art arrives.** A Decision settled by `pick` writes the poster, the backdrop, the Season posters and the Stills, and never runs the **Layout fill**. Neither does a **Season poster** chosen in review (`chooseSeasonPoster`). The Movie form, the series add and edit, a Folder scan and a Sheet fill each remember to call the fill. These two don't.
- **The sheet is left blank too.** The **Library sheet**'s **Path cells** come from the **Layout read** of each **Title folder**. A fill that runs late leaves the Poster cell blank until another change rewrites the sheet.

The rule "every write that changes a title's art must fill its Title folder" is kept today by each call site. The first two write paths that forgot it lost a household's art.

## Solution

**After a Factory reset, linking the Library folders again and importing their sheets gives back the library as it was, art included.**

- **The Layout fill follows every storage change.** `LibraryStorage.onChange` already tells the Library sheet writer which folders a write touched. It now also says which titles it touched, and the Layout fill fills those titles 3 seconds after the last touch: a **Touched fill**. A write path added later can't skip it.
- **The explicit fills stay.** A Sync, a scan and a save still fill straight away and log their `↓` lines. The Touched fill that follows finds every slot already filled.
- **A fill that writes a file touches its folder's sheet**, so the sheet reads the filled folder and its Path cells are never left blank by timing.
- **The Ordered shutdown flushes the Layout fill before the sheet**, so neither a pending fill nor the sheet touch it makes is lost on quit.
- **The fill still only adds.** A file already in a slot is never replaced (step 62, **Replaced art**).
- **A library already hit is repaired by one Sync of every title.** The release notes say so. The app offers no repair of its own.

## User Stories

1. As the maintainer, I want a Factory reset followed by linking the Library folders and importing their sheets to give back every title, so that a reset is never a loss.
2. As the maintainer, I want every title's poster and backdrop back after that round trip, so that the library looks as it did.
3. As the maintainer, I want a series' Season posters and episode Stills back after that round trip, so that a show's detail page is whole again.
4. As the maintainer, I want a title settled by picking a match in a Sync's review to get its art into its Title folder, so that the art survives a reset.
5. As the maintainer, I want a title settled from "no result" by picking a match to get its art into its Title folder too, so that both Decision kinds behave alike.
6. As the maintainer, I want a Season poster chosen in review, where the slot is still empty, to reach its season's `Images/` folder, so that the chosen poster survives a reset.
7. As the maintainer, I want any future write that changes what a title holds to reach its Title folder without its own call to the fill, so that this bug can't come back on a new path.
8. As the maintainer, I want the Library sheet's Poster cell to name `Images/poster.jpg` after a pick fills the folder, so that the sheet and the folder agree.
9. As the maintainer, I want the sheet rewritten after a late fill without any other edit, so that a blank Path cell never depends on timing.
10. As the maintainer, I want a fill that writes nothing to touch no sheet, so that the fill and the sheet never trigger each other endlessly.
11. As the maintainer, I want a Sync's log to keep its `↓` lines for each title it fills, so that a run still shows what it wrote.
12. As the maintainer, I want a Folder scan's log to keep its `↓` lines, so that a scan still shows what it wrote.
13. As the maintainer, I want a Touched fill during a Sync to wait until the run quiets, so that it never takes the loop's own fill and its lines.
14. As the maintainer, I want many writes to one title in quick succession to fill it once, so that a burst of edits costs one fill.
15. As the maintainer, I want quitting the app within 3 seconds of a pick to still fill the folder and write the sheet, so that closing quickly never loses art.
16. As the maintainer, I want the shutdown to fill before it writes the sheet, so that the sheet written on quit names the files just filled.
17. As a parent, I want a heart or a rating saved as quickly as ever, so that the follow-up fill is never noticed.
18. As a parent, I want a save to answer before its Touched fill runs, so that nothing in the UI waits on folder writes.
19. As the maintainer, I want a title with no Library folder to fill nothing and tell no one, so that a managed-only title is untouched.
20. As the maintainer, I want a title whose Library folder is unreachable to fill nothing and not fail the write that touched it, so that an unplugged drive never breaks a save.
21. As the maintainer, I want a deleted title to fill nothing, so that a delete never recreates its folder's files.
22. As the maintainer, I want an episode's write to fill its series' Title folder, so that an episode's Still reaches `Season NN/`.
23. As the maintainer, I want a title that gains a Source folder to be filled, so that a title newly reachable gets its art written.
24. As the maintainer, I want a file already in a slot, mine or the family's, never to be replaced, so that FamilyFlix never overwrites a household's own art.
25. As the maintainer, I want a Season poster re-chosen after the fill wrote TMDB's first to leave the first in place for now, so that replacing art waits for step 62's grilling.
26. As the maintainer, I want art the household took out of a Title folder on purpose not to come back on every start, so that there is no sweep on launch.
27. As the maintainer, I want a Frame still to come back from the video after the import, not from the sheet, so that the Frame fill stays the one source of frames.
28. As the maintainer, I want fields, ratings, TMDB ratings and ids, hearts, Status, Quality and subtitles back after the round trip as the sheet carries them, so that nothing the sheet holds is lost.
29. As the maintainer, I want an In progress title to come back In progress, so that the sheet's Status promise holds.
30. As the maintainer, I want settings not to come back after a Factory reset, so that a reset still erases them as it was designed to.
31. As the maintainer whose library was already hit, I want one Sync of every title to repair it, so that the three bare titles get their art back.
32. As the maintainer, I want the release notes to tell me about that repair, so that I know to run it.
33. As a developer, I want the change listener's title ids as a second argument, so that the existing `(ids) => writer.touch(ids)` wirings and suites keep working.
34. As a developer, I want `Changes.touch` to take title ids as an optional second argument, so that a write that names only folders is unchanged.
35. As a developer, I want the Touched fill to live in `createLayoutFill` beside `fill`, so that one unit owns the rule the way the sheet writer owns its own debounce.
36. As a developer, I want `idleLayoutFill` to gain a `touch` and a `flush` that do nothing, so that suites that need no fill stay quiet.
37. As a developer, I want a server suite proving the whole Reset round trip through the real router, so that the bug is caught below the UI without Playwright.

## Implementation Decisions

### The change signal (the **Library change**)

- **`changes`** (changed): `ChangeListener` becomes `(folderIds: string[], titleIds: string[]) => void`, and `Changes.touch` takes `titleIds` as an optional second argument (default none). A touch with no folder still tells no one: a title with no Library folder has no Title folder to fill.
- **Which write names which title:**
  - `onTitle` and `onCreated` pass the title.
  - `onEpisode` and `onCrossing`'s episode kind pass the series, through a new `selectEpisodeSeries` read beside `selectEpisodeFolder`.
  - `beforeTitle` (a delete, a clear's read-first) passes the title. A deleted title fills nothing.
  - `markScanned` passes none.
- **`LibraryStorage`** (changed): `setSourceFolder` passes its title, since a title gaining a Source folder is one the fill can now reach. `onChange`'s docblock names both arguments.
- **No art-only signal and no filter.** Every write's titles are filled. A write that changes no art fills nothing: `fillLayout` reads the Title folder and writes only into an empty slot, a few `readdir`s per title, debounced.
- **Rejected:** a listener taking one `{ folderIds, titleIds }` object (every existing wiring and suite changes for no reader's gain); a separate `onArtChange` (it needs its own list of which writes are art, the list `pick` fell out of); a `fillTitle` call added to `pick` and `chooseSeasonPoster` (two more call sites of a rule every write must keep).

### The Touched fill

- **`createLayoutFill`** (changed): `LayoutFill` gains two methods beside `fill(titleId)`:
  - `touch(titleIds: readonly string[]): void` notes the titles a write touched.
  - `flush(): Promise<void>` fills every pending title now and settles once they are filled.
- **`LAYOUT_FILL_DELAY_MS`** (new, 3000, the sheet's own delay). The debounce restarts on every touch. When it fires, each noted title is filled in turn, behind any fill already in flight, and its outcome's lines are dropped because no run log is open to take them.
- **A fill that writes touches its sheet.** `LayoutFillDeps` gains `librarySheet: Pick<LibrarySheet, 'touch'>`. A `fill`, explicit or touched, calls `librarySheet.touch([source.folderId])` when its outcome wrote anything. A fill that writes nothing touches nothing. A run's review that holds the sheet still holds it, because `touch` only notes the folder.
- **The explicit fills stay** in `createEnrichment`, `createImporter`, `fillLayout` and the routes, unchanged, logging their `↓` lines.
- **Rejected:** a new unit (`createLayoutFollow`), which would put two units over one rule; no debounce, where a Touched fill would race the loop's own and take its `↓` lines; ordering by delay (a shorter fill delay than the sheet's), which is correct only while every fill is quicker than the gap.

### The shutdown and the wiring

- **`orderedShutdown`** (changed): `ShutdownWorld` gains `layoutFill: { flush(): Promise<void> }`, flushed after the server closes and before `librarySheet.flush()`, so a fill's sheet touch is written in the same shutdown.
- **`main.ts`** (changed): the sheet is created before the fill and passed to it, and one listener touches both:
  - `librarySheet.touch(folderIds)`
  - `layoutFill.touch(titleIds)`
- **`idleLayoutFill`** (changed, test support): `touch` and `flush` that do nothing.

### What comes back

- **What the Library sheet carries, as it carries it:** titles, fields, ratings, TMDB ratings and ids, hearts, Status, Quality, subtitles, posters, backdrops, Season posters and `tmdb`/`picked` Stills. The **Sheet columns** stay 22.
- **A Frame still is never written out.** The **Frame fill** takes it again from the video after the import.
- **No resume column, no settings.** An In progress title comes back In progress through the **Sheet resume point**: its `In progress` Status cell imports as a resume position of 1 second, not watched, with no `last_watched_at`, on every path that carries a row's Watched (a new film, a new episode, a film added from a folder pick with a row, and a held title's sheet fill, only when the held one is Unwatched with no resume position). The **Sheet reader** reads `in progress` as `inProgress: true` beside `watched`; the writer is untouched. A Factory reset erases settings by design (log 37). (Amended after the walk, issue 739.)
- **The fill only adds** (CLAUDE.md's boundary on writers into a Library folder). A Season poster re-chosen after the loop's fill wrote TMDB's first never reaches the folder; step 62 handles that.

### Repair

- **One Sync of every title.** The loop runs `fillTitle` for every title in its scope, settled or not. Once this step ships, a Decision settled in that Sync's review fills too. The release checklist's repair note says so.
- **Rejected:** a repair offered in the app; a **Layout sweep** on every start, which would put back, at every launch, art the household took out of a Title folder on purpose.

### Documents

- The checklist's step 60 entry, rewritten to what shipped.
- The docblocks of `createLayoutFill`, `changes`, `orderedShutdown` and `main.ts`'s wiring.
- The release checklist's repair note.
- The glossary already holds **Reset round trip**, **Touched fill**, **Library change** and the updated **Layout fill** and **Ordered shutdown** (log 78).
- The README is untouched: no top-level folder or rule changes.

## Testing Decisions

- **A good test proves behaviour through a unit's public interface.** A server test drives a real database, a real `Media` over a temp media directory and a sandboxed Library folder, and reads what lands in SQLite and on disk. Timers are faked where a debounce is under test. No test asserts on private helpers or on call order inside a unit.
- **`routes.resetRoundTrip.test.ts`** (new), through the real router as the app composes it:
  - The fixture's Die Hard and Tidewater copied into a sandboxed Library folder, a real `Media`, the Library sheet writer and the Layout fill wired to `onChange` as `main.ts` wires them.
  - `fakeTmdb` answers Die Hard Confident and Tidewater with several possible matches.
  - Link the folder, scan, Sync, `pick` Tidewater's Decision, flush, and snapshot the library.
  - `POST /reset`, link and scan again.
  - The library equals the snapshot, art included, and Tidewater's Title folder holds `Images/poster.jpg`, its Season poster and its Stills.
  - Its RED is today's code: Tidewater comes back bare.
- **`changes.test.ts`** (extended): each write's title ids. `onTitle` and `onCreated` name the title, `onEpisode` and an episode's Status crossing name the series, `beforeTitle` names the deleted title, a touch with no folder tells no one, and an existing one-argument listener still hears the folders.
- **`LibraryStorage`'s** suite: `setSourceFolder` names its title.
- **`createLayoutFill.test.ts`** (extended):
  - `touch` fills nothing before `LAYOUT_FILL_DELAY_MS`, then fills the noted titles.
  - A second touch restarts the delay, and a title touched twice is filled once.
  - `flush` fills every pending title now and settles once they are filled.
  - A touched fill waits behind a fill in flight.
  - A fill that writes touches its folder's sheet, and a fill that writes nothing touches no sheet.
  - A title with no reachable Source folder fills nothing and does not throw.
- **`orderedShutdown.test.ts`** (extended): the Layout fill is flushed after the server closes and before the sheet.
- **`idleLayoutFill.test.ts`** (extended): `touch` and `flush` do nothing.
- **Prior art:** `createImporter.roundTrip.test.ts` (log 59) for a library rebuilt from its sheet and folders; the `routes.*` suites for driving the composed router over a sandbox; `createEnrichment.decisions.test.ts` for `fakeTmdb` answering several possible matches and a `pick`; `createLibrarySheet`'s suite for a debounced `touch` and `flush` under fake timers.
- **The walk** (not a test): on the maintainer's library, one Sync of every title, then read the `Images/` folders of Guardians of the Galaxy, Mr. Robot and The Boys, and the Poster cells of their sheets.

## Out of Scope

- Replacing a file already in its slot, such as a re-chosen Season poster (step 62, **Replaced art**, grilled before it is built).
- A resume point column or settings in the Library sheet.
- A repair offered in the app, or a Layout sweep on start.
- Step 61's Playwright specs; the server suite proves this fix without them.
- Logging a Touched fill anywhere.
- Any change to `createEnrichment`, `createImporter`, `fillLayout` or the routes' explicit fills.
- Any change to the prototype or to what the app draws.

## Further Notes

- **Build order** (log 78's plan):
  1. The pick fills: `Changes` passes title ids, `LayoutFill.touch` and `flush` debounce and fill, `main.ts` wires both.
  2. The sheet sees it: a fill that writes touches its folder's sheet.
  3. The shutdown: the Ordered shutdown flushes the fill, then the sheet.
  4. The round trip: `routes.resetRoundTrip.test.ts`, RED before phase 1 and GREEN after.
  5. Walk it live (the repair Sync), then the documents.
- **Costs to accept.** Every sheet-touching write costs a debounced fill, a few directory reads per title. A Title folder's files may appear a few seconds after the save rather than with it. A Touched fill logs nowhere, so a folder it cannot write stays silent until the next logged fill.
- **"Round trip" names three proofs:** the **Round trip** (log 59), the **Export round trip** (log 61) and this **Reset round trip** (log 78). A bare "round trip" means log 59's.
