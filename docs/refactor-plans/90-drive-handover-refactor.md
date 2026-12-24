# Refactor plan: Drive handover, one owner for each rule the build wrote twice, a sheet run that reads in steps, one look for a moved drive, the suites and prose brought in line, and the docs that close step 72

> Source initiative: `drive-handover`, issue 861 (step 72).
> Shipped by issues 862 and 863 (a true review), 864 (_Import as_ never
> doubles), 865 to 867 (the **Foreign sheet**), 868 and 869 (**Relocate** by
> hand), 870 and 871 (the look by itself) and 872 (the walk), then the walk's
> three defects, 874 to 876: `71dc6769` to `6e95ba0e`.
> Design log: `docs/design-logs/90-drive-handover.md`.
> PRD: `docs/PRDs/90-drive-handover.md` (861). Plan:
> `docs/PRDs/90-drive-handover-plan.md`.
> This is the initiative's closing round: it ticks **Drive handover** and closes
> issue 861. Filed as issue 877.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and architecture._
> The maintainer approved every recommendation in advance.

## Problem Statement

`drive-handover` shipped phases 1 to 8 of its plan. Phase 9, the walk with a
real drive and two PCs (873), was closed as not planned with nothing proved. At
`6e95ba0e` the suite is 16014 passing tests across 1185 files, one more skipped,
and `tsc -b --force` is clean.

Read against log 90, its siblings and the house's rules, the behaviour is what
was decided. The build left six things a later session would trip over.

### 1. Rules written twice

- **What makes a sheet Foreign** (a hash is stored, and the bytes on disk have
  another) is written in the **Library sheet writer** and again in the importer.
  If they came to disagree, the writer would leave a sheet alone that no run
  reads, or write over one a run was about to.
- **What a Library folder's path may not overlap**, a listed folder or the
  **Managed media directory**, is written in `admitFolder` and again in
  `createRelocate`, the two ways a path gets onto the list.
- **Whether a run is still going** (`phase !== 'review'`) is written out in five
  places: the importer, the look before a run, the **Factory reset**'s two
  refusals, and the client's run hook.

### 2. A look that is asked for twice

The router reads every folder's reach to decide whether to look for a moved
drive, and the look then reads every folder's reach again to decide which to look
for. The router's half is a domain rule in the route layer.

### 3. The sheet run in one function

`execute` was long before this build and is now about 300 lines. Its first pass,
the folders read by their own sheet, is chosen, placed, imported and remembered
inline. A held film is linked and asked whether it is **Found again** in four
places, two of them this build's, always by the same two calls.

### 4. A name used for two things

`LibraryStorage.linkedVideos(id)` answers relative paths. The titles slice's
`linkedVideos` holds folder and path pairs. Log 90 named the first
`linkedVideoPaths`.

### 5. The suites and the prose

- `addLibraryFolder` has no case in the client's `api` suite, though it now
  answers a `200` as well as a `201`, and its outcome's docblock speaks of a
  folder added alone.
- The journal notes that a read can **Relocate** a folder while a run is going,
  that it looks harmless, and that no test covers it.
- `driveHandover.spec.ts` tells one story twice, some 45 lines each: the drive
  handed over, taken back, topped up with Heat and Synced. Its first two tests
  write out steps the later three have helpers for.
- `sheetHashOf`'s suite has no `90, Drive handover` header.
- Docblocks were edited without being rewrapped in the importer, the Library
  sheet writer, `admitFolder`, the folder add's route and three suites.
  `admitFolder`'s touched docblock keeps an em dash, and one new `describe` in
  `useImportRun`'s suite has one.

### 6. The documents

- The glossary's **Relocate**, **Moved folder** and **Foreign sheet** name no
  unit, where their siblings do. **Bulk import**, **Library sheet writer** and
  **Already in library** say what was true before log 90.
- The release checklist has no _Drive handover_ step, so nothing asks for what
  873 left unproved.
