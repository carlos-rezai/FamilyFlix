# 79: Replaced art

> **Initiative:** `replaced-art`
> **PRD:** none yet; step 61 of the build order
> **Handoff:** none amended; nothing drawn changes

This log is the `grill-me` session for **Replaced art**, held against the
code as it stood on 2026-12-01 (`38ee5044`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the codebase stay consistent with its
naming, code conventions, patterns and architecture. Planned as step 62 by
log 78 (Q8), it moved ahead of **End-to-end tests** in the same session and
is now step 61; the Playwright specs follow it as step 62.

## Background

Log 78 made the **Layout fill** follow every **Library change**, so every
write that changes a title's held art reaches its **Title folder**, but only
into an empty slot: `fillLayout` creates each file with `wx` and passes over
a slot that already holds an image ending in its role (or a Still of its
**Episode tag**). So art chosen again after the first fill never reaches the
folder, and a **Factory reset** followed by an import brings back the first:

| Write that changes held art                     | Where                                          | Stored path after         |
| ----------------------------------------------- | ---------------------------------------------- | ------------------------- |
| A Decision settled by `pick` (poster, backdrop) | `createEnrichment`, `storeNamed('poster.jpg')` | the same, bytes rewritten |
| A **Season poster** chosen again in review      | `createEnrichment.chooseSeasonPoster`          | a new free name           |
| A Sync of a title holding art (poster, Stills)  | `createEnrichment`'s loop, `storeNamed`        | the same, bytes rewritten |
| A poster or Season poster picked in an edit     | `routes/index.ts` through `storeUpload`        | a new name, any extension |
| The **Art sweep** fitting an oversized picture  | `createArtSweep` through `Media.fitStored`     | the same, bytes rewritten |

Two facts shape the design. A pick rewrites `poster.jpg` in place, so the
**Stored path** alone cannot say the held art changed. And nothing records
which files in a Library folder FamilyFlix wrote: a household's own
`Images/poster.jpg` and one the fill wrote look the same, and CLAUDE.md says
the fill "only ever adds what isn't there" precisely so a household's file is
never replaced.

## Problem

Art chosen again in FamilyFlix must reach its slot in the Title folder, so
the folder mirrors what the library holds and a Factory reset brings back the
chosen art; and a file the household put there, or changed after FamilyFlix
wrote it, must never be replaced.

## Questions and Answers

### Scope

1. **Which slots?** ✅ **The art slots**: a title's poster and backdrop in
   `Images/`, each **Season poster** in `<Season folder>/Images/`, and each
   `tmdb` or `picked` **Still** in `Images/Stills/`. ❌ Subtitle tracks: a
   track's slot is its language, a re-chosen track is rare, and the step is
   named for art; the same record would carry them later if asked. ❌ A
   **Frame still**: never written out (log 78 Q9), so never replaced.

2. **Does a cleared art remove its file?** ✅ **No.** A title whose poster
   is cleared holds none; the fill writes nothing and the file it wrote
   stays. Replacing swaps one picture for another the household chose; a
   clear taking a file out of a Library folder is a delete, which log 52
   keeps away from the household's folders. ❌ Removing it when its
   **Fill record** matches: a delete nobody asked for in the folder.

### Knowing a file is ours

3. **How does FamilyFlix know a file in a slot is one it wrote?** ✅ **A
   Fill record per written file**, in SQLite: every art file the Layout fill
   writes is recorded by its Library folder and its path in it, the Stored
   path it was copied from, and two **File stamps** (size and `mtimeMs`):
   the slot file's right after the write, and the stored file's at the time.
   ❌ A manifest in `_meta/`: a third file FamilyFlix writes into a
   household's folder, which the household can copy, edit or lose with the
   folder; the database is FamilyFlix's own. ❌ A marker inside the image
   (EXIF, a comment chunk): it rewrites the picture's bytes and needs an
   image library the server does not carry. ❌ Comparing the slot's bytes to
   the held file's: equal bytes say nothing about who put them there.

4. **What is "nobody has changed it since"?** ✅ **Its File stamp still
   matches**: the slot file's size and `mtimeMs` equal its record's. The
   test `make` and `rsync` rest on, one `stat` per slot. ❌ A content hash of
   the slot: it reads every recorded file on every fill, a whole season of
   Stills after each heart, to guard against an edit that keeps size and
   time to the millisecond, which no image editor does.

5. **How does the fill know the held art changed?** ✅ **Its source no
   longer matches the record**: the held Stored path differs from the
   recorded one, or its File stamp does. A pick that rewrites `poster.jpg`
   in place changes its stamp; a Season choice or an edit changes its path.
   `Media` gains `storedStamp(storedPath): Promise<FileStamp | null>`, so
   managed storage is still read only through `media/`. An Art sweep fit
   also changes the stamp and replaces the slot with the fitted picture once,
   the same picture, smaller. ❌ The Stored path alone: a pick's rewrite
   keeps it. ❌ Hashing the held file: the stamp says the same for a `stat`.

6. **Where does the record live, and who owns it?** ✅ **A `fill_records`
   table, owned by `library/`**, beside `left_out_videos`, which is already
   per Library folder: migration 18, `ON DELETE CASCADE` from
   `library_folders`, paths relative to the Library folder and `/`-joined
   as CLAUDE.md asks. `LibraryStorage` gains `fillRecordsIn(folderId,
paths)` and `recordFills(folderId, records)`. Recording tells no one: like
   `markScanned`, it touches no **Library change**, so the fill never wakes
   itself. A Title deleted keeps its records (its files stay too, log 52); an
   unlisted folder drops them. ❌ A table owned by `import-export/`: no
   domain but `library/` holds rows, and the fill already reads the library
   through `LibraryStorage`.

7. **Which files get a record?** ✅ **Every art file the fill writes from
   now on**, whether into an empty slot or over a recorded one. A file
   written before this step has no record and is the household's, as is any
   file the fill did not write. ❌ Adopting files already in slots at the
   migration: nothing tells a fill's file from the household's, which is the
   problem this step exists to keep.

### Replacing

8. **What does a fill do with a slot that holds an image?** ✅ **Replace
   only when all three hold**: the slot's file has a Fill record, its File
   stamp matches, and the held art's source does not match. Otherwise the
   slot is left as today. ❌ Replacing whenever the held art differs from
   the slot: it replaces the household's own art, which CLAUDE.md forbids.

9. **How is it replaced?** ✅ **Written beside, then renamed or removed**:
   the new picture is written exclusively to a temporary name in the same
   folder (`.<name>.familyflix-part`), the record's stamp is checked once
   more, and then it is renamed over the old file when the name is the same,
   or renamed to its own name and the old file removed when the extension
   differs (a `.png` poster replacing a `.jpg` one). The record is rewritten
   with the new path and stamps. Any failure removes the temporary file and
   leaves the old one, one Warning line as a write failure is today. ❌
   Writing over the old file in place: a failure mid-write leaves a broken
   picture. ❌ Keeping the old extension: a `.png` under a `.jpg` name.

10. **How does a replacement log?** ✅ **As a write**: the same `↓ name  →
path` line, and it counts in `outcome.written`, so the fill touches its
    folder's **Library sheet** (log 78 Q6) and the sheet's Path cell follows
    a new extension. ❌ A separate glyph: the Sync log says what was
    written, and a replacement is a write.

### The boundary

11. **What does CLAUDE.md say now?** ✅ **Amended at build, in the
    behaviour's own commit**: the Layout fill "only ever adds what isn't
    there, or replaces a file it wrote whose **Fill record** shows it
    unchanged", and the Media rule "FamilyFlix deletes nothing outside the
    Managed media directory" gains "but a file the Layout fill wrote and
    replaces". The glossary's "Fill adds, rewrite replaces" ambiguity is
    updated now. ❌ Leaving CLAUDE.md for a later doc pass: it is the rule
    agents build against.

### What comes back, and the proof

12. **What about a library already hit?** ✅ **Nothing automatic.** Its
    files have no record (Q7), so a Season poster re-chosen before this step
    stays the first in the folder. The release notes say how to repair one
    title: delete the slot's file, and the next fill (any change to the title,
    or a Sync) adds the chosen art, now with a record. ❌ An offered repair:
    it needs the adoption Q7 rejected.

