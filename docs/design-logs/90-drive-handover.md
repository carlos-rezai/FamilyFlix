# 90: Drive handover

> **Initiative:** `drive-handover`
> **PRD:** not yet written; step 72 of the build order
> **Handoff:** none; nothing new is drawn. The prototype's `addFolder` is
> amended in phase 1 (Q17)

This log is the `grill-me` session for **Drive handover** (step 72), held
against the code as it stood on 2026-12-24 (`aead3890`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the codebase stay consistent with
its naming, code conventions, patterns and architecture. Its input was step 72's
checklist entry, written after a test of the built app that day.

## Background

A drive of movies and series is Synced on the maintainer's PC, then opened on
the parents' PC, which has no internet, by _Import from spreadsheet_.

**What works**, held by `e2e/specs/driveHandover.spec.ts`: every poster,
backdrop, **Season poster**, **Still** and detail travels in the **Title
folders** and each folder's **Library sheet**, a settled **Decision** and an app
closed right after the Sync included; the second PC may see the drive under
another path; each folder comes in by its own sheet; films play; a film added
later arrives alone by _Scan all folders_. A drive of 1,500 films and 60 shows
(1,200 episodes, tiny files, an internal disk) came in in 4 min 40 s.

**What doesn't**, read off the code:

- **False `no-row` rows.** `execute` matches the uploaded sheet against the films
  of every walked folder, and files each unclaimed one, held or not. The Series
  sheet imported after the Movies one listed all 1,500 films. A show is spared
  the **Problem** but logs a false _not in the spreadsheet_ warning.
- **_Import as_ on one adds a double.** `importGuessed` goes to
  `importFromReview`, which never asks whether the title is held.
- **A new drive letter strands the library.** A **Library folder** is its
  absolute path. Under a new letter it is **Unreachable**; adding the new path
  lists a second folder, whose films are all **Already in library**; and the old
  one is `in-use`, so it can't be removed.
- **A stale library overwrites the drive's sheet.** Found in this session, and
  reproduced against `createLibrarySheet`: the writer rebuilds the whole sheet
  from its own library and never asks what is on disk. The drive comes back with
  Heat added; the parents heart another film before scanning; Heat's row is gone,
  and the scan then adds Heat without its details. The spec passes only because
  it scans first.

Log 61 Q6 left a scanned folder's own sheet unread by an upload, since "its
Library sheet is the library". A drive used on two PCs is where that stops being
true. Log 41 Q17 put off **Relocate**, and linked by folder id so that it would
be a one-row write.

## Problem

Plugging in the drive must be enough: nothing false to settle in review, no
double, nothing stranded by a drive letter, and nothing the other PC wrote lost.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `drive-handover`: the review (Q3 to Q5), the
   sheet (Q6, Q7), **Relocate** (Q8 to Q14) and the specs (Q18).

2. **Are the files changed while testing worth keeping?** ✅ **Yes, as this
   step's first commit.** `driveHandover.spec.ts` holds what works, so the fixes
   can't break it. The harness gains `quit`, `LaunchOptions.env` and `anotherPc`;
   `knowsTheLibrary`, `syncTheLibrary`, `posterCard` and `expectArtLoaded` leave
   `resetRoundTrip.spec.ts` now that a second spec needs them. `anotherPc`,
   `expectArtLoaded` and `waitOutOpening` each get a folder of their own, as
   every unit does. No shipping code changed.

### The review

3. **When is a folder no row names a `no-row`?** ✅ **When this run did not read
   it by its folder's own sheet, and its film isn't held.** Held is `heldFilm`'s
   answer over the guessed row, the rules a matched row already goes through; a
   held one is linked, **Found again** if its video was missing, and logged
   _Already in library_. A held show drops the _not in the spreadsheet_ warning
   but is still read for new episodes. ❌ Matching an upload against its own
   folder alone: a sheet kept outside every folder names films in all of them.

4. **A scanned folder whose sheet came from the other PC?** ✅ **Read first, like
   a folder never scanned.** The first pass takes every walked folder with its
   own sheet that is a **New folder** or holds a **Foreign sheet** (Q6). So Heat,
   added on the maintainer's PC, comes in by its row even when the parents upload
   the Series sheet. This amends log 61 Q6 for a Foreign sheet only; any other
   scanned folder's sheet is still the library.

5. **And _Import as_?** ✅ **It asks `heldFilm` at the press.** A title held by
   then is linked, logged _Already in library_ and its row comes off
   (`imported`). That also covers two unnamed folders of one film under _Import
   all as guessed_: the second finds the first. ❌ Trusting Q3 alone: a title can
   become held while the review is open.

### The sheet

6. **How is the other PC's sheet kept?** ✅ **The writer leaves a sheet it
   doesn't know.** `library_folders` gains `sheet_hash` (migration 21): the
   SHA-256 of the Library sheet as this library last wrote or read it. A sheet on
   disk with another hash is a **Foreign sheet**: `writeOne` skips it, and a run
   that reads the folder records its hash and writes on close as today. A hand
   edit in Excel is kept by the same rule until the next scan. With no hash yet,
   the writer writes as it does now. ❌ Merging in the writer: a second importer
   with no review. ❌ The file's modified time: copying a drive changes it.

7. **What is lost meanwhile?** ✅ **Nothing.** What the parents watch before
   scanning is in their library, and reaches the drive when a run has read the
   sheet.

### Relocate

8. **What is it?** ✅ **Re-pointing a listed Library folder's path, keeping its
   id.** Every **Linked video**, **Source folder**, **Left-out video** and **Fill
   record** hangs on the id, so nothing else changes: playlists and Resume
   positions stay.

9. **How is a folder recognised?** ✅ **By its Linked videos.** A path is a
   **Moved folder** when the listed folder is Unreachable and more than half of a
   sample of its Linked videos (up to 20, spread evenly) lie there under the same
   relative paths. ❌ By its sheet: the other PC rewrites it. ❌ By the volume's
   serial number: a native call on Windows and another on Linux. A folder with no
   Linked video needs no Relocate: it can be removed and added again.

10. **Does FamilyFlix look by itself?** ✅ **Yes, on Windows, under the other
    drive letters.** For an Unreachable `E:\Movies` it reads `D:\Movies`,
    `F:\Movies` and so on, and re-points the folder when **exactly one** is a
    Moved folder that clashes with no listed folder. Two (a drive and its backup)
    are left for the maintainer. ❌ Asking first: the parents can't know the
    answer, and the videos just matched are the proof. ❌ Searching whole drives:
    slow, and a renamed folder is the maintainer's doing.

11. **When?** ✅ **When something meets an Unreachable folder:** the Library
    folders list, the **Library tree**, the start of a sheet run or a **Folder
    scan**, and a film's or an episode's playback read, which looks once and
    resolves again before it answers `503`. So the parents press _Play_ and the
    film plays. Calls at the same time share one look. ❌ At launch alone: a drive
    is often plugged in afterwards. ❌ A timer or a drive-event listener: work
    with nobody waiting for it.

12. **And by hand?** ✅ **By adding the folder again**, which is what the
    maintainer tried. `admitFolder`, past its refusals, asks whether the typed
    path is a Moved folder of an Unreachable one; if so it is Relocated and
    answered `200`, with `201` still a new folder. The list redraws that row in
    place, its Left-out count kept. This is also Linux's way, and a renamed
    folder's. ❌ A _Change path…_ button on the **Folder row**: a control for what
    the add row already does.

13. **A library already stranded, both paths listed?** ✅ **Remove the new one
    and add it again.** No video plays from it, so it goes, and the add
    Relocates the old. ❌ Merging two listed folders: a rule for a state Q12 no
    longer lets anyone reach.

14. **Does a Relocate touch the sheet?** ✅ **Yes**, as any **Library change**
    does, so a change that waited for the drive is written. A Foreign sheet is
    left alone by Q6.

### What travels

15. **The maintainer's hearts, ratings and Watched marks?** ✅ **All of them, as
    today.** FamilyFlix has one household and no users, and a **Factory reset**
    gives them back from the same cells. They only fill: a mark is never taken
    off, and the parents' own travel back the same way. ❌ A switch on the import:
    a question on the screen that must ask nothing.

16. **Details and art corrected later?** ✅ **Details already arrive; replaced art
    does not, and stays out of scope.** A scan files a detail the drive's sheet
    holds differently as a **Sheet difference**, the sheet chosen by default, and
    Q6 is what keeps the correction there to be found. A held title keeps the art
    it has: nothing says which of two posters is newer. ❌ Taking the sheet's side
    unasked: it would undo the parents' own edits.

### Import, checks, documents

17. **Several sheets, or none? A check before the drive leaves? What is drawn?**
    ✅ **Nothing new.** One sheet is enough, since each folder brings its own, and
    none is _Scan new folders_ on the Library folders page. Before it leaves, the
    Sync page counts the titles with a **Sync gap** and Manage library's _No
    details_ chip lists the bare ones. FamilyFlix must be closed before the drive
    is unplugged, which is when a waiting sheet is written. The prototype's
    `addFolder` learns to re-point an unreachable sample folder.

18. **What proves it?** ✅ Suites beside each unit, and three more tests in
    `driveHandover.spec.ts`:
    - two movie folders and one sheet, then the second folder's sheet: no
      Problem and no double;
    - the parents heart a film before scanning a topped-up drive: the new film
      still has its details;
    - the drive's path changed after the import, added again: its films play and
      a Resume position is kept.

    The drive letters are proved in the unit's suite with the candidate paths
    injected: a spec can't change a letter.

19. **Which documents change?** ✅ This log, the checklist (step 72 to one line,
    🚧) and the glossary. At build: CLAUDE.md's rule on who writes into a Library
    folder gains the Foreign sheet. Ticked ✅ only after the refactor.

## Design

```ts
// server/src/library/folders/folders.ts
export interface FoldersRepository {
  // …as today
  /** Re-point a folder, its id kept. Throws on a path already listed. */
  relocateLibraryFolder(id: string, path: string): void;
  /** The relative paths of the Linked videos that play from a folder. */
  linkedVideoPaths(id: string): string[];
  /** The hash of the Library sheet last written or read; `null` for none. */
  sheetHash(id: string): string | null;
  setSheetHash(id: string, hash: string): void;
}

// server/src/media/isMovedFolder/isMovedFolder.ts
/** Whether more than half the sampled videos lie under `path`. */
export function isMovedFolder(
  path: string,
  linkedVideos: readonly string[]
): Promise<boolean>;

// server/src/import-export/drivePaths/drivePaths.ts
/** The same path under every other drive letter; none off Windows. */
export function drivePaths(path: string, platform?: NodeJS.Platform): string[];

// server/src/import-export/createRelocate/createRelocate.ts
export interface Relocate {
  /** Look for every Unreachable folder under the other drive letters. */
  lookForMoved(): Promise<void>;
}

// server/src/import-export/admitFolder/admitFolder.ts
export type FolderAdmission =
  | { kind: 'added'; folder: LibraryFolder }
  | { kind: 'relocated'; folder: LibraryFolder }
  | { kind: 'refused'; refusal: FolderRefusal }
  | { kind: 'clash'; clash: FolderClash };
```

### The units

| Unit                                    | Where                                      | Change                                               |
| --------------------------------------- | ------------------------------------------ | ---------------------------------------------------- |
| `createImporter`                        | `server/src/import-export/createImporter/` | Q3 to Q5; records a read sheet's hash                |
| `createLibrarySheet`                    | `server/src/import-export/`                | skips a Foreign sheet; records what it writes        |
| `migrations`, `createFolders`           | `server/src/db/`, `library/folders/`       | migration 21; the four members above                 |
| `isMovedFolder` (new)                   | `server/src/media/`                        | Q9                                                   |
| `drivePaths`, `createRelocate` (new)    | `server/src/import-export/`                | Q10, one look shared                                 |
| `admitFolder`                           | `server/src/import-export/`                | `relocated`                                          |
| `routes/index.ts`                       | `server/src/routes/`                       | Q11's reads and starts; `200` for a Relocate         |
| `useLibraryFolders`, `addLibraryFolder` | `src/features/import-export/`              | a folder answered under a listed id replaces its row |

```mermaid
flowchart TD
  P["Play, the folder lists, a run's start"] --> U{"Library folder reachable?"}
  U -->|yes| G["go on"]
  U -->|no| L["the same path under other drive letters"]
  L -->|"exactly one Moved folder"| R["Relocate: path changed, id kept"] --> G
  L -->|"none, or several"| N["Can’t be reached right now"]
  N --> A["the folder added again by hand"]
  A -->|"a Moved folder"| R
  A -->|otherwise| F["a New folder"]
```

### Chosen and rejected

- ✅ Held films never `no-row`; ❌ an upload matched against one folder.
- ✅ A sheet hash per folder; ❌ a merge in the writer; ❌ modified times.
- ✅ Recognised by its Linked videos; ❌ by its sheet; ❌ by volume serial.
- ✅ Other drive letters by itself, any path by adding it; ❌ a new button.
- ✅ Every mark travels; ❌ a switch.

## Implementation Plan

1. **A true review.** Q3 and Q5, and the prototype's `addFolder`. Demo: two movie
   folders, one sheet, no Problems; the second sheet after it, no doubles.
2. **The Foreign sheet.** Migration 21, the writer's skip, the run's record, the
   first pass over a Foreign sheet (Q4). Demo: a heart before the scan, and the
   new film keeps its details.
3. **Relocate by hand.** `relocateLibraryFolder`, `isMovedFolder`, `admitFolder`,
   the row redrawn. Demo: a renamed folder added again plays.
4. **Relocate by itself.** `drivePaths`, `createRelocate`, its callers. Demo: a
   drive given another letter, and _Play_ plays.
5. **The walk.** The three specs, a real drive between two PCs, the docs.

## Trade-offs

- **Easier:** the parents plug in and press _Play_; a drive can go back and forth
  and neither PC undoes the other's sheet.
- **Harder:** a sheet can now wait unwritten until a scan; four reads can change
  a folder's path.
- **Accepted:** with a drive away, adding its backup re-points the library to the
  backup; an empty card reader or a sleeping network drive can slow a look; if
  another drive takes the old letter and holds a folder of the same name, the
  folder is reachable and no look is made.
- **Out of scope:** art replaced after the handover; new films arriving without a
  scan; merging two listed folders; a look by itself on Linux; marks per person.
