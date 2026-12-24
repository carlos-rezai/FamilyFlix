> **Initiative:** `drive-handover`
> **Issue:** #861 (the PRD, step 72)
> **Design log:** `docs/design-logs/90-drive-handover.md`
> **Handoff:** none; nothing new is drawn. Phase 1 amends the prototype's `addFolder`
> **Build order:** step 72, **Drive handover**. Migration 21 (one column), no new route (one gains a `200`), no new Setting, no new dependency.

## Problem Statement

I keep our movies and series on a drive, Synced on my PC. My parents plug it into theirs, which has no internet, and use _Import from spreadsheet_. The titles, pictures and details arrive. Four things around that go wrong.

- **The review lists films that are fine.** Importing the Series sheet after the Movies one listed all 1,500 films as in no spreadsheet row.
- **Settling those makes doubles.** _Import as_ on one adds the film a second time.
- **A new drive letter strands the library.** When Windows calls the drive F: instead of E:, nothing plays. Adding the folder again lists a second one that brings in nothing, and the old one can't be removed.
- **One PC wipes what the other wrote.** I add Heat and Sync it. If my parents heart any film before scanning, their PC rewrites the drive's **Library sheet** from its own library: Heat's row is gone, and Heat comes in without its details.

## Solution

Plugging in the drive is enough.

- The review lists only what needs a decision. A film the library already holds is never a **Problem**, and _Import as_ never makes a double.
- A drive under another letter is found by itself: my parents press _Play_ and the film plays. A folder that was renamed, or a drive on Linux, is picked up by adding the folder again. Playlists, **Resume positions**, hearts and ratings stay.
- Each PC leaves a sheet it doesn't know alone until it has read it, so neither undoes the other's work.

## User Stories

### Importing the drive

1. As a parent, I want an import to list only what really needs a decision, so that I am not asked about films that are fine.
2. As a parent, I want a second folder's sheet imported after the first to list none of the first folder's films, so that the order I do things in doesn't matter.
3. As a parent, I want one spreadsheet to bring in every folder on the drive that has its own, so that I needn't pick each.
4. As the maintainer, I want a film the library holds, in a folder no row names, logged _Already in library_, so that the **Activity log** still accounts for it.
5. As the maintainer, I want a held film whose video was missing **Found again** from such a folder, so that a sheet run repairs it as a scan does.
6. As the maintainer, I want a held show not said to be missing from the spreadsheet, so that a warning means something.
7. As the maintainer, I want a held show in no row still read for new episodes, so that a season added to the drive arrives.
8. As the maintainer, I want a film that is new and in no row still listed as a Problem, so that nothing comes in under a guessed name unasked.
9. As the maintainer, I want a folder that already failed under its own sheet not listed a second time as in no row, so that one fault is one Problem.

### Import as

10. As a parent, I want _Import as_ on a film we already have to add nothing and take the row off, so that I can't make a double.
11. As a parent, I want _Import all as guessed_ to bring in one film when two folders hold the same one, so that a stray copy isn't a second title.
12. As a parent, I want it to work for a title that arrived while the review was open, so that an old list does no harm.

### Two PCs, one sheet

13. As a parent, I want to heart, rate or watch something before scanning the drive, so that I needn't know there is an order.
14. As a parent, I want a film added on the other PC to arrive with its details whatever I did first, so that it looks like the rest.
15. As the maintainer, I want my corrections in the drive's sheet kept until the other PC has read them, so that my work isn't undone.
16. As the maintainer, I want what my parents watched, hearted and rated to reach the drive once their PC has scanned it, so that it comes back to me.
17. As the maintainer, I want a sheet I edited in Excel left alone until the next scan, so that my edits are read and not overwritten.
18. As the maintainer, I want a cancelled run to leave the other PC's sheet as it was, so that a half-read sheet is never replaced.
19. As the maintainer, I want new films found through their folder's own sheet even when another folder's sheet was picked, so that either sheet will do.
20. As the maintainer, I want an existing library to carry on as it did after the update, so that there is nothing to set up.

### Another drive letter