13. **Does the record survive a Factory reset?** ✅ **No**, `fill_records`
    joins `ERASED_TABLES`: a reset erases everything FamilyFlix made in its
    database (log 37). After a reset, every file in a Library folder is the
    household's until the fill writes it again, so a choice made after a
    second reset still needs the slot emptied first. ❌ A kept table: a
    reset that keeps a record of the household's folders is not a reset.

14. **What proves it?** ✅ **`routes.resetRoundTrip.test.ts` extended**:
    after Tidewater's `pick`, its Season 1 poster is chosen again and the
    fill flushed; after the reset and the import, the held Season poster's
    bytes equal the re-chosen one's. Its RED is today's code, which brings
    back the first. Unit suites beside it: `fillLayout.test.ts` (replaced
    when recorded and unchanged; left when the slot's stamp differs, when
    there is no record, when the source matches; a new extension removes the
    old; a failure leaves the old and its record), `createLayoutFill.test.ts`
    (records read and written through storage), `library`'s
    `fillRecords` suite, `createMedia`'s `storedStamp`, and the
    `resetDatabase` guard. ❌ Only step 62's Playwright spec: it is not
    built.

### Documents

15. **Which documents change?** ✅ This log; the checklist (Replaced art
    moved before End-to-end tests as step 61, grilled); the glossary (a
    **Replaced art** section, **Fill record** and **File stamp**, the
    **Layout fill** and the "Fill adds" ambiguity updated); CLAUDE.md and the
    docblocks of `fillLayout`, `createLayoutFill` and `LibraryStorage` at
    build (Q11).

