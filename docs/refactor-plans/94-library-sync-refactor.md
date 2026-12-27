# Refactor plan: Library sync, the review in its own feature, one importer with one way to run it, one face per unit, the last retired words, and the docs that close step 76

> Source initiative: `library-sync`, issue 910 (step 76).
> Shipped by issues 911 (the prototype) to 931 (the walk), `a7b17ff2` to `a707119b`.
> Design log: `docs/design-logs/94-library-sync.md`.
> PRD: `docs/PRDs/94-library-sync.md` (910). Plan: `docs/PRDs/94-library-sync-plan.md`.
> This is the initiative's closing round: it ticks **Library sync** and closes issue 910. Filed as issue 932.
> Planned alone, every recommendation approved in advance, on the standing
> instruction: _keep the codebase consistent with our naming and code
> conventions, patterns and architecture._

## Problem Statement

`library-sync` shipped every phase of its plan. At `a707119b` the journal records
15756 passing tests across 1173 files (one skipped), a clean `tsc -b --force`, a
lint with no error and twelve passing end-to-end specs.

Read against log 94, `COMPONENT-SPEC.md` and the house's rules, the build is what
was decided, with one sentence that is not. What it left is mostly the old
import, still holding up the new one.

### 1. The review is drawn by another feature

`SyncReview` takes `ProblemRow`, `FolderPicker`, `MatchPicker`, `StatTile`, the
**Review groups** and the kinds' labels from `features/import-backup/`. Nothing
else draws any of them: the import's own review went in issue 925.
`COMPONENT-SPEC.md` already puts `ProblemRow` and `FolderPicker` in
`features/library-sync/`. `reviewGroups` also keeps a filter that its one caller
always passes as `'all'`, having filtered already.

### 2. Wire calls sit higher than the rule allows

`addLibraryFolder`, `removeLibraryFolder`, `bringBackLeftOut` and
`fetchLibraryFolders` are in `src/api/`, which is for a call two features share.
Since the **Library folders page** went, only `library-sync` makes them. Each
spells the same endpoint for itself, and three read a refusal the same way.

### 3. The importer has two ways to run, and the app uses one

This is the largest thing left over. A run can be started with or without a
`watch`, and a press can be handed the `filed` Problems or fall back on the
**Current run** in review. The app always watches and always hands them over: the
sync is the importer's one caller. The other way is kept alive by the suites
alone, and it behaves differently: it holds every folder's **Library sheet** until
a close that no screen can press any more, and stamps folders the watched run
leaves to `recordDiffering`.

- **All 74 suites of `createImporter` wait on the unwatched way**, through an
  `untilReview` written out in each, 68 of them byte for byte the same.
- About 150 presses in 17 of them go to the run rather than to what it filed.
- `ImportRun` still counts what was found, matched and done, for a screen that is
  gone. It and `ImportPhase` are in the shared `types/`, though only the server
  reads them.

So most of the importer's proof is of a path no household takes.

### 4. The run's screen is four components in one file

- `SyncRun.tsx` holds the running, cancelled and done faces beside the screen that
  picks one. Log 94 named `SyncProgress` as a unit.
- `SyncReview` takes styles from `SyncRun`, which imports `SyncReview`: a circle.
- The **Quiet note** with _Add a key_, and the _Done_ and _View library_ row, are
  written in both.
- `SyncReview` has two styles files, one overriding the other, since the first was
  the old review's. Its section, forty lines deep in the list, is a unit of its own.
- `ImportSetup` borrows the **Linked folders** card's styles for its path field, and
  both spell its 50px. `import-backup/pathField.styles.ts`, made to be shared, has
  one user left.

### 5. One thing said in several places

- **Which kinds are a TMDB match** (`several` or `none`) is asked by hand in
  `createSync`, `lastSyncRow` and `SyncReview`.
