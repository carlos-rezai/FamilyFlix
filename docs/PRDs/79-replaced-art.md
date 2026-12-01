> **Initiative:** `replaced-art`
> **Issue:** #742 (the PRD, step 61)
> **Design log:** `docs/design-logs/79-replaced-art.md`
> **Handoff:** none amended; nothing drawn changes.
> **Build order:** step 61, **Replaced art**. One migration (18), no new dependency, no new route.

## Problem Statement

Since step 60 (**Reset round trip**) the **Layout fill** follows every **Library change**, so every write that changes a title's art reaches its **Title folder**. But it only ever writes into an empty slot: `fillLayout` creates each file with `wx` and passes over a slot that already holds an image ending in its role, or a **Still** of its **Episode tag**.

So art chosen again after the first fill never reaches the folder:

- A **Season poster** chosen again in a Sync's review gets a new Stored path, and the folder keeps TMDB's first.
- A poster or Season poster picked in an edit gets a new Stored path, possibly with a new extension, and the folder keeps the old one.
- A Decision settled by `pick`, or a Sync of a title already holding art, rewrites `poster.jpg` (and the backdrop and Stills) in place, and the folder keeps the old bytes.
- The **Art sweep** fitting an oversized picture rewrites it in place, and the folder keeps the oversized original.

The Title folder then disagrees with what the library holds, and a **Factory reset** followed by an import brings back the first choice, not the last.

It can't simply overwrite. Nothing records which files in a Library folder FamilyFlix wrote: a household's own `Images/poster.jpg` and one the fill wrote look the same. CLAUDE.md says the fill "only ever adds what isn't there" precisely so a household's file is never replaced.

## Solution

**Art chosen again in FamilyFlix reaches its slot in the Title folder, and a file the household put there, or changed after FamilyFlix wrote it, is never replaced.**

- **A Fill record per written art file.** Every art file the Layout fill writes, from now on, is recorded in SQLite with its Library folder, its path in that folder, the Stored path it was copied from, and two **File stamps** (size and `mtimeMs`): the written file's right after the write, and the stored file's at the time.
- **Replace only when all three hold:**
  - the slot's file has a Fill record;
  - its File stamp still matches the record, so nobody has changed it since;
  - the held art's source no longer matches the record (a different Stored path, or the same path with a different stamp).

  Otherwise the slot is left exactly as today.

- **Written beside, then renamed.** The new picture is written to a temporary name in the same folder and the record's stamp is checked once more. Then it is renamed over the old file, or, when the extension changed, renamed to its own name and the old file removed. A failure leaves the old file and its record untouched.
- **A replacement is a write.** It logs the ordinary `↓` line and touches the folder's **Library sheet**, so a new extension reaches the sheet's Path cell.
- **A cleared art keeps its file.** Clearing a poster never removes anything from a Library folder.
- **A Factory reset erases the records.** After a reset every file in a Library folder is the household's until the fill writes it again.
- **A library already hit** isn't repaired automatically. The release notes say how to repair a title: delete the slot's file, and the next fill (any change to the title, or a Sync) adds the chosen art with a record.

## User Stories

