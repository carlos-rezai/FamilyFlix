# Refactor plan: Replaced art, one face for the fill, one File stamp reader, the house's spelling in the new suites, and the docs that close step 61

> Source initiative: `replaced-art`, issue 742 (step 61).
> Shipped by issues 743 (a re-chosen Season poster reaches the folder), 744
> (every art slot replaced), 745 (a raced or failed replace keeps the old)
> and 746 (the walk and the documents), `a260e225` to `b124dede`.
> Design log: `docs/design-logs/79-replaced-art.md`.
> PRD: `docs/PRDs/79-replaced-art.md` (742). Plan:
> `docs/PRDs/79-replaced-art-plan.md`.
> Handoff: none amended (log 79).
> This is the initiative's closing round. It ticks **Replaced art** and
> closes 742. Filed as issue #747.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`replaced-art` shipped every phase of its plan. Every art file the **Layout
fill** writes gets a **Fill record** in `fill_records` (migration 18, in
`ERASED_TABLES`); an occupied art slot is **Replaced art** when every image
in it has a record its **File stamp** still matches and the held source
does not; the replace is written beside as `.<name>.familyflix-part`,
checked once more and renamed, and a new extension removes the old file.
CLAUDE.md's boundary and Media rule were amended in 743, the behaviour's
own commit. The walk (746) passed all five checks in the shell against
real TMDB, and the repair note was walked too.

At `b124dede` the full suite has **13563 tests passing across 966 files**
(one skipped), and `tsc -b --force` is clean.
`eslint` over every code file the initiative touched reports **0 errors and
13 warnings**: 3 are older than this initiative (`db.test.ts`'s escaped
paths), and **10 are new**: 8 `no-useless-escape` in
`fillRecords.test.ts` and 2 `no-redeclare` on `fillLayout`'s overloads.

The design held: log 79's units are the ones that changed, the record lives
in `library/`, the stamp of a stored file is read through `Media`, and
`fillLayout` stays free of storage. What is left is that `fillLayout` grew
two faces and a few twin helpers while the phases landed one at a time, the
same `stat`-to-stamp spelling lives in two domains, the house's spelling in
the new lines, and the documents a closing round always writes. Every
finding below was checked against the code at `b124dede`.

### 1. `fillLayout` has two faces and twin helpers

- **Two overloads for one caller.** `fillLayout(media, root, title)`
  answers a `LayoutFillOutcome`; `fillLayout(media, root, title, records)`
  answers a `RecordedLayoutFill`. Shipping code calls only the second
  (`createLayoutFill`); the first exists so the log 58 suites keep their
  three-argument calls, and lint flags it twice (`no-redeclare`). Log 79's
  design gives `fillLayout` one signature taking the records.
- **`occupied` is optional, so every builder branches on it.**
  `artWrites` and `stillWrites` each end in the same
  `occupied.length === 0 ? { … } : { …, occupied }` ternary, and the loop
  reads `occupied !== undefined` as "may replace". An empty list already
  says "empty slot". `artWrites`'s docblock also names a `replaceable`
  flag that no code has.
- **`isReplaced` and `isUnchanged` walk the same records twice over.**
  Both look up each occupied image's record and compare its stamp with the
  file's; `isReplaced` adds only "and some record's source differs". The
  loop also spells `(image) => byPath.get(pathOf(image))` twice in one
  statement.
- **Which Stills are written is decided twice.** `stillWrites` and
  `replaceablePaths` each test `still !== null && stillSource !== null &&
WRITTEN_STILLS.has(stillSource)`, so a change to which Stills the fill
  writes has two places to land.

### 2. One stamp, two readers

`Media.storedStamp` and `fillLayout`'s private `stampOf` both turn a
`stat` into a `FileStamp`, answering `null` on any failure, and
`fillLayout` keeps its own `sameStamp`. The **File stamp** is one test, the
glossary says, and `media/` already holds the small file units the other
domains share (`readableFolder`, `writableFolder`, `fileKinds`).

### 3. The new lines' spelling

- **`fillRecords.test.ts` lists `'E:\Movies'` eight times**, which
  JavaScript reads as `E:Movies`: the 8 new lint warnings. The same slip
  was put right in `changes.test.ts` by the Reset round trip refactor.
- **`createMedia.test.ts`'s new `describe` uses the em dash**
  (`createMedia — storedStamp`), where the Instant posters refactor gave
  the same file's new titles a colon and the repo adds no new em dash.
- **`fillLayout.test.ts`'s log 58 header now says the opposite of what is
  built**: _A file already in its slot is never replaced_ and _It answers
  `{ written, lines }`_, while log 79's phases below replace recorded art
  and answer `recorded`.
