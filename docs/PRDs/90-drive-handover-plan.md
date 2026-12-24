# Plan: Drive handover

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/861

A drive of movies and series, Synced on one PC, is plugged into another with no
internet. The review lists only what needs a decision, _Import as_ never makes a
double, neither PC overwrites what the other wrote in the drive's **Library
sheet**, and a drive under another letter is found again. The spec is design log
90 and the PRD.

## Running the phases

**Phases 1 to 8 are AFK and run under `issue-loop`, in order. Phase 9 is the
maintainer's**, with a real drive and two PCs.

- The phases split the PRD's five: its phase 1 becomes 1 and 2, its phase 2
  becomes 3 and 4, its phase 3 is 5, its phase 4 becomes 6 and 7, its phase 5
  becomes 8 and 9.
- **What needs what:** 2 needs 1, 4 needs 3, 6 needs 5, 7 needs 6. The review
  (1, 2), the sheet (3, 4) and **Relocate** (5 to 7) are otherwise independent.
- **The writer's skip and the run's record land together** (phase 3). With the
  skip alone, a **Foreign sheet** would never be written again.
- **Phases 1 to 7 each start from their own RED test** (`tdd`). Phase 8's specs
  cover shipped behaviour and land green as a `test:` commit.
- **Every existing suite stays green after every phase**, the two tests already
  in the `driveHandover` spec included. A suite changes only where it asserts a
  rule the PRD changes.
- **No release until phase 9 passes.** No automated test can change a drive
  letter.
- The glossary was written in the grill-me. The checklist's step 72 stays 🚧
  until the refactor.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new. `POST /api/library-folders` answers `200` with the folder
  for a Relocate and `201` for a new one, the body's shape the same; every
  refusal is unchanged (phase 5). A playback read keeps its `503` for a folder
  still **Unreachable** after a look (phase 6).
- **Schema**: migration 21, in phase 3. `library_folders` gains `sheet_hash`,
  nullable: the SHA-256 of the Library sheet as this library last wrote or read
  it. Existing folders start with none.
- **Held** is the importer's one existing rule for a film, and its one for a
  show. The review and _Import as_ ask it; neither gets a rule of its own.
- **A Foreign sheet** is a sheet on disk whose hash differs from a stored one.
  With none stored, the writer writes as today.
- **The hash is recorded** by the writer for every sheet it writes, or finds
  already holding the bytes it would write, and by a run for every sheet it
  read, in the step that marks its folders scanned. It is the hash of the bytes
  the run read.
- **A Relocate changes one path and keeps the id.** **Linked videos**, **Source
  folders**, **Left-out videos** and **Fill records** follow the id. It counts as
  a **Library change** of that folder.
- **A Moved folder** is proved by its Linked videos, never by its sheet: more
  than half of up to 20, spread evenly, lie under the path.
- **Placement**: the proof in the server's `media/` domain, the path and hash
  members in the `library/` domain's folders slice, the candidate paths and the
  look in `import-export/`. `src/` changes only in the import-export feature.
- **Nothing new is drawn**: no new control, message or Setting, and no new
  dependency.

The full suite and the typecheck (`--force`) are green at the end of every phase.

---

## Phase 1: A true review

**User stories**: 1 to 9

### What to build

A sheet run files a folder no row names as a `no-row` **Problem** only when this
run did not read it by its folder's own sheet and its film isn't held. A held
film is linked to where it was found, **Found again** if its video was missing,
and otherwise logged _Already in library_. A held show in no row loses the false
warning and is still read for new episodes. The prototype's `addFolder` learns
to re-point an unreachable sample folder, ahead of phase 5.

### Acceptance criteria

- [ ] Two movie folders and one sheet import with no Problem, and the second
      folder's sheet after it lists none and adds nothing.
- [ ] A Series sheet imported after the Movies one lists no film.
- [ ] A film held but in no row is logged _Already in library_ and linked to its
      folder; one whose video was missing is Found again.
