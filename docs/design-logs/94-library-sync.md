# 94: Library sync

> **Initiative:** `library-sync`
> **PRD:** not yet written; step 76 of the build order
> **Handoff:** [`handoff-library-sync/`](../handoff/handoff-library-sync/README.md);
> phase 1 moves its prototype into `docs/handoff/`, corrected as below

This log is the `grill-me` session for **Library sync** (step 76), held against
the code as it stood on 2026-12-26 (`b80e1c51`). It is an immutable snapshot of
that moment. The session ran alone: the maintainer gave a leaning on each of the
handoff's eleven open questions and approved every recommendation in advance,
asking for a 1:1 translation that stays consistent with the codebase's naming,
conventions, patterns and architecture.

It retires logs 41 (Link or copy), 45 (Add and sync), 48 (Add a show folder), 54
(Scan new folders), 65 (Show folder title) and 76 (Whole add) as screens and
choices. What they settled about **Linked videos**, the **Folder layout** and the
**Layout fill** stands. It narrows log 58's rule that a run in review holds the
sheet of every folder it read (Q21).

## Background

What exists, read off the code:

- **Two runs, two domains.** `createImporter` holds the **Current run** and its
  **Problems**, `createEnrichment` the **Current enrichment run** and its
  **Decisions**. Each lives in the server's memory, is polled every 500 ms by a
  hook inside its own screen, and is let go by _Finish_ or _Done_.
- **The hand-off between them is the client's.** _Finish_ replaces `/import` with
  `/enrich?added=<startedAt>`. Nobody finishes, nothing is fetched.
- **`cancel` erases the importer's run**: `current` answers `null` at once. There
  is no cancelled state to draw.
- **`found` counts folders walked**, and `total` is known only after the walk.
  Nothing counts videos checked.
- **A loose video is one line in the Activity log**, a count for the whole folder.
  `off-layout` folders are Problems already.
- **The Tree memory keeps a screen's state per history entry**, so Back finds it
  as it was left. The **Movie form** keeps its fields in component state.
- **The column screens share `MaintainerLayout`** at the **Page measure**, 880px.
  Movie is 1000px, Series 1100px. The **Back button** is pinned in the corner.
- **ESLint is configured and nothing runs it**: no script, no hook, no CI step.
  Over the code it finds 5 errors and 141 warnings.

## Problem

1. Four ways put a title in the library (a form, two scans, a spreadsheet), each
   with its own screen, options and review, and details are a fifth press.
2. A run belongs to the screen that started it.
3. Every screen picks its own width, so content moves sideways between them.

## Questions and Answers

### The handoff's open questions

1. **Removing a folder that holds titles?** ✅ **Refused, in one sentence.** The
   unreachable drive is not a trap: _Delete_ needs no disk, and Manage library has
   the _Can't be reached_ chip and a bulk delete, so it is chip, select, delete,
   remove. A drive under a new letter is Relocated by itself (log 90). ❌ Removing
   the titles with the folder: an unplugged drive would cost its watch history.

2. **Who retries details?** ✅ **Fetch details, in Manage library.** A sync asks
   TMDB only for titles that run added, and of those only the ones with a **Sync
   gap**: a title its folder's sheet filled whole, TMDB's id included, is not
   asked for. It **fills
   gaps and raises no Field conflict**, as today's _Only what's missing_ does.
   Today's `added` scope raises them, and the handoff draws no such Problem.

3. **What does Skip mean?** ✅ **Gone until found again.** Nothing is remembered.
   A folder Problem returns with the next sync if it is still true. A TMDB match
   does not, since its title is no longer new; it stays under _No details_.

4. **A button on a loose video?** ❌ **None.** _Skip_ is its only press.

5. **Where is the folder layout taught?** ✅ **A text button, _How to arrange your
   folders_, under Linked folders' line.** It opens a `Modal` of that name holding
   `FolderShapes` as it is, with two words corrected: _What the scanner accepts_
   goes, since the dialog's title says it, and _a scan_ reads _a sync_. It gains
   one rule in the loose video's own words: _It needs its own folder._