- **Comment lines past 80 columns that this initiative wrote**:
  `RecordedLayoutFill`'s docblock (88), `isUnchanged`'s (83),
  `FillRecordsRepository`'s (82), `ERASED_TABLES`'s rewrapped docblock
  (81), `db.test.ts`'s `LATEST_VERSION` comment (83) and
  `fillLayout.test.ts`'s `rewrite` helper (83).
- **`recordFills`' upsert column list is one 91-column line**, where the
  `VALUES` and `SET` lists below it are wrapped. Prettier leaves SQL
  strings alone. (Migration 18's `REFERENCES … ON DELETE CASCADE` line is
  spelled exactly as migration 17's `left_out_videos` line and stays.)

### 4. The documents

- **The release checklist has no Play step for this initiative**, where
  each initiative that changes what the installed app keeps added one
  (prior art: _Instant posters_, _Reset round trip_). The repair note sits
  in the maintainer notes, but nothing walks a replace on the family's
  library.
- **The build has no journal entry**, and the feature checklist's row
  reads ⏳ Planned with step 61 still in full.

The README is untouched: no top-level folder or rule changes. CLAUDE.md
already reads as log 79 Q11 gives it. The glossary already carries log 79's
section; its log 78 row naming **Replaced art** as planned is that
section's snapshot and stays, as the house keeps its _(updated)_ history.

## Solution

One round in three groups, each commit leaving the suite green and the
typecheck clean:

1. **One face for the fill, one File stamp reader**: `fillLayout` takes
   its records as one signature, every planned write names its occupied
   images, one test of an unchanged slot, one predicate for a written
   Still, and one `fileStamp` unit in `media/` read by both domains. No
   behaviour changes.
2. **The docblocks and the suites' spelling**: comments to 80 columns, the
   upsert wrapped, the paths the tests mean, the house's `describe` and a
   header that says what is built.
3. **The documents**: the release checklist's step, the build's journal
   entry, and the entry and ticks that close step 61 and issue 742.

## Commits

Every commit is `refactor:` (or `docs:` where it says so), titled
`refactor: [replaced-art] issue #747 <description>`. Each runs the suites
of the units it touches; each group ends on the full suite and
`tsc -b --force`. No test is removed or weakened, and none changes its
claim: a `describe` title, a comment, a string no assertion reads and an
outcome's always-empty new field are not a claim. Commit 5 adds the one
suite its new unit needs.

### Group 1: one face for the fill, one File stamp reader

1. **`fillLayout` has one signature.** The two overloads go;
   `records: readonly FillRecord[] = []` is the fourth parameter, and
   every call answers a `RecordedLayoutFill`, `recorded` empty when nothing
   art was written. `answer()` goes with them. `LayoutFillOutcome` stays
   what `LayoutFill` answers its callers, and `createLayoutFill` keeps
   destructuring `recorded` off it. The docblock gains _Given no records,
   every occupied slot is passed over, as before log 79._ The log 58
   suites keep their three-argument calls; the one that compares a whole
   outcome (_a second fill writes nothing_) reads
   `{ written: [], lines: [], recorded: [] }`. The two `no-redeclare`
   warnings go.

2. **Every planned write names its occupied images.** `Write.occupied` is
   a required `string[]`, empty for an empty slot; `artWrites` and
   `stillWrites` lose their twin ternaries, `trackWrites` answers
   `occupied: []`, and the loop's _may replace_ reads
   `occupied.length > 0`. Tracks are still never replaced, since
   `trackWrites` plans no write for a language already there.
   `artWrites`'s docblock loses the `replaceable` flag no code has and
   says _for an occupied role, the images there, for the fill to weigh
   against their **Fill records**_. `fillLayout.test.ts` passes unchanged.

3. **One test of an unchanged slot.** `isUnchanged` becomes
   `unchangedRecords(dir, occupied, recordOf)`, answering each occupied
   image's record when every one has a record its file's stamp still
   matches, else `null`. `isReplaced` becomes that answer plus _some
   record's source differs_ (its Stored path, or that path's stamp), and
   the replace's second check calls the same function. The loop builds
   `recordOf` once per folder plan instead of spelling the lookup twice.
   Each image is still `stat`ed once per check, so the stats a fill makes
   are the same; the race and failure suites (745) pass unchanged.

4. **One predicate for a written Still.** `writesStill(episode)` answers
   whether an episode's Still is one the fill writes (held, with a `tmdb`
   or `picked` **Still source**); `stillWrites` and `replaceablePaths`
   both call it, and `WRITTEN_STILLS` is read in that one place. The
   _Stills by their Still source_ and _what is never replaced_ suites pass
   unchanged.