- **The way to `/sync`** is spelled in four places with its `{ fromSettings,
review }` state, which `SyncRun` reads back through a cast.
  `/settings?add=folder` is spelled in three. The house has a path util for every
  other such destination.
- `isLiveSync`, `spellWhen` and `syncHeadline` are the only utils missing from the
  `utils/` barrel, and the client imports each by its path.

### 6. A sentence that is not what log 94 settled

Q30 settled how a date is said: _just now_, _5 minutes ago_, _today_, _yesterday_,
_3 days ago_, and past six days the date. `spellWhen` kept the older wording. A
sync at breakfast reads _Last synced 540 minutes ago_ in the evening, and one
three days old reads as its date, where the handoff has _3 days ago_.

### 7. Retired words, on screen and in the code

- The **Library tree** says _Not scanned yet_ for the folder that Settings, one
  screen away, says is _Not synced yet_.
- The Reset dialog says _scanning the folder again_ and _Your exports_.
- `importBody` reads no import: its three readers are the presses on a sync's
  **Problems**. Those routes stand in two places, 700 lines apart, the second under
  a comment explaining that "importer" there means the sync.
- `LogKind` and `LogLine` are in the importer's types; only a **Fetch details** logs.
- Docblocks in `ProblemRow`, `FolderPicker`, `StatTile` and `InfoRingIcon` name
  screens that are gone, and several were edited without being rewrapped.

### 8. The documents

- `COMPONENT-SPEC.md` names `features/settings/LibrarySettings`; the unit is
  `LibrarySection`, beside `NetworkSection`, `DisplaySection` and the rest.
- The feature checklist's row reads ⏳ and step 76 reads 🚧.

### Considered and kept

- **`LibrarySection`'s name.** Log 94 Q27 renamed it `LibrarySettings`. Its five
  siblings are all `<Group>Section`, so the code is the consistent one and the spec
  is corrected. The prototype's `feat.LibrarySettings` stays, as `feat.ExportModal`
  does for `BackupModal`.
- **`features/import-backup/`** for a folder that will hold the Backup alone. Log 94
  Q11 named it, and it mirrors the server's domain.
- **`createImporter`'s and `routes/index.ts`' size**, about 4300 and 3800 lines. Each
  is older than this step and a round of its own. This one makes both shorter.
- **`updateFace`'s own _Last checked_ wording**, with its hours. It is log 22's, and
  its suite pins it.
- **`refusalSentence`'s callers outside the folders.** They differ in the statuses
  they answer.
- **The 13px `danger` line, written in a dozen units.** Most are older than this step
  and differ in tag, margin and line height. Only what one file's split makes shared
  is shared here.
- **`useReadSyncAgain` and `useSyncAdded` outside a provider.** Each says why.
- **`LandscapeIcon` and `TableIcon`**, unused since before this step.
- **`createApiRouter`'s positional arguments**, as plans 58 and 90 kept them.
- **Each suite's own harness**, as plan 89 kept it. Only the wait is shared here,
  because every one of them must change with the importer.

## Solution

One round in seven groups, each leaving the suite green and the typecheck clean:

1. **The words**: the date as log 94 settled it, and the retired words off the
   screen. The only visible changes of the round.
2. **The review comes home** to `features/library-sync/`, with the folders' calls.
3. **One home for what is said in several places.**
4. **One face per unit** on the run's screen.
5. **One way to run the importer.**
6. **The routes and types** by the names they now have.
7. **Comments and documents** that close step 76.

No route, body, setting, dependency, migration or stored shape changes, and no
pixel does. A **Last sync** kept by the version before this round reads after it.

## Commits

Every commit is titled `<type>: [library-sync] issue #932 <description>`. Each
runs the suites of the units it touches; each group ends on the full suite and
`tsc -b --force`. A unit is moved with `git mv` in a commit that changes nothing
else about it, so the diff reads as a move.

### Group 1: the words