1. As the maintainer, I want a Season poster I choose again in a Sync's review to replace the one the fill wrote in its season's `Images/` folder, so that the folder shows what the library holds.
2. As the maintainer, I want a poster I pick in an edit to replace the one the fill wrote in `Images/`, so that my edit reaches the Title folder.
3. As the maintainer, I want a Season poster I pick in a series edit to replace the one the fill wrote, so that every season's folder follows my choice.
4. As the maintainer, I want a poster and backdrop rewritten by a `pick` to replace the ones the fill wrote, even though the Stored path stays `poster.jpg`, so that a pick reaches the folder.
5. As the maintainer, I want a Sync that refreshes a title's poster, backdrop or Stills to replace the files the fill wrote, so that a Sync keeps the folder current.
6. As the maintainer, I want a `tmdb` or `picked` Still chosen again to replace the Still the fill wrote for that episode, so that an episode's Still follows the library.
7. As the maintainer, I want a picture fitted by the Art sweep to replace its oversized copy in the folder once, so that the folder holds the same picture, smaller.
8. As the maintainer, I want a Factory reset followed by an import to bring back the art I last chose, not the first, so that a reset is never a step backwards.
9. As the maintainer, I want the step 60 Reset round trip to hold for a re-chosen Season poster, so that Tidewater's chosen Season 1 poster comes back.
10. As a parent, I want a poster I put in a Title folder myself never to be replaced, so that the family's own art is safe.
11. As a parent, I want a poster FamilyFlix wrote and I then edited or replaced by hand never to be replaced, so that my change sticks.
12. As the maintainer, I want any file the fill wrote before this step to count as the household's, so that nothing is replaced on a guess.
13. As the maintainer, I want a file with no Fill record to be left alone, whatever it holds, so that the rule is easy to reason about.
14. As the maintainer, I want a recorded slot whose source hasn't changed to be left alone, so that a fill costs nothing when nothing was chosen again.
15. As the maintainer, I want a `.png` poster replacing a `.jpg` one to land as `poster.png` with the old `poster.jpg` removed, so that the folder never holds a `.png` under a `.jpg` name or two posters.
16. As the maintainer, I want the Library sheet's Path cell to follow a new extension after a replacement, so that the sheet and the folder agree.
17. As the maintainer, I want a replacement that fails mid-write to leave the old picture whole, so that a full disk or an unplugged drive never leaves a broken image.
18. As the maintainer, I want a failed replacement to leave no temporary file behind, so that the household's folder stays clean.
19. As the maintainer, I want a failed replacement to keep the old record, so that the next fill tries again.
20. As the maintainer, I want a failed replacement logged as a Warning line, like a failed write today, so that I can see it.
21. As the maintainer, I want a file the household changes between the fill's two checks to be left alone, so that the replace never races a hand edit.
22. As the maintainer, I want a replacement logged as an ordinary `↓` line in a Sync's or a scan's log, so that the log says what was written.
23. As the maintainer, I want a replacement counted as written, so that the fill touches its folder's Library sheet as any write does.
24. As the maintainer, I want clearing a poster to leave its file in the folder, so that FamilyFlix never deletes from a household's folder on a clear.
25. As the maintainer, I want subtitle tracks to keep being only added, so that this step stays about art.
26. As the maintainer, I want a Frame still never to be written or replaced, so that frames keep coming from the video.
27. As the maintainer, I want a Factory reset to erase every Fill record, so that a reset keeps no record of the household's folders.
28. As the maintainer, I want unlisting a Library folder to drop its records, so that no record outlives its folder.
29. As the maintainer, I want deleting a title to keep its records, since its files stay too, so that relisting or re-adding behaves the same.
30. As the maintainer, I want recording a fill to tell no Library change, so that the fill never wakes itself in a loop.
31. As the maintainer whose library was already hit, I want the release notes to tell me to delete a stale slot's file and let the next fill add the chosen art, so that I can repair one title by hand.
32. As a parent, I want saves, hearts and ratings to stay as quick as ever, so that the extra checks are never noticed.
33. As a developer, I want `fillLayout` to stay free of storage, taking the title's records in and answering the ones it wrote, so that it stays unit-testable over a sandbox folder.
34. As a developer, I want managed storage read only through `Media`, so that `storedStamp` keeps `media/` the only code that touches the Managed media directory.
35. As a developer, I want CLAUDE.md's boundary and Media rule amended in the behaviour's own commit, so that agents build against the rule as it is.

## Implementation Decisions

### The record (`library/`)

- **Migration 18** (new): a `fill_records` table keyed by `(library_folder_id, path)`, `ON DELETE CASCADE` from `library_folders`. It holds:
  - `path`, relative to the Library folder and `/`-joined;
  - `stored_path`, the Stored path the file was copied from;
  - `stored_size` and `stored_mtime_ms`, the source's File stamp at the write;
  - `size` and `mtime_ms`, the written file's File stamp right after the write.
