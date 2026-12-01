# Plan: Replaced art, art chosen again reaches its Title folder

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/742

Art chosen again in FamilyFlix reaches its slot in the **Title folder**, and
a file the household put there, or changed after FamilyFlix wrote it, is
never replaced. Every art file the **Layout fill** writes from now on gets a
**Fill record** with two **File stamps**; a slot is replaced only when its
file has a record, its stamp still matches, and the held art's source no
longer does. Nothing drawn changes. The spec is design log 79; the prototype
is not amended.

## Running the phases

**Phases 1, 2 and 3 are AFK and run under `issue-loop`, in order. Phase 4 is
the agent's walk in the shell, then the documents.** Log 79 settled every
decision, so none is left open.

- The phases follow log 79's _Implementation Plan_, with two changes:
  - **The reset joins phase 1.** `resetDatabase.test.ts` fails on any table
    in neither `ERASED_TABLES` nor `KEPT_TABLES`, so migration 18 and
    `fill_records` in `ERASED_TABLES` land together. Log 79's step 4 is not
    a phase of its own.
  - **CLAUDE.md is amended in phase 1,** the behaviour's own commit, as
    CLAUDE.md requires: the first replace ships there.
- **Each phase starts from its own RED test** (`tdd`). Phase 1's is the
  extended round trip, which brings back the first Season poster on today's
  code. Phase 1 swaps a slot by a plain overwrite, so phase 3's race and
  failure suites are RED against it.
- **Every existing test stays green after every phase.** An empty slot is
  still written with `wx` exactly as today; tracks only add.
- The glossary's terms (**Replaced art**, **Fill record**, **File stamp**,
  the updated **Layout fill**) were written in the grill-me. The checklist's
  step 61 row stays 🔜 until the refactor. The README is not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new, none changed. The round trip drives the existing
  link, scan, Sync, `pick`, edit and `POST /reset` through the composed
  router.
- **Schema**: migration 18 adds `fill_records`, keyed by
  `(library_folder_id, path)`, `ON DELETE CASCADE` from `library_folders`:
  `path` (relative to the Library folder, `/`-joined), `stored_path`,
  `stored_size`, `stored_mtime_ms`, `size`, `mtime_ms`. It is in
  `ERASED_TABLES`. The **Sheet columns** are unchanged.
- **Key models**: `FileStamp { size, mtimeMs }` and
  `FillRecord { path, stored, source: FileStamp, written: FileStamp }`, in
  `library/` beside `StillSource`.
- **Storage**: `LibraryStorage.fillRecordsIn(folderId, paths)` reads;
  `recordFills(folderId, records)` upserts by path and tells no **Library
  change**. A deleted title keeps its records; an unlisted folder drops
  them by cascade.
- **Media**: `Media.storedStamp(storedPath): Promise<FileStamp | null>`, one
  `stat`; `null` for a missing file. Managed storage is read only through
  `Media`.
- **The fill**: `fillLayout` takes the Title folder's records as a fourth
  argument and answers `recorded: FillRecord[]` in its outcome; it stays
  free of storage. `createLayoutFill` reads records before and saves them
  after. A replacement is a `↓` line, counts in `written`, and so touches
  the folder's **Library sheet**.
- **The slots**: the title's poster and backdrop in `Images/`; each **Season
  poster** in `<Season folder>/Images/`; each `tmdb` or `picked` **Still**
  in `Images/Stills/` by **Episode tag**. Several images ending in one role
  with any unrecorded among them: the slot is the household's.
- **Never**: replacing a track, writing a **Frame still**, removing a
  cleared art's file, adopting a file written before this step or before a
  reset, a content hash, a `_meta/` manifest, a marker in an image.
- **Dependencies**: none new.

---

## Phase 1: A re-chosen Season poster reaches the folder

**User stories**: 1, 3, 8, 9, 10, 11, 12, 13, 14, 22, 23, 27, 28, 29, 30,
32, 33, 34, 35

### What to build

The RED first: `routes.resetRoundTrip.test.ts` is extended so that, after
Tidewater's `pick`, its Season 1 poster is chosen again and the fill
flushed; after `POST /reset`, the relink and the import, the held Season
poster's bytes equal the re-chosen one's. On today's code TMDB's first comes
back.

Then the fix, end to end: migration 18 and `fill_records` in
`ERASED_TABLES`; `Media.storedStamp`; `fillRecordsIn` and `recordFills`;
`fillLayout` recording every art file it writes into an empty slot and
replacing a Season poster slot whose file has a record, whose stamp matches
the record, and whose source (Stored path, or the same path with another
stamp) does not. Any other occupied slot is passed over as today. The
replace in this phase may simply overwrite the file; phase 3 makes it safe.
`createLayoutFill` reads the title's records before the fill and saves
`outcome.recorded` after. CLAUDE.md's boundary and Media rule are amended
in the same commit as the replace.