5. **One File stamp reader, in `media/`.** A `fileStamp/` unit answers
   `fileStamp(path): Promise<FileStamp | null>` (one `stat`, `null` for a
   file that is not there or can't be read) and
   `sameStamp(a, b): boolean`, with its own suite beside it (prior art:
   `readableFolder`). `Media.storedStamp` resolves its Stored path through
   `mediaFilePath` as today and reads the stamp through it;
   `fillLayout`'s private `stampOf` and `sameStamp` go and it imports
   both. `FileStamp` stays in `library/` beside `FillRecord`, where log
   79 put it, and `media/` keeps reading that type from `library/` as
   `createArtSweep` and `libraryTitleList` already do. `createMedia`'s
   `storedStamp` suite and every `fillLayout` suite pass unchanged.

### Group 2: the docblocks and the suites' spelling

6. **The shipping comments fit 80 columns, and the upsert is wrapped.**
   `RecordedLayoutFill`'s, `FillRecordsRepository`'s and `ERASED_TABLES`'
   docblocks are rewrapped, no word changed (`isUnchanged`'s went in
   commit 3, its successor written within 80). `recordFills`' column list
   becomes two lines, as its `VALUES` and `SET` lists are; the SQL is the
   same string bar whitespace. The `fillRecords` suite passes.

7. **The paths the tests mean.** `fillRecords.test.ts` lists
   `'E:\\Movies'` (and its sibling folder's path) wherever it wrote a
   single backslash. The 8 lint warnings go; the suite reads records by
   folder id, never the path, and passes unchanged.

8. **The new suites in the house's spelling.** `createMedia.test.ts`'s
   new title reads `createMedia: storedStamp`; `fillLayout.test.ts`'s log
   58 header gains _Since log 79 a recorded art slot may be replaced, and
   the fill answers `recorded` too: see the Replaced art phases below._
   (its older sentences kept as their moment's); `db.test.ts`'s
   `LATEST_VERSION` comment and `fillLayout.test.ts`'s `rewrite` helper are
   rewrapped to 80 columns. Only lines this initiative wrote change, plus
   the one sentence the header needs; every test runs under its title and
   passes.

### Group 3: the documents

9. **`docs:` the release checklist knows Replaced art.** One step after
   _Reset round trip_ in _Play_, on the installed app over the family's
   library: Sync one series and choose a Season poster again in its
   review, and within a few seconds that season's `Images/poster.*` is the
   chosen one; pick a poster of another extension in an edit, and the new
   name lands, the old one goes and the sheet's Poster cell follows; a
   poster placed by hand is left when another is chosen. The step points
   at the maintainer note's repair for a folder filled before this
   release.

10. **`docs:` the build's journal entry.** _2026-12-02: Replaced art, the
    build (issues 743 to 746)_, placed before this round's: what each
    slice shipped; the walk as 746's commit records it (five checks and
    the repair passed, in the shell's start shape against real TMDB); and
    the judgement calls a later session needs: a slot with any unrecorded
    image of its role is the household's (the PRD's conservative reading
    of Q8); `replaceablePaths` asks for every image extension of each
    slot, so a source with a new extension still finds the file it
    replaces; a replace removes the slot's other images after the rename,
    so a slot never holds two; CLAUDE.md was amended in 743. Its counts
    are this plan's at `b124dede`.

11. **`docs:` step 61 is done.** The feature checklist's row reads ✅
    Done; step 61 becomes one line and a link, as step 60 is (_61. ✅
    **Replaced art**: art chosen again in FamilyFlix replaces the file the
    Layout fill wrote in its Title folder, and a file the household placed
    or changed is never touched ([log 79](design-logs/79-replaced-art.md))._),
    and its bullets go, their substance kept in the journal. The dev
    journal gains this round's entry: counts before and after, what each
    group changed, and the follow-ups below. The commit's body closes 742.

## Decision Document

- **One signature per unit.** A function whose shipping caller passes
  four arguments takes four, the last defaulted where the older suites
  need none; an overload kept only for tests is not a face.
- **A planned write always says what is in its slot.** An empty list, not
  an absent field, means an empty slot, so no builder branches on it.
- **The "unchanged since the fill wrote it" test is written once** and
  read by both the first check and the replace's second.
- **Which Stills the fill writes is one predicate**, read by the planner
  and by the paths the records are read for.
- **The File stamp is read in `media/`.** `media/` holds the small file
  units the domains share; `fileStamp` joins them, and both
  `Media.storedStamp` and `fillLayout` read through it. `FileStamp` the
  type stays in `library/` (log 79), and the dependency stays
  `media/` → `library/`, the direction it already runs.
- **A docblock says what is built**, a comment line fits 80 columns, and
  SQL inside a template string is wrapped by hand. A migration's
  `REFERENCES` line stays spelled as its sibling's.
- **A suite's header is `<log>, <Initiative>, Phase <n> (issue #<n>):`**,
  a `describe` title is `<unit>: <what>`. No new em dash. An older header
  whose claim the initiative overturned gains one sentence pointing at the
  new phases; its other words stay.
- **A test string is what it means**: `'E:\\Movies'`.
- **Behaviour changes go to their own issue.** Nothing in this round
  changes what is written, replaced, recorded or logged.
- **Unchanged, as settled by log 79 or as built:** `fill_records` and
  migration 18; `ERASED_TABLES`' order; `FileStamp`, `FillRecord` and
  their home; `fillRecordsIn` and `recordFills` and their one-select-per-
  path read; `Media.storedStamp`'s face; `replaceablePaths` and its
  export; the replace's mechanics (`.<name>.familyflix-part`, the second
  check, the rename, the old images removed); the `↓` line and
  `written`; `createLayoutFill`'s read before and save after; the sheet
  touch; CLAUDE.md; the glossary; the README; the prototype.
- **No route, no wire, no schema, no visible change.**

## Testing Decisions

- A good test drives a unit through its public face and checks what comes
  out: the files and bytes in a Title folder, the records answered and
  read back, the lines logged, the art that comes back after a reset. It
  never checks what a private helper is called or the order of filesystem
  calls.
- **Group 1 is guarded by the suites the build wrote.** `fillLayout.test.ts`
  (an empty slot written and recorded; every art slot replaced when
  recorded, unchanged and its source changed, and left under each of the
  three conditions; a new extension; several images of one role; what is
  never replaced; the race; the failed part file),
  `createLayoutFill.test.ts` (records read before and saved after, the
  sheet touch), `createMedia.test.ts`'s `storedStamp` and
  `routes.resetRoundTrip.test.ts` pass after each of commits 1 to 5. They
  read only the exported faces, so a helper merged inside cannot break
  them, and a slip in the replace rule would.
- **Commit 1 changes one expectation's literal, not its claim**: the log
  58 suite's _a second fill writes nothing_ compares the whole outcome,
  which now carries an empty `recorded`.
- **Commit 5's new suite** (`fileStamp.test.ts`) proves the unit's face
  over a temp folder: a file's size and `mtimeMs` as `stat` reads them,
  `null` for a missing path, and `sameStamp` true only when both size and
  `mtimeMs` agree. Prior art: `readableFolder.test.ts`,
  `createMedia.test.ts`'s `storedStamp`.
- **No other test changes its claim.** Commits 6 to 8 change comments, a
  `describe` title, a header sentence, whitespace inside one SQL string
  and test strings no assertion reads; the suites they touch run and pass
  with the same tests and assertions.
- **Commit 7's extra check** is the lint itself: `eslint` over the
  initiative's files reports the 3 older warnings and no new one.
- **Group 3 touches no shipping code.** The full suite and
  `tsc -b --force` close each group.
- **No walk.** Nothing drawn, written or stored changes; 746's walk
  stands. The release checklist's new step is the next release's to run.

## Out of Scope

- **A stale part file blocks its slot.** A replace writes its temporary
  file with `wx`, so a `.<name>.familyflix-part` left by a crash or a
  power cut mid-replace makes every later replace of that slot fail with a
  Warning until someone deletes it by hand. Behaviour, so its own `fix:`
  issue; the journal names it.
- **A replace whose old-file removal fails** after the rename keeps the
  new file but answers no record for it, so the next choice treats it as
  the household's. Behaviour too, the same follow-up issue.
- **`fillRecordsIn` reads one row per path**, four paths per slot. Cheap
  on SQLite at a family's scale; a single `IN` read is a change to
  storage's shape for no felt gain.
- **The 3 older lint warnings** in `db.test.ts`.
- **One Layout fill per composed router in the route suites**, the Reset
  round trip round's follow-up, still open.
- **Everything log 79 put out of scope**: subtitle tracks, removing a
  cleared art's file, adopting files written before this step or before a
  reset, content hashes, a `_meta/` manifest, markers in images, step 62's
  Playwright specs.

## Further Notes

- Group 1's commits run in order (2 to 4 edit the lines 1 reshapes, and 5
  removes the helpers 3 calls). Group 2's commits are independent of each
  other; commit 6 lands after group 1, since commit 3 rewrites a docblock
  it would otherwise rewrap. Group 3 comes last, since commit 11 records
  this round's counts.
- **Follow-ups for the journal**: the stale part file and the failed
  old-file removal, one `fix:` issue; a shared composition for the route
  suites' Layout fill; the release checklist's Replaced art step, run at
  the next release; step 62, **End-to-end tests**, next.
- Eleven commits; the build was a table, a stamp and a careful replace
  landed in three phases, and the round is that replace given one face,
  its twin helpers merged, its stamp read in one place, the spelling the
  phases left, and the documents a closing round always writes.