- [ ] A new film in no row is still a `no-row` Problem.
- [ ] A held show in no row logs no _not in the spreadsheet_ warning, and a new
      episode of it arrives; a new show in no row keeps the warning.
- [ ] A folder that failed under its own sheet is one Problem, not two.
- [ ] An unnamed show in a folder read by its own sheet is not placed a second
      time by the upload's pass.
- [ ] The prototype's `addFolder` re-points an unreachable sample folder in
      place, its id and count kept.

---

## Phase 2: Import as never doubles

**User stories**: 10 to 12

### What to build

_Import as_ asks whether the film is held over the library as it is at the
press. Held, it links the film, logs _Already in library_, takes the row off and
answers `imported`. _Import all as guessed_ goes the same way, one row after
another, so the second of two folders finds the first.

### Acceptance criteria

- [ ] _Import as_ on a film that became held while the review was open adds
      nothing, and its row comes off.
- [ ] _Import all as guessed_ over two folders of one film adds one title.
- [ ] A held film whose video is missing is Found again, and its `missing` row
      comes off too.
- [ ] A film not held is imported as before; no new outcome reaches the client.

---

## Phase 3: The Foreign sheet is left alone

**User stories**: 13 to 18, 20

### What to build

Migration 21, and the folders slice's read and write of the hash. The **Library
sheet** writer skips a Foreign sheet and records what it writes. A run records
the hash of each sheet it read when it reaches review, an uploaded sheet that is
a folder's own included, and its close writes the sheet as today. So the parents
can heart a film before scanning, and the scan still brings Heat in with its
details.

### Acceptance criteria

- [ ] Migration 21 adds the column to an existing library, every folder with no
      hash, and nothing else about it changes.
- [ ] With no hash stored, the sheet is written as today and its hash recorded.
- [ ] A Foreign sheet's bytes are untouched by a touch and by a flush, one edited
      by hand included.
- [ ] A sheet already holding the bytes the writer would write has its hash
      recorded, whatever was stored.
- [ ] A topped-up drive, a heart first, then _Scan all folders_: the new film has
      its details, and the sheet then holds both the film and the heart.
- [ ] A cancelled run records nothing and leaves the other PC's sheet as it was.
- [ ] A sheet changed again during review is Foreign, and is left alone at the
      run's close.
- [ ] A sheet the reader refuses is not recorded, and is left as today.
- [ ] The **Meta move** is still made beside a Foreign sheet, its bytes the same.
- [ ] _Scan new folders_ neither reads nor records a scanned folder's Foreign
      sheet.

---

## Phase 4: Either sheet will do

**User stories**: 19, and 14 by a sheet import

### What to build

The first pass of a sheet run takes every walked folder with its own sheet, other
than the upload, that is a **New folder** or holds a Foreign sheet. Any other
scanned folder's sheet is still the library, and stays unread.

### Acceptance criteria

- [ ] With Heat added to the Movies folder on the other PC, importing the Series
      sheet brings Heat in by its row, with its details and no Problem.
- [ ] That folder's hash is recorded at review, and its sheet written at the
      close.
- [ ] A scanned folder whose sheet is this library's own is not read.
- [ ] A scanned folder with no hash stored is not read, as today.
- [ ] A detail the Foreign sheet holds differently is a **Sheet difference**, as
      in a **Folder scan**.

---

## Phase 5: Relocate by hand

**User stories**: 22, 29 to 34

### What to build

The folders slice re-points a folder by id and lists its Linked videos' paths,
and the Moved folder proof reads them against a path. The add, past every
refusal it has today, tries the typed path against each Unreachable folder; a
match is Relocated and answered `200`. The page redraws that row in place, on
**Library folders** and Import setup alike.

### Acceptance criteria

- [ ] A renamed folder added again keeps its id: its films play, and playlists,
      **Resume positions**, hearts, ratings and Watched marks are as they were.
- [ ] The proof: all there, exactly half (no), just over half, no Linked videos
      (no), more than 20.