6. **Adding a folder during a sync?** ✅ **Refused by the server**, for an add and
   a remove, with the handoff's sentences. ❌ A queue.

7. **Does a spreadsheet import fetch details?** ❌ **No.** `ImportRun.enrich` goes.

8. **One review for both runs?** ✅ **One: the last finished run's**, whichever.

9. **How do unsaved edits survive Settings?** The form's fields live in component
   state and go with the screen. ✅ **`useFormMemory`, the Tree memory's twin**:
   the form's values and picked files, kept per history entry. _Link a folder in
   Settings_ is a push and Settings' Back a **History step**, so Back lands on the
   same entry with every field as it was. A save, _Cancel_, _Skip this one_ and
   Back out of the form forget it. ❌ A provider above the routes: two edits would
   share one draft. ❌ `sessionStorage`: it cannot hold a picked file.

10. **Only unreachable folders?** ✅ **The button is disabled**, and one line
    under the status says why: _None of your folders can be reached right now._
    With a single folder: _Your folder can't be reached right now._ The list is
    read again when the window regains focus, so plugging the drive in is enough.

11. **Export's code names?** ✅ **All of them become backup**: `POST /api/backup`,
    `types/backup.ts`, `BackupModal`, `useBackup`, `writeBackup`, `backupRows`,
    `backupName`, `backupSummary`, `backupContent`, `backupBody`, and the
    `import-export/` folder on both sides becomes `import-backup/`. The formats'
    wording stays, and so does everything on disk: `familyflix-collection_…`,
    `_meta/`, the cells. An old Export still imports.

### The handoff against the code

12. **What in the handoff cannot be built as drawn?** Six things, corrected in the
    prototype in phase 1:
    - **Back is inline, beside the heading**, with the lede indented 58px to clear
      it. The app's **Back button** is pinned in the corner on every screen, so
      the heading stands at the column's edge. ✅ The app's Back stays, the lede is
      not indented, and a column opens `s4` down, on Back's line, not `s6`.
    - **"Checked 121 of 304 videos" needs a total** that is unknown until every
      folder is walked. ✅ Until then the stat line is not drawn, the bar is empty
      and the current folder still moves. It is the household's own rule: nothing
      in place of what has not loaded.
    - **`Search by title` only raises a notice.** ✅ It opens today's `TitleSearch`
      in the row's face; what it finds redraws the row as `several`.
    - **A refused TMDB key has no note.** ✅ The enrichment's own sentence, _TMDB
      refused the key._, with _Add a key_. A connection lost midway reads as
      offline.
    - **The series edit's episode files have no refusal.** ✅ The same notice,
      under _Add episode files_. Picks inside a linked folder are still taken.
    - **`Take out of library` trusts the row.** See Q22.

13. **The refusals the handoff does not list?** ✅ **Today's sentences stay**: _No
    folder at that path._, a spreadsheet not found, not readable or with no title
    column, and a video another title already plays.

14. **The Activity log?** ❌ **Gone from both runs, as drawn**, and from the
    importer with it: nothing would read it. One of its lines hid a missing title,
    a **Title folder** that could not be read, so that becomes a `failed` Problem.
    Doubled places, unknown genres and unread cells are no longer told; none of
    them costs a title. `LogConsole` stays for _Fetch details_.

### The run

15. **Who runs the two stages?** ✅ **A sixth domain, `server/src/sync/`**, over
    the importer and enrichment, handed to `createApiRouter` like the others. The
    **Current sync** is one snapshot, whatever it reads, so the second stage does
    not wait for a screen. ❌ The client chaining two runs: closing the window
    between them would lose the details. ❌ The importer calling TMDB: Bulk import
    reads nothing online, and that boundary is worth keeping.

16. **And _Fetch details_ beside it?** ✅ **A second `createEnrichment`**, the
    sync's own. One instance holds one run, so a Fetch details started from Manage
    library would drop the review's TMDB matches. The two may run at once: each
    writes title by title. A **Factory reset** is refused for either, and the
    **Ordered shutdown** stops both.