- The feature checklist's row and step 72 read 🚧.

CLAUDE.md is already right, and the README does not change.

### Considered and kept

- **`createImporter`'s own size**, 4066 lines, and **`routes/index.ts`'**, 4211.
  Both are older, and each is a round of its own.
- **`createApiRouter`'s nine positional arguments.** Plan 58 kept them, and an
  object would rewrite every route suite for no rule.
- **The proof asked again after the disk** in both `admitFolder` and
  `createRelocate`. Each guards its own wait; only the rule they ask is shared.
- **`(await readableFolder(path)) !== 'readable'`.** It is the server's idiom for
  reach, in units far older than this.
- **The playback read's own check** before it looks. It asks about one video's
  folder, not about the list.
- **The run read again after an _Import as_** beside a `missing` row. The route's
  `204` says nothing of the second row, and changing it changes the wire.
- **Each suite's own harness**, the importer's two-PC one included, as plan 89
  settled for the page and route suites.
- **The prototype's suite.** It is the one check that the amended `addFolder`
  works.
- **`AddFolderOutcome`'s one kind, `added`.** The client tells a **Relocate** by
  the id, as log 90 Q12 decided; a kind of its own would say it twice.

## Solution

One round in five groups, each leaving the suite green and the typecheck clean:

1. **One owner for each rule** written twice.
2. **One look**, which decides for itself whether it is needed.
3. **The sheet run in steps.**
4. **The suites and the prose.**
5. **The documents** that close step 72.

Nothing a household sees changes.

## Commits

Every commit is titled `<type>: [drive-handover] issue #877 <description>`.
Each runs the suites of the units it touches; each group ends on the full suite
and `tsc -b --force`. A RED suite is written only when its GREEN is the next
commit.

### Group 1: one owner for each rule

1. **`test:` RED, what makes a sheet Foreign.** Cases for `isForeignSheet` in
   `sheetHashOf`'s suite: other bytes than the stored hash's are Foreign; the
   same bytes are not; with no hash stored, nothing is. The suite gains its
   `90, Drive handover` header.
2. **`refactor:` GREEN, the writer and the importer ask it.** It lives beside
   `sheetHashOf`, as `sameStamp` does beside `fileStamp`. The writer still
   records a sheet that already holds its bytes before it asks, and the importer
   still takes a sheet it can't open as not Foreign.
3. **`test:` RED, a path that can't be listed.** A suite for `pathOverlap` in
   `import-export/`: a path that is, is inside or holds a listed folder is that
   folder's clash; one that does so to the **Managed media directory** is the
   `media` refusal; a listed folder is asked first; a path clear of both is
   `null`.
4. **`refactor:` GREEN, both ways onto the list ask it.** `admitFolder`'s private
   `overlapOf` moves out as it is, and `createRelocate`'s `overlaps` goes. Both
   suites pass unchanged.
5. **`test:` RED, a run still going.** A suite for `isLiveRun` in `src/utils/`:
   `false` for no run and for one in review; `true` for an import that is
   scanning or importing, and for a Sync that is running.
6. **`refactor:` GREEN, all five places ask it.** It takes the name the client's
   run hook already has, `isLive`, made whole. The server imports it by path, as
   it does the utils both build targets read. The importer's `busy` stays as the
   one line that asks it of the **Current run**, its docblock with it.
7. **`refactor:` `linkedVideoPaths`.** The folders slice's `linkedVideos` and
   `LibraryStorage`'s take the name log 90 gave them. Suites change the name and
   nothing else.

### Group 2: one look

8. **`test:` a look counted where it is made.** `routes.readsFindDrive.test.ts`
   counts the times the candidate paths are asked for, not the calls to
   `lookForMoved`. Every claim stays as it is worded: one look with a folder out
   of reach, none with every folder reachable. Green before and after commit 9.