1. **`test:` when a sync was, RED.** `spellWhen`'s suite gains log 94 Q30's ladder:
   _just now_ under a minute, _N minutes ago_ under an hour, _today_ for the rest of
   the same day, _yesterday_, _N days ago_ from two to six, and the date from seven,
   with the year when it is another one. Days are calendar days, on both sides of
   midnight and across a clock change.
2. **`fix:` a sync's date is said as settled.** `spellWhen` follows. A time under an
   hour old keeps its minutes across midnight, as now.
3. **`docs:` the prototype says synced.** `feat.LibraryTree`, `page.SettingsPage` and
   the walkable `FamilyFlix.dc.html`: _Not synced yet_; _syncing the folder again
   brings its titles back as they were_; _Your backups_. The handoff folders are
   snapshots and stay.
4. **`test:` the last retired words, RED**, in the `libraryTreeView`, `ManageLibrary`
   and `ResetDialog` suites.
5. **`fix:` the last retired words.** The three sentences, and nothing else. The
   `scanned` field and the `scanned_at` column keep their names: they are on the wire
   and on disk.

### Group 2: the review comes home

6. **`refactor:` the review's units move.** `ProblemRow`, `FolderPicker`,
   `MatchPicker` and `StatTile`, each with its suites, go to
   `features/library-sync/`. Only import lines change.
7. **`refactor:` the review's view.** `importView` moves and becomes `reviewView`,
   beside `syncView`. `reviewGroups` loses its filter, and its suite the cases that
   only turned it. `library-sync` now imports nothing of `import-backup`.
8. **`refactor:` the folders' calls join the feature.** The four calls move from
   `src/api/` into the feature's `api/`, over one endpoint and one reader for a
   refused status. Their outcomes and sentences stay as they are, and their claims
   move into the feature's `api` suite. `pressSyncProblem` and `dismissSyncProblems`
   stay in `src/api/`: the **Movie form** dismisses too.

### Group 3: one home for each fact

9. **`refactor:` one word for a TMDB match.** `utils/` gains `isMatchKind(kind)`, with
   its test, and `createSync`, `lastSyncRow` and `SyncReview` ask it.
10. **`refactor:` one way to the run.** `utils/` gains `syncPath`, with its test: the
    path, what builds the state a screen sends with it, and what reads that state back,
    answering the plain opening for one it does not know. The provider, the Sync card,
    the status line, the import's setup, `formJob` and `SyncRun` use it, and the cast goes.
11. **`refactor:` one way to add a folder.** `utils/` gains `addFolderPath()`, with its
    test, for the **Empty home**, the import's setup and the form's **Video refusal**.
12. **`refactor:` the barrel is whole.** The sync's utils join the `utils/` barrel, and
    the client imports them from there. The server keeps importing by path, as it does
    every util.

### Group 4: one face per unit

13. **`refactor:` the end of a run is drawn once.** `library-sync` gains `QuietNote`
    (the note and its _Add a key_) and `EndActions` (_Done_ and _View library_), each in
    its folder. The done face and the review draw both, keeping each its own margins.
14. **`refactor:` a face each.** `SyncProgress`, `SyncCancelled` and `SyncDone` leave
    `SyncRun` for their own folders with their own styles. `SyncRun` keeps what it is for:
    which run, which face, and where its ways out lead. `SyncRun`'s suite passes unedited:
    it is the net, and stays whole there. The circle between it and `SyncReview` is gone.
15. **`refactor:` the review's section and styles.** `ReviewSection` leaves `SyncReview`:
    a title, a hint, its rows and groups, its _Skip all_. The two styles files become one,
    each override folded into the value it ends at. The review's suites pass unedited.
16. **`refactor:` the path field's furniture.** `library-sync` gains
    `pathField.styles.ts`, on `filesCard.styles.ts`' precedent: the label, the row, the
    note and the field's height, for the **Linked folders** and the import's setup.
    `import-backup/pathField.styles.ts` folds into the **Backup dialog**'s styles, its one
    user.