- **`LibraryStorage`** (changed). It gains the types `FileStamp { size, mtimeMs }` and `FillRecord { path, stored, source: FileStamp, written: FileStamp }`, beside `StillSource`, and two methods:
  - `fillRecordsIn(folderId, paths)` reads the records for those paths.
  - `recordFills(folderId, records)` upserts by path and tells no Library change, like `markScanned`.
- **Ownership.** The table sits beside `left_out_videos`, which is already per Library folder. A deleted title keeps its records; an unlisted folder drops them by cascade.
- **Rejected:**
  - a manifest in `_meta/`, a third FamilyFlix file in the household's folder;
  - a marker inside the image, which rewrites the picture and needs an image library;
  - comparing bytes, since equal bytes say nothing about who put them there;
  - a table owned by `import-export/`.

### The stamp (`media/`)

- **`Media.storedStamp(storedPath): Promise<FileStamp | null>`** (new) reads a stored file's size and `mtimeMs`, and answers `null` when the file isn't there.
- **The stamp is the change test,** as in `make` and `rsync`: one `stat` per slot. A content hash would read every recorded file on every fill.

### The fill (`import-export/`)

- **`fillLayout`** (changed) takes a fourth argument, the Title folder's records relative to the Library folder. `LayoutFillOutcome` gains `recorded: FillRecord[]`, one per art file written or replaced.
- **Slots.** The art slots are:
  - the title's poster and backdrop in `Images/`;
  - each Season poster in `<Season folder>/Images/`;
  - each `tmdb` or `picked` Still in `Images/Stills/`, by Episode tag.

  Tracks still only add, and a Frame still is never written.

- **Empty slot:** written as today with `wx`, now also recorded.
- **Occupied slot:** replaced only when the slot's file has a record, its File stamp matches, and the source (Stored path or its stamp) does not. Otherwise it is passed over as today.
  - **Several images ending in one role:** when any of them has no record, the slot holds a household file and is left alone. This is the conservative reading of log 79 Q8, which doesn't spell it out.
- **Replace mechanics:**
  1. The new picture is written exclusively to `.<name>.familyflix-part` in the same folder.
  2. The slot's stamp is checked again.
  3. The temporary file is renamed over the old one, or renamed to its own name with the old file removed when the extension differs.
  4. A new record is answered with the new path and both stamps.

  Any failure removes the temporary file, keeps the old file, answers no new record for that slot, and logs one Warning line.

- **Logging:** a replacement is the same `↓ name → path` line and counts in `outcome.written`.
- **A cleared art writes nothing** and removes nothing.
- **`createLayoutFill`** (changed) reads the title's records through `fillRecordsIn` before calling `fillLayout` and saves `outcome.recorded` through `recordFills` after. Its sheet touch on a write is unchanged, so a replacement touches the sheet.
- **Unchanged:** `createEnrichment`, `createImporter` and the routes. Every art write already reaches the fill (log 78).

### Reset

- **`resetDatabase`** (changed): `fill_records` joins `ERASED_TABLES`.
- **Rejected:** keeping the table across a reset.

### No adoption

- **Only files the fill writes from now on get a record.** Files already in slots at the migration, or after a reset, are the household's.
- **Rejected:** adopting existing files, and an offered repair. Nothing tells a fill's file from the household's.

### Documents

- **CLAUDE.md**, in the behaviour's own commit:
  - The Layout fill "only ever adds what isn't there, or replaces a file it wrote whose **Fill record** shows it unchanged".
  - The Media rule's "FamilyFlix deletes nothing outside the Managed media directory" gains "but a file the Layout fill wrote and replaces".