### Acceptance criteria

- [ ] The round trip fails on today's code and passes after: the re-chosen
      Season poster comes back after a reset, and the step 60 assertions
      still hold.
- [ ] `fillLayout.test.ts`: an empty slot is written and recorded; a
      recorded, unchanged Season poster whose source changed (a new Stored
      path, and the same path with a new stamp) is replaced and recorded
      anew; it is left when its stamp differs, when it has no record, and
      when the source matches; a replacement logs a `↓` line and counts as
      written.
- [ ] `createLayoutFill.test.ts`: records are read through storage before
      the fill and saved after; a replacement touches the sheet.
- [ ] `library`'s `fillRecords` suite: `recordFills` upserts by path and
      `fillRecordsIn` reads it back; recording tells no Library change;
      unlisting a folder drops its records; deleting a title keeps them.
- [ ] `createMedia`'s suite: `storedStamp` answers size and `mtimeMs`, and
      `null` for a missing file.
- [ ] `resetDatabase.test.ts`: `fill_records` is in `ERASED_TABLES` and is
      emptied by a reset.
- [ ] CLAUDE.md's Layout fill clause and Media rule read as the PRD's
      _Documents_ gives them.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 2: Every art slot

**User stories**: 2, 4, 5, 6, 7, 15, 16, 24, 25, 26

### What to build

The title's poster and backdrop and each `tmdb` or `picked` Still follow
phase 1's rule, so a poster picked in an edit, a `pick` or a Sync rewriting
`poster.jpg` in place, a Still chosen again and an Art sweep fitting an
oversized picture all reach the folder. A source with a new extension lands
under its own name (`poster.png`) and the old file (`poster.jpg`) is
removed, so the folder never holds two posters; the replacement touches the
sheet, whose Path cell then names the new file. When several images end in
one role and any has no record, the slot is left. A cleared art writes and
removes nothing; tracks are only ever added; a Frame still is never
written.

### Acceptance criteria

- [ ] `fillLayout.test.ts`: a recorded, unchanged poster, backdrop and
      Still whose source changed are each replaced and recorded anew, and
      each is left under the same three conditions as phase 1's.
- [ ] A `.png` source replacing a recorded `poster.jpg` writes `poster.png`,
      removes `poster.jpg`, and records the new path.
- [ ] Several images ending in one role with one unrecorded: nothing is
      written.
- [ ] A cleared art writes and removes nothing; a track already there is
      never replaced; a Frame still is never written.
- [ ] `createLayoutFill.test.ts` (or the round trip): after an extension
      change the sheet's Poster cell names the new file.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: A replace that fails or races leaves the old file

**User stories**: 17, 18, 19, 20, 21

### What to build

The replace becomes safe. The new picture is written exclusively to
`.<name>.familyflix-part` in the slot's folder, the slot's stamp is checked
once more, and only then is the temporary file renamed over the old one, or
renamed to its own name with the old file removed when the extension
differs. A file the household changes between the two checks is left
alone. Any failure removes the temporary file, keeps the old file and its
record (so the next fill tries again), answers no new record for that slot,
and logs one Warning line, as a failed write does today. RED against phase
1's overwrite.

### Acceptance criteria

- [ ] `fillLayout.test.ts`: a slot whose stamp changes between the first
      check and the rename is left whole and its record kept.
- [ ] A failed write of the temporary file leaves the old file byte for
      byte, no `.familyflix-part` file, no new record, and one Warning
      line.
- [ ] The next fill after a failed replace replaces the slot.
- [ ] No test asserts on the order of filesystem calls; mtimes are set
      with `utimes` where a stamp mismatch is under test.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Walk it live, then the documents

**User stories**: 31, and all the others checked live

### What to build

The acceptance walk in the shell (`npm run electron:dev`), done by the agent
on a sandbox copy of the fixture, followed by the documents. The walk:

1. Sync, choose a Season poster again, and within a few seconds see the
   season's `Images/poster.*` change.
2. Replace a poster by hand in the folder, choose again in the app, and see
   the hand-placed one left.
3. Pick a poster of another extension and see the new name land, the old
   one gone, and the sheet's Poster cell follow.
4. Factory reset, link the Library folder again and import: the last chosen
   art is back.
5. A heart and a rating save as quickly as ever.

Then the documents: the docblocks of `fillLayout`, `createLayoutFill` and
`LibraryStorage`; the release checklist's repair note (delete the slot's
file, then any change to the title or a Sync); the checklist's step 61
entry rewritten to what shipped.

### Acceptance criteria

- [ ] Each of the walk's five checks passes in the shell, and the result is
      recorded on the issue.
- [ ] Every changed unit's docblock describes the new face; the release
      checklist carries the repair note. The README and the handoff are
      untouched.
- [ ] The checklist's step 61 entry describes the initiative and stays 🔜.
- [ ] The full suite and the typecheck (`--force`) are green.