## Design

### Chosen and rejected

- ✅ Art slots only; ❌ tracks, ❌ a cleared art's file removed.
- ✅ A Fill record in SQLite; ❌ a `_meta/` manifest, ❌ a marker in the
  image, ❌ byte comparison.
- ✅ File stamps (size, `mtimeMs`) for both the slot and the source; ❌
  content hashes, ❌ the Stored path alone.
- ✅ `fill_records` owned by `library/`; ❌ a table in `import-export/`.
- ✅ Replace only a recorded, unchanged slot whose source changed; ❌
  replacing the household's art.
- ✅ Written beside, then renamed; ❌ written in place.
- ✅ Erased by a Factory reset; ❌ kept.

### The record

```sql
-- server/src/db/migrations.ts, version 18
CREATE TABLE fill_records (
  library_folder_id TEXT NOT NULL REFERENCES library_folders(id) ON DELETE CASCADE,
  path TEXT NOT NULL,            -- relative to the Library folder, '/'-joined
  stored_path TEXT NOT NULL,     -- the Stored path it was copied from
  stored_size INTEGER NOT NULL,
  stored_mtime_ms REAL NOT NULL,
  size INTEGER NOT NULL,         -- the written file's, right after the write
  mtime_ms REAL NOT NULL,
  PRIMARY KEY (library_folder_id, path)
);
```

```ts
// server/src/library/index.ts (types beside StillSource)
/** A file's **File stamp**: what says it is unchanged since. */
export interface FileStamp {
  size: number;
  mtimeMs: number;
}

/** A **Fill record**: one art file the **Layout fill** wrote. */
export interface FillRecord {
  /** Relative to its **Library folder**, `/`-joined. */
  path: string;
  stored: string;
  source: FileStamp;
  written: FileStamp;
}

// LibraryStorage gains
fillRecordsIn(folderId: string, paths: readonly string[]): FillRecord[];
/** Upserts by path; tells no Library change. */
recordFills(folderId: string, records: readonly FillRecord[]): void;
```

```ts
// server/src/media/createMedia/createMedia.ts, Media gains
/** A stored file's **File stamp**, `null` when it is not there. */
storedStamp(storedPath: string): Promise<FileStamp | null>;
```