17. **What does the client hold?** ✅ **`SyncProvider`, in `src/App/`**, above the
    routes and inside the Snackbar stack, read through `useSync`. It reads
    `/api/sync/current` once as the app opens, polls only while a run is live, and
    raises the notice when a run ends away from `/sync`, Settings included, as
    drawn.

18. **What is "checked"?** ✅ **A video the run has settled**: held, imported, left
    out or filed as a Problem. The walk stays whole before the imports, because a
    film moved between folders is matched across all of them.

19. **What does Cancel keep?** ✅ **Every title already added, and each folder
    whose titles are all through.** Imports go folder by folder, and a folder is
    stamped as its last one settles, which makes _The folders checked so far were
    kept_ true. The snapshot stays, `phase: 'cancelled'`, until the next start.
    The attention count goes back to the last finished run's.

20. **Does the review outlive the app?** ✅ **Yes: `last_sync`, one row, migration 23.** The handoff draws _Last synced yesterday · 4 need attention_, and
    FamilyFlix is closed at night. It holds the finished run, what its Problems
    need to be settled, and when it ended; it is written as a run finishes and as
    each Problem settles, read at start, and erased by a Factory reset. The
    migration seeds its date from the newest `scanned_at`, so a library in use does
    not read _Not synced yet_.

21. **When do the folders' sheets catch up?** Today a run in review holds every
    sheet it read until _Finish_. There is no Finish now, and a held sheet would
    miss what the family watches for days. ✅ **Only a folder with an unsettled
    `differs` is held**, until its last one settles, the next sync starts or the
    app quits. Every other sheet is written as the run ends.

22. **Can a day-old row still be pressed?** ✅ **Every press asks the disk again**,
    and most do. `takeOutFilm` does not: with the file back in place it would still
    take the film out, history and all. It asks first, as `takeOutShow` does, and a
    film whose video is there only drops its row.

23. **How is a loose video found?** ✅ **`LayoutWalk.loose` names each one**, and
    each files a `loose` Problem titled by its filename, the reason spelling its
    folder as the **Folder key** would. One a title already plays, or one **Left
    out**, files nothing.

### Linked only

24. **What replaces a video on an edit?** ✅ **A path.** The **Path bridge** reads
    the pick's, `/api/library-folders/containing` says whether it is in a linked
    folder, and the save posts the path, which the server checks again. No route
    takes a video's bytes. The video replaced becomes a **Left-out video**, so the
    next sync does not add it as another film. A browser has no Path bridge, so
    there the slot draws what it holds and no picker.

25. **Which add-only parts go?** ✅ `POST /movies` and `POST /series`, `/show-folder`,
    `/film-folder` and their readers, the **Kind tabs**, the **Show folder pick**,
    `EnrichCheckCard`, `ImportModeChoice`, `useImportMode`, `useFilmFolderPick`,
    `useShowFolderPick`, `addLeaving`. The form keeps four jobs: the two edits and
    the two Resolves. A record that is gone steps to its **Landing**; there is no
    add to fall back on. `/add` becomes `/edit`, `AddMoviePage` `EditTitlePage`.

26. **Copied titles?** The household's library has none. **This repo's own dev
    library has 28 copied films and 93 copied episodes**, so "nothing was ever
    copied in" is not true of it. ✅ The code that reads a copied video goes, and
    `ImportMode` with it. ❌ No migration deletes a row, and `video_folder_id` stays
    nullable: rebuilding two central tables would guard against nothing. A copied
    row reads as a missing video. The dev library is reset or seeded again by the
    maintainer; `db:seed-series` links its videos from then on. _Added in
    FamilyFlix_ goes from the **Library tree**.

### The screens

27. **Where do they live?** ✅ A new feature, `features/library-sync/`, holds the
    folders, the Sync card, `SyncRun` and the review. `features/settings/`'s
    `LibrarySection` becomes `LibrarySettings` and composes them. `/sync` is the
    run, `SyncPage`. `/settings/folders` goes.

28. **How does the path field take focus?** ✅ **`/settings?add=folder`**, from the
    empty home, the import and the edit's notice.