- [ ] The row is replaced in place with its titles and _N videos left out_; a new
      folder is still appended.
- [ ] An unrelated folder is `201`, a new row.
- [ ] Every refusal comes first, with its words and status unchanged; a reachable
      folder is never Relocated.
- [ ] A typed path that proves to be two Unreachable folders' Relocates the first
      listed; a write that loses a race for a path leaves the folder as it was.
- [ ] A waiting Library sheet is written after a Relocate, unless it is Foreign.
- [ ] With both paths listed, removing the new one and adding it again Relocates
      the old.

---

## Phase 6: Play finds the drive

**User stories**: 21 to 23, 26 to 28

### What to build

The same path under every other drive letter, and the look: for each Unreachable
folder, the candidates tried against the Moved folder proof, and a Relocate when
exactly one passes. A film's or an episode's playback read that meets an
Unreachable folder looks once and resolves again before its `503`.

### Acceptance criteria

- [ ] The candidate paths: a folder on a drive, a drive's root, none for a network
      path, none off Windows.
- [ ] Exactly one Moved folder is Relocated; two or none leave the folder as it
      was.
- [ ] A folder of the same name without the videos is never taken.
- [ ] A candidate that overlaps a listed folder or the **Managed media directory**
      is refused.
- [ ] Calls at the same time share one look, and the look never throws.
- [ ] A playback read answers the video after a look that finds its folder, for a
      film and an episode, with no restart; still Unreachable, it is the `503`
      of today.
- [ ] A read whose folder is reachable makes no look.

---

## Phase 7: The lists and the runs find it too

**User stories**: 24, 25

### What to build

The Library folders list, the **Library tree**, and the start of a sheet run and
of a Folder scan each make the look first when a listed folder is Unreachable.

### Acceptance criteria

- [ ] The list and the tree answer the new path, reachable, on the first read
      after the drive is back.
- [ ] A Folder scan and a sheet import walk a folder found by their own look, under
      its new path, instead of skipping it.
- [ ] A drive not plugged in is still said to be out of reach in both lists, and
      is skipped by a run as today.
- [ ] A start that is refused is refused as before.
- [ ] With every folder reachable, no look is made.

---

## Phase 8: The walk

**User stories**: none new; it proves 1, 2, 13, 14, 22 and 29 in the built app

### What to build

Three more tests in the `driveHandover` spec, each in its own **Spec sandbox**,
and the documents: CLAUDE.md's rule on who writes into a Library folder gains the
Foreign sheet, the checklist's step 72 entry is read against what was built, and
the journal records the walk.

### Acceptance criteria

- [ ] Two movie folders and one sheet, then the second folder's sheet: no Problem
      and no double.
- [ ] A heart before a topped-up drive is scanned: the new film has its details.
- [ ] The drive's path changed after the import and added again: its films play
      and a Resume position is kept.
- [ ] `npm run e2e` passes whole, the spec's two earlier tests unedited.
- [ ] CLAUDE.md names the Foreign sheet in that rule; step 72 stays 🚧.
- [ ] Every changed unit's docblock describes its behaviour.

---

## Phase 9: A real drive, two PCs

**User stories**: none new; it proves 14, 16, 21 to 24 and 28 by hand

### What to build

Nothing: the maintainer's walk, with the packaged app on both PCs, the second
with no internet. Each PC scans the drive once first, since an existing folder
has no hash until its sheet is next written. FamilyFlix is closed before the
drive is unplugged. Anything it finds is fixed or filed before the release.

### Acceptance criteria

- [ ] The drive imports on the second PC with nothing false in review; the time it
      took is in the journal.
- [ ] Under another drive letter, _Play_ plays a film, and the Library folders page
      shows the new path.
- [ ] With the drive unplugged, the app says it can't be reached; plugged back in
      with the app open, _Play_ plays.
- [ ] A film added on the first PC arrives on the second with its details, though a
      film was hearted there first.
- [ ] That heart is in the first PC's library after _Scan all folders_ there.
- [ ] The journal records the walk.