9. **`refactor:` the look decides for itself.** `lookForMoved` reads every
   folder's reach at once, then looks for each **Unreachable** one in turn. The
   router's `lookIfUnreachable` goes; the two lists and the look before a run
   call `lookForMoved`. `createRelocate`'s suite passes unchanged.

### Group 3: the sheet run in steps

10. **`refactor:` one step for a held film.** `linkHeld` links the film and
    answers its **Found again** check, since no caller asks one without the
    other. The sheet run's two places, the **Folder scan**'s and _Import as_'s
    each become one call. What each logs stays its own.
11. **`refactor:` the first pass has a name.** `importByOwnSheets` holds what
    `execute` does before the uploaded rows: which walked folders are read by
    their own sheet (a **New folder**'s, or a **Foreign sheet**), their titles
    placed and imported. It answers how many came in and which folders it read,
    or `null` once cancelled. `holdsForeignSheet` stays beside it.
12. **`refactor:` the unclaimed folders have a name.** The loop over the folders
    no row names becomes `placeUnclaimed`, answering the shows and the films
    **Found again** for the **Import phase**, and filing the rest as `no-row`.
    `execute`'s docblock keeps the order of the steps, and each rule moves to the
    step that owns it.

### Group 4: the suites and the prose

13. **`test:` the folder add's wire.** Cases for `addLibraryFolder` in the
    import-export `api` suite: the method, address and body; the folder from a
    `201` and from a `200`; the sentence of a `400` and a `409`; anything else
    rejecting. The outcome's docblock says a folder answered may be one already
    listed.
14. **`test:` a Relocate while a run is open.** In `routes.readsFindDrive`, two
    folders: a Copy run is held mid-copy from the first, and the second, already
    walked, its one film held, moves to the other letter. The **Library tree** is
    read, and the second folder is Relocated. The run still reaches review, and
    the folder keeps its id, its new path, its scanned mark and its film. If it
    does not pass as written, stop, file the defect, and leave the test out.
15. **`test:` the end-to-end story told once.** In `driveHandover.spec.ts`, one
    local function hands the drive over, takes it back, tops it up with Heat and
    Syncs it, for the two tests that need it. The first two tests use the
    spec's own `finish`, `expectLogged` and `currentTime`. No step or claim is
    dropped, and `npm run e2e` passes whole.
16. **`refactor:` comments say what the code does.** The docblocks named in
    _Problem Statement_ 5 are rewrapped at 80 columns, and the two em dashes go.
    No code moves.

### Group 5: the documents

17. **`docs:` the glossary and the release checklist.**
    - The glossary: **Relocate** names `createRelocate`, `lookForMoved` and
      `admitFolder`; **Moved folder** names `isMovedFolder`; **Foreign sheet**
      names `isForeignSheet`. **Bulk import**, **Library sheet writer** and
      **Already in library** each gain an _(updated)_ row since log 90: a Foreign
      sheet is read before the upload; it is not written over; and a film no row
      names, or one _Import as_ is pressed on, is asked for too.
    - The release checklist's _Play_ section gains a _Drive handover_ step with
      873's criteria, for a real drive and two PCs, the second with no internet:
      nothing false in review; under another letter, _Play_ plays and Library
      folders shows the new path; unplugged, it is said to be out of reach, and
      plugged back in with the app open, _Play_ plays; a film added on the first
      PC arrives with its details though one was hearted on the second first; and
      that heart comes back. The step says it is 873's, that it has never been
      walked, and that the plan's rule, no release until it passes, still stands
      until the maintainer lifts it.
18. **`docs:` step 72 is done.** The feature checklist's row and step 72 read ✅,
    the step's words kept. The journal gains this round's entry: counts before
    and after, what each commit changed, what was kept, and
    that 873 is unproved. `npm run e2e` green. The commit's body closes 861 and
    this plan's issue, and names 873 by its bare number.

## Decision Document

- **A Foreign sheet is told in one place**, beside the hash it is told by.
- **`pathOverlap` owns what keeps a path off the Library folders**, in
  `import-export/`, where both its callers are. It answers a clash or the
  `media` refusal, so `admitFolder` words nothing new; a look asks only whether
  there is one.
- **`isLiveRun` is pure and lives in `src/utils/`**, since both build targets ask
  it, of an import and of a Sync. What a caller does about a live run stays its
  own: a `409`, a poll, a refusal.
- **The look decides whether it is needed.** The route layer says when to look
  and never which folder is out of reach. Reach is read for every folder at once,
  as the router did; the looks go in turn, since one Relocate changes what the
  next may overlap.
- **`linkHeld` answers the Found again check.** The two were never apart.
- **The sheet run's new steps stay inside `createImporter`.** They share its run,
  its log and its storage. Taking the importer apart is a round of its own.
- **`linkedVideoPaths` is log 90's name**, and frees `linkedVideos` for the pairs.
- **Step 72 is ticked with 873 unproved**, since log 90 Q19 ticks it after the
  refactor. The tick says it is built, not that it may be released: the release
  checklist holds that.
- **No route, wire shape, status code, sentence, schema, setting, dependency or
  prototype changes.**

## Testing Decisions

- A good test checks behaviour seen from outside: what is on disk, what the
  library holds, what the review lists, what a route answers. It does not check
  which function did it.
- Commits 1, 3 and 5 are the REDs; the next commit turns each green. Commits 8,
  13, 14 and 15 prove what already works, so they are green when written. Commit
  8 comes before the refactor it guards.
- The safety net exists already: the importer's `heldNoRow`, `heldShowNoRow`,
  `importGuessedHeld`, `foreignSheet` and `foreignBesideUpload` suites and its
  older ones, the writer's `sheetHash`, `createRelocate`'s, `admitFolder`'s two,
  the route suites `relocate`, `playFindsDrive` and `readsFindDrive`, and the
  `driveHandover` end-to-end spec.
- **No claim is removed.** The count is measured against 16014 passing tests.
- Prior art: `fileStamp`'s suite for a pair of helpers told by one value;
  `queueIndexOf`'s for a util both build targets read; `startExport`'s block in
  the client's `api` suite for a refusal resolved in the route's sentence;
  `routes.readsFindDrive`'s own held copy for a run stopped midway.
- Each group ends on the full suite and `tsc -b --force`. A lone failure under
  load in a suite the journal names is rerun alone before it is believed.
  `npm run e2e` runs at the end of group 3, at commit 15 and at commit 18.

## Out of Scope

- **873**, the walk with a real drive and two PCs.
- **A show whose copy fails under its folder's own sheet, tried again by the
  uploaded rows and maybe listed twice.** The journal has it, read from the code.
  It changes behaviour, so it is a `fix:` with its own RED test, 876's twin.
- **The Folder picker never asking whether its film is held by then**, as _Import
  as_ now does. Also read from the code and not reproduced; the same kind of fix.
- **Splitting `createImporter` or `routes/index.ts`**, and the router's
  arguments.
- **The five lint errors** in `routes.resetRoundTrip.test.ts` and
  `EnrichmentReview.test.tsx`, which this build did not add.
- **The other em dashes and long lines** in the touched files.
- Replaced art after a handover, new films without a scan, merging two listed
  folders, a look by itself on Linux, marks per person (log 90's _Out of scope_).

## Further Notes

- **Commits 9 to 12 carry the risk.** If a suite needs more than a rename to
  pass, stop and report rather than edit the claim.
- **Commit 9 changes one timing.** A list read while someone else's look is still
  going now waits for it, even if its own folders are back by then. It answers
  the same.
- No test changes a drive letter. Commit 9 is proved with the candidate paths
  injected, as the build was.
- The release checklist's new step is the next release's to run, and whether to
  release without it is the maintainer's to decide.
- This plan files nothing else. The two likely defects under _Out of Scope_ are
  the maintainer's to file.