29. **When is the home empty?** ✅ **When the library holds no title at all**, on
    every tab. A body that lands empty with nothing filtering it asks for the count,
    draws nothing until it answers, then the empty home or the tab's own line. A
    filled library never makes that read.

30. **How is a date said?** ✅ `syncLine`'s wording moves to `utils/timeAgo`: _just
    now_, _5 minutes ago_, _today_, _yesterday_, _3 days ago_, and past six days the
    date.

31. **What is TMDB called?** ✅ **Fetch details, on every surface.** **Sync** now
    means the library's. In the code `syncSeries` and its like follow; the domain
    keeps **Enrichment**. The scopes `all`, `missing` and `added` go: `single` and
    `picked` are left.

### Layout

32. **The page column?** ✅ **`primitives/PageColumn`**, with `hero`, `layer` and
    `row`, used by `MaintainerLayout` and by the Movie, Series, Season and Playlist
    pages. The tokens join `tokens/layout.ts`. Every page is 960px: Settings and its
    like gain 80, Movie loses 40, Series 140. Dialogs that were 600 and 680 are 640.

33. **The gutter?** ✅ **Every vertical scroller says `scrollbar-gutter: stable`**,
    menus and lists included. A page's says `stable both-edges`, as today, so its
    column stays centred in the window.

34. **How is it enforced?** ✅ **An ESLint rule of our own, `familyflix/page-layout`**,
    in `eslint-rules/`, reading the CSS in styled-components' templates. It fails on:
    - L1: a `max-width` of 700px or more, or a page token read elsewhere
    - L2: `margin: 0 auto`
    - L3: a literal `130px` padding
    - L4: a literal dialog width, 560 to 900px
    - L5: a vertical scroller with no stable gutter

    The tokens themselves are pinned by the theme's suite. `npm run lint` is new,
    run by `lint-staged` on what is committed and by the release workflow on
    everything. That workflow runs on a tag alone, so the hook is what catches it in
    time. The 5 errors ESLint has today are fixed first; warnings do not fail.

### Proof and documents

35. **What proves it?** ✅
    - `createSync`: both stages, no key, offline, a refused key, a connection lost
      midway, cancel in each stage, a review restored after a restart and after a
      cancel, a Fetch details beside it, busy.
    - The importer's suites on Link alone; `loose`; the folder stamps; `takeOutFilm`.
    - `SyncProvider`: attach, survive a screen change, one notice, none on `/sync`.
    - `LibrarySettings`, `SyncRun`, `ImportFlow`, `MovieForm`: every state the README
      lists is a named test: no folders, one not synced, several, one unreachable,
      all unreachable, checking, fetching, cancelled, up to date, titles added, needs
      attention, no key, offline, spreadsheet refused.
    - `useFormMemory`: values and files back after Settings, gone after a save.
    - `pageLayout`: each rule, over a passing and a failing template.
    - `librarySync.spec.ts`, new: empty home, add a folder, leave, the notice, the
      review, a cancel. `linkAndScan`, `scanAllFolders` and `syncTheLibrary` become
      one helper, and the ten specs follow.
    - By eye against the prototype: each state, by keyboard, with reduced motion.

36. **Which documents change?** ✅ This log, the checklist (step 76, 🚧) and the
    glossary now. Phase 1: the prototype and `COMPONENT-SPEC.md`. Phase 10:
    CLAUDE.md (six domains, the import mode, the movie form, the lint gate), the
    README's structure and the release checklist. Ticked ✅ after the refactor.

## Design

### Types