### Group 5: one way to run the importer

17. **`test:` one wait for the importer's suites.** `server/src/test-support/` gains
    `runToEnd`, with its test. It starts a scan or a sheet run with a watch, does at the
    end what the sync does (`recordDiffering`), and answers what the run came to: its
    **Problems** and what it `filed`. It fails with a sentence when no end comes. Two
    suites use it, to prove its shape.
18. **`test:` the scan's suites wait through it.** Their `untilReview`s go. Setup
    changes, claims do not.
19. **`test:` the sheet's suites wait through it**, the same way.
20. **`test:` the presses are handed what was filed.** The 17 suites that press pass
    `filed`, as the sync does.
21. **`test:` what only the unwatched run did.** A claim about sheets held through a
    review, or about a run's own counters, is one of three things: moved onto the watch
    when the sync relies on the same fact (`livePoll`, `tallies`), found already held by
    `createSync`'s suites, or retired. The commit's body names each, and which it was.
22. **`refactor:` a run is always watched.** `watch` is required on both starts, and the
    branches for a run without one go. The suites pass unedited.
23. **`refactor:` a press is always handed its Problems.** `filed` is required on the
    eight presses. The run that stood in for the Problems goes, and so does the fallback
    on the **Current run**: a press works on `filed` alone.
24. **`refactor:` the importer says only whether it runs.** With nothing in review to
    keep, a run that ends is let go at once. `current()` becomes `running()`, which is all
    the sync asks. `ImportRun` leaves the shared types with `ImportPhase` and the counters
    nobody reads; what is left is the importer's own, unexported. The starts answer
    nothing, as nobody reads the snapshot.

### Group 6: the routes and the types

25. **`refactor:` the readers are named for their route.** `importBody` becomes
    `syncProblemBody`, with its suite.
26. **`refactor:` a sync's routes stand together.** The presses on one **Problem**, its
    detail and its **Resolve** move beside the other `/api/sync` routes, their order among
    themselves kept, and the comments say _sync_ where they mean it. Nothing in a handler
    changes, and the route suites pass unedited.
27. **`refactor:` a log line is Enrichment's.** `LogKind` and `LogLine` move to the
    enrichment types. The types barrel is unchanged for its importers.

### Group 7: comments and documents

28. **`refactor:` comments match the code.** The docblocks named under 7, the ones this
    step edited without rewrapping, and any suite docblock that sends a reader to
    `/settings/folders`. No code moves.
29. **`docs:` the glossary and the spec.**
    - **Current run** (updated): in the importer's hands only while it walks and adds;
      it has no review. **Import phase** (retired). **Quiet note** (updated): drawn by
      `QuietNote`. **Problem** (updated): a TMDB match is told by `isMatchKind`. **Not
      synced yet** is the one wording for a **Library folder** no run has read.
    - `COMPONENT-SPEC.md`: `LibrarySection` under its real name, `FolderRow`'s props as
      they are, and the units of group 4.
30. **`docs:` step 76 is done.** The feature checklist's row and step 76 read ✅. The
    journal gains this round's entry: counts before and after, what each group changed,
    every claim retired in commit 21, what was kept, and the open list below. The
    commit's body closes 910 and this plan's issue.

## Decision Document

- **`library-sync` owns everything about a run**: its folders, setup, screen, review and
  calls. After group 2 it imports nothing of another feature. Settings composes
  it, the form dismisses through `src/api/`.
- **A Problem's kinds and labels stay in the shared types and the review's view.** The
  kinds are on the wire; the labels are the pills'.
- **`syncPath` is a util, not a constant in the provider.** Two features and the
  provider use it, and every other shared destination is a util already.
- **The state on the way to `/sync` is read, not cast.** A history entry survives a
  reload, so its shape is input like any other.