21. As a parent, I want _Play_ to work when the drive has another letter, so that I never learn what a drive letter is.
22. As a parent, I want playlists, Resume positions, hearts and Watched marks kept when that happens, so that nothing is lost.
23. As a parent, I want a drive plugged in while FamilyFlix is open to be found, so that I needn't restart.
24. As the maintainer, I want **Library folders** and the **Library tree** to show the new path by themselves, so that what I read is true.
25. As the maintainer, I want a scan or an import to find the drive first, so that it isn't skipped as out of reach.
26. As the maintainer, I want a drive and its backup, both plugged in, left for me to choose between, so that FamilyFlix doesn't guess.
27. As the maintainer, I want a folder that merely has the same name never taken for mine, so that the library isn't pointed at another drive.
28. As a parent, I want a drive that isn't plugged in still said to be out of reach, so that I know to fetch it.

### Adding the folder again

29. As the maintainer, I want a renamed or moved folder to pick up where it was when I add it again, so that I don't lose the library behind it.
30. As the maintainer, I want its row redrawn in place, with its titles and _N videos left out_, so that I see it was recognised.
31. As the maintainer on Linux, I want the same when the drive mounts somewhere else, so that both systems have a way back.
32. As the maintainer, I want an unrelated folder still added as a new one, so that adding means what it did.
33. As the maintainer, I want the refusals I know (nothing typed, no such folder, an overlap) to come first and unchanged, so that a wrong path is still explained.
34. As the maintainer with both paths already listed, I want to remove the new one and add it again, so that a library stranded before this can be rescued.

## Implementation Decisions

### The review

- **A folder no row names** is a `no-row` Problem only when this run did not read it by its folder's own sheet and its film isn't held. Held is the importer's existing `heldFilm` rule, over the row guessed from the folder's name.
- **A held one** is linked to where it was found, Found again if its video was missing, and otherwise logged _Already in library_.
- **A held show** in no row loses the _not in the spreadsheet_ warning and keeps the read for new episodes.
- **The first pass** of a sheet run takes every walked folder with its own sheet, other than the upload, that is a **New folder** or holds a **Foreign sheet**. Any other scanned folder's sheet is still the library, and unread.
- **_Import as_** asks `heldFilm` over the library as it is at the press. Held, it links the film, logs _Already in library_ and answers `imported`; no new outcome.

### The Foreign sheet

- **Schema, migration 21.** `library_folders` gains `sheet_hash`, nullable: the SHA-256 of the Library sheet as this library last wrote or read it. Existing folders start with none.
- **A Foreign sheet** is a sheet on disk whose hash differs from a stored one. With none stored the writer writes as today.
- **The writer** skips a Foreign sheet and records the hash of every sheet it writes.
- **A run** that read a folder's sheet records the hash of the bytes it read, and its close writes the sheet as today.
- **The folders slice** gains four members: relocate a folder by id, the relative paths of its **Linked videos**, and the read and the write of its sheet hash.

### Relocate

- **It changes one path and keeps the id.** Linked videos, **Source folders**, **Left-out videos** and **Fill records** follow. It counts as a **Library change** of that folder, so a waiting sheet is written, unless it is Foreign.
- **`isMovedFolder`** (new, media domain): a path and the folder's Linked videos in, a yes or no out. Yes when more than half of up to 20 of them, spread evenly, lie there. No Linked videos is a no.
- **`drivePaths`** (new, pure): the same path under every other drive letter; none off Windows, and none for a network path.
- **`createRelocate`** (new, the deep module here): one method, `lookForMoved()`. Behind it: which folders are **Unreachable**, the candidates, the proof, the clashes, and one look shared by calls at the same time. It re-points a folder only when exactly one candidate is a **Moved folder**. It never throws.
- **Its callers:** the Library folders list, the Library tree, both run starts, and a film's or an episode's playback read. Playback looks only once the video has answered unreachable, then resolves again before its `503`.
- **`admitFolder`** gains the answer `relocated`: past every refusal, the typed path is tried against each Unreachable folder.
- **`POST /api/library-folders`** answers `200` with the folder for a Relocate and `201` for a new one. The body's shape is the same.
- **The page:** a folder answered under an id already listed replaces that row in place, its Left-out count kept, on the Library folders page and Import setup alike.

### Settled here

Cases the log doesn't rule on:

- **The hash is recorded when the run reaches review**, in the step that marks its folders scanned. Recorded at the read, a cancelled run's release would write over a sheet whose titles never came in.
- **An upload that is a folder's own sheet counts as reading it**, so its hash is recorded too. A sheet the reader refuses is not recorded, and is left as today.
- **A sheet that changes again during review is Foreign**, since the hash is of the bytes the run read.
- **A sheet already holding the bytes the writer would write is recorded, not skipped.** Otherwise an app killed between the write and its record would call its own sheet Foreign.
- **The Meta move is still made beside a Foreign sheet:** it renames the folder whole and changes no byte.
- **An unnamed show in a folder its own sheet was read for is skipped** by the upload's pass: that pass has placed it already.
- **If the film _Import as_ finds is one whose video is missing**, it is Found again as in a run, and its `missing` row comes off.
- **The look also refuses a candidate that overlaps the Managed media directory**, as the add does.
- **A typed path that proves to be two Unreachable folders' Relocates the first listed.**
- **A write that loses a race for a path** leaves the folder as it was.
- **_Scan new folders_ doesn't read a scanned folder's Foreign sheet:** its scope stays the New folders. _Scan all folders_ and a sheet import do.

### Phases

1. **A true review.** The `no-row` rule, _Import as_, the prototype's `addFolder`.
2. **The Foreign sheet.** Migration 21, the writer's skip, the run's record, the first pass.
3. **Relocate by hand.** The slice's re-point, `isMovedFolder`, `admitFolder`, the row redrawn.
4. **Relocate by itself.** `drivePaths`, `createRelocate`, its callers.
5. **The walk.** The three end-to-end tests, a real drive between two PCs, the documents.

### Documents

The glossary was written in the grill-me. At build, CLAUDE.md's rule on who writes into a Library folder gains the Foreign sheet. The checklist's step 72 is ticked only after the refactor.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a run leaves in a real in-memory library and in its Problems and log, what bytes lie on disk, what a route answers. No test asserts on SQL text or on which helper was called.
- **The importer** (prior art: its unscanned-sheet, import-guessed and found-again suites): the second sheet with no Problem; a new unnamed film still one; a held show with a new episode and no warning; a folder failed once; two folders of one film under _Import all as guessed_; a Foreign sheet read in the first pass; the hash recorded at review and not on a cancel.
- **The Library sheet writer** (prior art: its unreadable and dialect suites): a Foreign sheet's bytes untouched; no hash; matching bytes recorded; written once a run has read it.
- **The migration** (prior art: the scanned-at migration's suite) and **the folders slice**: a re-point with everything on the id kept, a path already listed, the linked paths, the hash.
- **`isMovedFolder`**, over real temporary folders: all there, exactly half, just over half, none linked, more than 20.
- **`drivePaths`**, pure: Windows, a drive's root, a network path, Linux.
- **`createRelocate`**, with the candidate paths injected, since no test can change a drive letter: one match, two, none, a clash, two calls sharing one look.
- **`admitFolder` and the routes** (prior art: the library-folders and unreachable-folder suites): `200`, `201`, every refusal unchanged, and a playback read that answers after a look.
- **`useLibraryFolders`**: a row replaced in place with its count; a new folder still appended.
- **End to end**, three more tests in `driveHandover.spec.ts`, whose two present ones must stay green:
  - two movie folders and one sheet, then the second folder's sheet: no Problem and no double;
  - a heart before a topped-up drive is scanned: the new film has its details;
  - the drive's path changed after the import and added again: its films play and a Resume position is kept.

## Out of Scope

- Art replaced after the handover: a held title keeps the art it has.
- New films arriving without a scan or an import.
- Merging two listed folders.
- A look by itself on Linux, or for a renamed folder.
- Merging two sheets in the writer.
- Hearts, ratings and Watched marks per person, or a switch to leave them behind.
- A _Change path…_ button, or a message saying a folder was Relocated.

## Further Notes

- **Scan before a Sync on a drive that has been away.** The rule holds in both directions: once my parents' PC has written the drive's sheet, it is Foreign to mine, so what I Sync or correct waits off the drive until I run _Scan all folders_. Nothing on screen says that it waits. The Sync page's count can't tell, since it counts the library and not the drive.
- **The first time after the update.** An existing folder has no hash until its sheet is next written, so that one write still replaces what the other PC left. Scan the drive on both PCs once before using it.
- **Close FamilyFlix before unplugging the drive.** That is when a waiting sheet is written.
- **All marks travel, both ways, and only fill.** A heart taken off on one PC is not taken off on the other.
- **A backup can become the library.** With the drive away and its backup plugged in alone, the library is re-pointed to the backup.
- **A letter taken by another drive** that holds a folder of the same name is reachable, so no look is made.
- **A look can be slow** where an empty card reader or a sleeping network drive holds a letter.
- **Size.** A drive of 1,500 films and 60 shows came in in 4 min 40 s on an internal disk; a real one will take longer. Phase 5 times a real one.