```ts
// src/types/sync.ts
export type SyncSource = 'folders' | 'sheet';

/** `first`: checking folders, or reading rows. `second`: details, or adding. */
export type SyncPhase = 'first' | 'second' | 'cancelled' | 'finished';

/** Why details were not fetched; `null` when they were, or none were due. */
export type DetailsSkipped = 'no-key' | 'refused-key' | 'offline';

export interface CurrentSync {
  id: string;
  source: SyncSource;
  phase: SyncPhase;
  /** The stage a cancel stopped; `null` until then. */
  cancelledIn: 'first' | 'second' | null;
  startedAt: string;
  finishedAt: string | null;
  /** On an import alone: its file, and how many rows it has. */
  sheet?: { path: string; rows: number };
  done: number;
  /** `null` until counted: no stat line is drawn. */
  total: number | null;
  /** A folder's path, then a title. */
  currentItem: string;
  /** The Library folder being read, whose row says _Checking…_. */
  folderId: string | null;
  added: number;
  foldersChecked: number;
  unreachable: string[];
  detailsSkipped: DetailsSkipped | null;
  /** How many Problems it ended with: the review's face over the done one's. */
  raised: number;
  problems: SyncProblem[];
}

// PROBLEM_KINDS gains 'loose', 'several' and 'none'
export interface SyncProblem extends ImportProblem {
  /** Set on `several`: a card each, `Movie · 1963 · Drama`. */
  matches?: Candidate[];
  /** Set on `several` and `none`: the search box's prefill. */
  query?: string;
}

// server/src/sync/createSync/createSync.ts
export interface Sync {
  start(from: { source: 'folders' } | { source: 'sheet'; sheetPath: string }):
    Promise<StartSyncOutcome>;
  current(): CurrentSync | null;
  /** The last finished run, what Settings' line and count read. */
  last(): CurrentSync | null;
  cancel(): Promise<void>;
  dismiss(ids: readonly string[]): CurrentSync | null;
  /** The importer's presses, passed on, then the two of its own. */
  pickMatch(id: string, tmdbId: number): Promise<PickOutcome>;
  searchMatch(id: string, query: string): Promise<SearchOutcome>;
}

// src/App/useSync/useSync.ts
export interface SyncState {
  current: CurrentSync | null;
  last: CurrentSync | null;
  /** Until the first read answers, no status line is drawn. */
  loading: boolean;
  start: (from: StartSync) => Promise<void>;
  cancel: () => Promise<void>;
}

// src/features/movie-form/useFormMemory/useFormMemory.ts
export function useFormMemory(): {
  held: FormDraft | null;
  keep: (draft: FormDraft) => void;
  forget: () => void;
};

// src/tokens/layout.ts, beside contentMeasure and backSize
pageMeasure: '960px',
modalMeasure: '640px',
heroTop: '130px',
ledeGap: '28px',
sectionGap: '32px',
cardPad: '20px',
cardPadLarge: '26px',
cardPadResult: '30px 28px',
```

Routes: `POST /api/sync`, `GET /api/sync/current`, `GET /api/sync/last`,
`POST /api/sync/current/cancel`, and the Problem presses under
`/api/sync/problems/…`. Gone: `/api/import…`, `/api/library-folders/scan`.

### The units

| Unit                                                              | Where                          | Change                                      |
| ----------------------------------------------------------------- | ------------------------------ | ------------------------------------------- |
| `createSync` (new)                                                | `server/src/sync/`             | the two stages, the last run                |
| `lastSync` (new)                                                  | `server/src/library/lastSync/` | migration 23's one row                      |
| `createImporter`                                                  | `server/src/import-backup/`    | Link alone, counts, stamps, `loose`, no log |
| `createEnrichment`                                                | `server/src/enrichment/`       | gaps only for a sync; two scopes            |
| `walkLibraryFolder`                                               | `server/src/media/`            | `loose`                                     |
| `admitFolder`                                                     | `server/src/import-backup/`    | the busy refusal                            |
| `SyncProvider`, `useSync` (new)                                   | `src/App/`                     | the run, above every screen                 |
| `LinkedFolders`, `FolderRow`, `ArrangeFoldersDialog`              | `src/features/library-sync/`   | the folders card                            |
| `SyncCard`, `SyncRun`, `SyncProgress`, `SyncReview`, `ProblemRow` | `src/features/library-sync/`   | the button, the run, the review             |
| `LibrarySettings` (was `LibrarySection`)                          | `src/features/settings/`       | composes them over three rows               |
| `NetworkSection`                                                  | `src/features/settings/`       | the key and its test, nothing else          |
| `ImportFlow`                                                      | `src/features/import-backup/`  | setup only                                  |
| `BackupModal`, `useBackup`                                        | `src/features/import-backup/`  | renamed                                     |
| `EnrichmentFlow`                                                  | `src/features/enrichment/`     | _Fetch details_, two scopes                 |
| `TitleSearch`                                                     | `src/components/`              | moves up: two features draw it              |
| `MovieForm`, `useFormMemory` (new), `VideoRefusal` (new)          | `src/features/movie-form/`     | four jobs, the notice, the draft            |
| `EmptyHome` (new)                                                 | `src/features/library/`        | the empty shelves                           |
| `PageColumn` (new)                                                | `src/primitives/`              | the one column                              |
| `pageLayout` (new)                                                | `eslint-rules/`                | the lint rule                               |