- **`Importer` after group 5**: `start(sheetPath, watch)`, `scan(folders, watch)`,
  `running()`, `cancel()`, `flushSheets()`, and the eight presses, each taking `filed`.
  It keeps nothing about a run that has ended but the sheets a `differs` still holds.
- **What the watched run does is unchanged**: when a folder is stamped, when a sheet is
  let go, what a cancel keeps, what `ended` is told. Group 5 deletes the other
  behaviour; it does not merge the two.
- **`runToEnd` stands for the sync, not for the old review.** It does what `createSync`
  does at a run's end and nothing more, so a suite that passes with it proves the path
  the app takes.
- **The stored `last_sync` row keeps its shape**, so its shape number does not move.
- **The faces are named after `SyncRun`'s own states.** `SyncProgress` is log 94's name.
- **Log 94 stands**, but for the one name noted under _Considered and kept_.

## Testing Decisions

- A good test checks what is seen from outside: what is drawn, what a route answers,
  what is in the library and on disk after a run. It does not check which helper did it.
- **Two RED commits**, 1 and 4, for the round's only visible changes. A `test:` commit
  passes the gate while RED; each is followed at once by its `fix:`.
- **Groups 2, 3, 4 and 6 change no claim.** The nets are the `SyncRun`, `SyncReview`,
  `LinkedFolders`, `ProblemRow`, `SyncProvider`, `LibrarySection` and `ImportPage`
  suites, the `App` walks and the route suites. A moved suite changes its import lines.
- **Group 5 changes how the importer's suites are run, not what they claim**, except in
  commit 21, which names every exception. `createSync`'s three suites and
  `routes.sync.test.ts` pass unedited through the group, but for the two places that read
  the importer's `current()`. They already prove the watched path from above.
- If a suite fails when it is given a watch, the difference is a finding: say which
  claim and which behaviour, then settle it in commit 21. Never edit it to pass
  in passing.
- `migrations`, `lastSyncRow` and the `beforeBackup`, `oldBackup` and `newBackup`
  suites pass unedited throughout.
- After group 1 and after group 4, the `librarySync` spec is run alone. After commit 28,
  `npm run e2e` whole, on a quiet PC, and `npm run lint`.
- Prior art: `syncToEnd` for the wait, `filedToResolve` for a run's Problems in a suite,
  `playlistsTabPath` and `enrichPath` for the path utils, `filesCard.styles.ts` for
  shared furniture, and `syncView` for a feature's pure words.
- A lone failure under load in a suite the journal names is rerun alone before it is
  believed.

## Out of Scope

- **Splitting `createImporter` or `routes/index.ts`** any further than this.
- **What the walk left for the maintainer**, except the Reset dialog's words, taken here:
  the Movies tab saying _Your library is empty_ when only series are held; a sync that
  only added episodes to a held show not saying so; _Nothing could be checked_ having no
  face as a run starts; the notice's words when only **Problems** were raised; a snackbar
  for _Take out of library_; keyboard focus after a row leaves the review; Settings taking
  focus in the path field on every return. Each changes what is drawn or done, so each
  wants a decision against the prototype first.
- **Copied titles from an older version**, which read as missing (log 94 Q26).
- **The batch of a hundred on a slow network drive**, and the other release steps the
  walk filed.
- **Any change to what a sync, an import or a press does.**

## Further Notes

- **Group 5 carries the risk, and the value.** Its order is the safety: the suites move
  onto the watched path while both still exist, and only then does the other go. If commit
  21's list grows past a handful, stop and report: it would mean the two paths differ in
  more than sheets, stamps and counters.
- Group 5 touches 74 suites. Commits 18 and 19 may each be split further if a diff grows
  too long to read; none may mix a changed wait with a changed claim.
- Groups 2 to 4 do not depend on group 5, so the round can pause between them with the
  codebase whole.
- In commit 15 an override is folded into the value it ends at, not the one it began
  with: the review's tiles stand 14px over the note, not 28.
- This plan files nothing else.