`fillLayout` stays free of storage: it takes the title's records and answers
the ones it wrote, and `createLayoutFill` reads and saves them.

```ts
// server/src/import-export/fillLayout/fillLayout.ts
export function fillLayout(
  media: Media,
  root: string,
  title: HeldTitleFiles,
  records: readonly FillRecord[] // the Title folder's, relative to root
): Promise<LayoutFillOutcome>;

export interface LayoutFillOutcome {
  written: string[];
  lines: LogLine[];
  /** One per art file written or replaced, for `recordFills`. */
  recorded: FillRecord[];
}
```

### A re-chosen Season poster, end to end

```mermaid
sequenceDiagram
  participant R as Review (chooseSeasonPoster)
  participant S as LibraryStorage
  participant F as Layout fill
  participant D as Title folder
  R->>S: setSeasonPoster(S01-poster-2.jpg)
  S-->>F: touch([seriesId])
  Note over F: 3000ms after the last touch
  F->>S: fillRecordsIn(folder, paths)
  F->>D: stat Season 01/Images/poster.jpg
  Note over F: recorded, stamp matches, source differs
  F->>D: write .poster.jpg.familyflix-part, rename over poster.jpg
  F->>S: recordFills(new stamps)
  F-->>F: sheet touch (log 78 Q6)
```

### The units

| Unit                     | Where                                        | What                                                        |
| ------------------------ | -------------------------------------------- | ----------------------------------------------------------- |
| migration 18 (new)       | `server/src/db/migrations.ts`                | `fill_records`                                              |
| `resetDatabase` (ch.)    | `server/src/db/resetDatabase/`               | `fill_records` in `ERASED_TABLES`                           |
| `LibraryStorage` (ch.)   | `server/src/library/index.ts`                | `FileStamp`, `FillRecord`, `fillRecordsIn`, `recordFills`   |
| `createMedia` (ch.)      | `server/src/media/createMedia/`              | `storedStamp`                                               |
| `fillLayout` (ch.)       | `server/src/import-export/fillLayout/`       | records in and out; replace a recorded, unchanged art slot  |
| `createLayoutFill` (ch.) | `server/src/import-export/createLayoutFill/` | reads the title's records before the fill, saves them after |

Nothing in `createEnrichment`, `createImporter` or the routes changes: every
art write already reaches the fill (log 78).

## Implementation Plan

1. **A re-chosen Season poster reaches the folder.** Migration 18,
   `storedStamp`, `fillRecordsIn`/`recordFills`, and `fillLayout` recording
   its writes and replacing a recorded, unchanged Season poster slot: the
   extended `routes.resetRoundTrip.test.ts` goes GREEN.
2. **Every art slot.** Poster, backdrop and Stills by the same rule, a new
   extension removing the old file.
3. **The household's file is safe.** The suites for a changed stamp, no
   record, and a failed replace leaving the old file and record.
4. **The reset erases it.** `fill_records` in `ERASED_TABLES`.
5. **Documents.** CLAUDE.md's boundary and Media rule, the docblocks, the
   release checklist's repair note (Q12).
6. **Walk it live.** A sandbox copy of the fixture: Sync, re-choose a Season
   poster, see the folder's poster change; replace a poster by hand in the
   folder, re-choose again, see it left; Factory reset and import, the chosen
   one is back.

## Trade-offs

- **Easier:** the Title folder mirrors the library's art, not its first
  choice; a Factory reset brings back what the household last chose; the
  household's own art is as safe as before, by a record rather than by never
  replacing.
- **Harder:** one more table and two stats per recorded slot on every fill;
  a file FamilyFlix wrote can now change under the household's eyes when
  they choose again in the app; CLAUDE.md's boundary grows a clause.
- **Kept as is:** the fill only adds where nothing is recorded; a cleared
  art keeps its file; the Sheet columns; tracks.
- **Out of scope:** subtitle tracks; adopting files written before this step
  or before a reset (Q7, Q13); step 62's Playwright specs.