Deleted: `LibraryFoldersPage`, `LibraryFolders`, `useFolderScan`, `foldersToScan`,
`FolderPicker`'s list in setup, `ImportSetup`'s choices, `ImportProgress`,
`ImportReview`, `useImportRun`, and Q25's and Q26's.

```mermaid
stateDiagram-v2
  [*] --> first: Sync library, Add folder, Start import
  first --> second: titles with a Sync gap, or rows read
  first --> finished: nothing to fetch, no key, offline
  second --> finished
  first --> cancelled
  second --> cancelled
  finished --> review: Problems raised
  finished --> done: none
  cancelled --> first: Sync library
  review --> first: the next sync
```

### Chosen and rejected

- ✅ A `sync/` domain; ❌ a client chain; ❌ an importer that goes online.
- ✅ A second enrichment for the sync; ❌ one shared run.
- ✅ The last run in the database; ❌ in memory alone, forgotten each night.
- ✅ A draft per history entry; ❌ a provider, ❌ `sessionStorage`.
- ✅ The app's pinned Back; ❌ the prototype's inline one.
- ✅ Copied rows left alone; ❌ a migration that deletes them.
- ✅ An ESLint rule in the commit hook; ❌ in the release workflow alone.

## Implementation Plan

1. **Prototype.** The handoff's files into `docs/handoff/`, Q12's corrections,
   `COMPONENT-SPEC.md`.
2. **The column.** ESLint's 5 errors, the tokens, `PageColumn`, the gutters, the
   rule, `npm run lint` and its hook. Demo: no screen moves sideways.
3. **The thinnest sync.** `createSync` over the folders alone, `SyncProvider`,
   `/sync` running and done, one button in Settings. Demo: leave, come back.
4. **Details and the review.** The second stage, the matches, `loose`, the quiet
   notes, Cancel, `last_sync`.
5. **Settings and the empty home.** `LibrarySettings` whole. The Library folders
   page and both scans go.
6. **Import from spreadsheet.** Setup, then the same run. The old import screens,
   its log and the import mode go.
7. **The form.** Paths only, the notice, the draft, `/edit`. The add goes, and what
   read a copied video.
8. **Fetch details.** The name everywhere, two scopes, Network's row gone.
9. **Back up library.** The renames, alone, so the diff reads as one.
10. **The walk.** Every state by eye, the e2e run, the documents.

## Trade-offs

- **Easier:** one way in, one run, one review. A new kind of Problem has one place
  to go, and a new screen gets its width by using `PageColumn`.
- **Harder:** the last review is stored, so a change to a Problem's shape must read
  yesterday's or drop it. Two enrichments are alive.
- **Accepted:** a TMDB match left unsettled goes when the next sync ends, and adding
  a folder starts one; its title stays under _No details_. A person no longer sees
  that a second poster was ignored. A video outside every folder cannot be used
  without linking its folder. A browser cannot replace a video.
- **Not measured:** the walk before a total is known, on a slow network drive.
  Phase 3 does, at 10,000 titles.
- **Out of scope:** _Show folder_, moving any file, queueing a folder, remembering a
  Skip, retrying details in a sync, rebuilding the two tables.