- **Docblocks:** `fillLayout`, `createLayoutFill` and `LibraryStorage`.
- **The release checklist:** the repair note (delete the slot's file, then any change or a Sync).
- **The checklist:** step 61's entry rewritten to what shipped.
- **Already done:** the glossary holds **Replaced art**, **Fill record**, **File stamp** and the updated **Layout fill** (log 79).
- **Untouched:** the README, since no top-level folder or rule changes.

## Testing Decisions

- **What a good test proves.** A good test proves behaviour through a unit's public interface. Server suites drive a real database, a real `Media` over a temp media directory and a sandboxed Library folder, and read what lands in SQLite and on disk. No test asserts on private helpers or on the order of filesystem calls. A file's mtime is set with `utimes` where a stamp mismatch is under test.
- **`routes.resetRoundTrip.test.ts`** (extended), the proof:
  1. After Tidewater's `pick`, its Season 1 poster is chosen again and the fill flushed.
  2. After `POST /reset`, the relink and the import, the held Season poster's bytes equal the re-chosen one's.

  Its RED is today's code, which brings back the first.

- **`fillLayout.test.ts`** (extended):
  - An empty slot is written and recorded.
  - A recorded, unchanged slot whose source changed is replaced. This covers a new Stored path, and the same path with a new stamp.
  - The slot is left when its stamp differs, when it has no record, and when the source matches.
  - A new extension writes the new name and removes the old file.
  - A failed replace leaves the old file, no temporary file and no new record, and logs a Warning.
  - A replacement logs a `↓` line and counts as written.
  - A cleared art writes and removes nothing.
  - Tracks are never replaced.
  - A Frame still is never written.
- **`createLayoutFill.test.ts`** (extended): records are read through storage before the fill and saved after, and a replacement touches the sheet.
- **`library`'s `fillRecords` suite** (new):
  - `recordFills` upserts by path and `fillRecordsIn` reads them back.
  - Recording tells no Library change.
  - Unlisting a folder drops its records, and deleting a title keeps them.
- **`createMedia`'s `storedStamp`** (extended): a stored file's size and `mtimeMs`, and `null` for a missing file.
- **`resetDatabase`'s guard** (extended): `fill_records` is in `ERASED_TABLES`.
- **Prior art:**
  - `fillLayout.test.ts` and `createLayoutFill.test.ts` (log 78), for sandboxed fills;
  - `routes.resetRoundTrip.test.ts` (log 78), for the composed router over a sandbox;
  - the `leftOut` suite, for a per-folder table in `library/`;
  - `resetDatabase.test.ts`, for the `ERASED_TABLES` guard.
- **The walk** (not a test), on a sandbox copy of the fixture:
  1. Sync, re-choose a Season poster, and see the folder's poster change.
  2. Replace a poster by hand in the folder, re-choose again, and see it left.
  3. Factory reset and import, and see the chosen poster back.

## Out of Scope

- Subtitle tracks: a re-chosen track is rare, and the same record could carry them later.
- Removing a cleared art's file from a Library folder.
- Adopting files written before this step or before a reset, and any repair offered in the app.
- Content hashes, a `_meta/` manifest, or markers inside images.
- Any change to `createEnrichment`, `createImporter` or the routes.
- Step 62's Playwright specs (**End-to-end tests**).
- Any change to the prototype or to what the app draws.

## Further Notes

- **Build order** (log 79's plan):
  1. **A re-chosen Season poster reaches the folder.** Migration 18, `storedStamp`, `fillRecordsIn` and `recordFills`, and `fillLayout` recording and replacing a Season poster slot. The extended round trip goes GREEN.
  2. **Every art slot.** Poster, backdrop and Stills by the same rule; a new extension removes the old file.
  3. **The household's file is safe.** A changed stamp, no record, and a failed replace.
  4. **The reset erases it.** `fill_records` in `ERASED_TABLES`.
  5. **Documents.** CLAUDE.md, the docblocks and the release checklist's repair note.
  6. **Walk it live.**
- **Costs to accept:**
  - one more table, and up to two `stat`s per recorded slot on every fill;
  - a file FamilyFlix wrote can now change under the household's eyes when they choose again in the app;
  - CLAUDE.md's boundary grows a clause;
  - a choice made after a reset still needs its slot emptied by hand once.
