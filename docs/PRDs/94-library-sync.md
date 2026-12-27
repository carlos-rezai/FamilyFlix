> **Initiative:** `library-sync`
> **Issue:** #910 (the PRD, step 76)
> **Design log:** `docs/design-logs/94-library-sync.md`
> **Handoff:** `docs/handoff/handoff-library-sync/`; phase 1 moves its prototype into `docs/handoff/`, corrected as the log's Q12 and _Settled here_ list
> **Build order:** step 76, **Library sync**. Migration 23, a sixth server domain, new routes in place of the import's and the scan's, and a lint rule. No new Setting, no new dependency.

## Problem Statement

There are four ways to put a title in FamilyFlix: a form, two kinds of scan and a spreadsheet. Each has its own screen, its own options and its own review, and fetching posters and details is a separate press after all of them. I have to remember which one to use and in what order.

A run also belongs to the screen that started it. If I walk away before pressing _Finish_, the details are never fetched. If I close the app, the list of what went wrong is gone.

And every screen picks its own width, so the content jumps sideways as I move between them.

## Solution

One way in. My videos stay where they are, in folders I have linked. To add a title I put it in one of those folders and press **Sync library**. FamilyFlix finds what is new, changed or missing, fetches details and posters for the new titles, and lists whatever needs me in one review.

The sync belongs to the app. I can leave the screen, watch a film, and get a message when it's done. The review is still there the next day.

Settings → Library becomes short: my folders, that one button, _Manage library_, _Import from spreadsheet_ and _Back up library_. FamilyFlix never copies a video again, and the Add a title form, the Library folders page and the two scans are gone.

Every screen sits in the same column, so nothing moves sideways.

## User Stories

### Linked folders

1. As the maintainer, I want to see my linked folders at the top of Settings → Library, so that I know where FamilyFlix looks.
2. As the maintainer, I want each folder to say how many titles it holds, so that I can tell it has been read.
3. As the maintainer, I want a folder that has never been read to say _Not synced yet_, so that I know why its titles aren't there.
4. As the maintainer, I want a folder on an unplugged drive to say _Can't be reached right now_, so that I know what to plug in.
5. As the maintainer who has just plugged a drive in, I want the list to notice when I return to the window, so that I don't have to reload anything.
6. As the maintainer, I want to add a folder by typing its path or pressing _Browse…_, so that I can use whichever is easier.
7. As the maintainer, I want adding a folder to start a sync at once, so that one press is enough.
8. As the maintainer, I want a refused folder explained in one sentence under the field, so that I can correct it.
9. As the maintainer, I want to remove a folder no title plays from, so that the list stays tidy.
10. As the maintainer, I want removing a folder that holds titles refused, with their number, so that an unplugged drive never costs my parents their watch history.
11. As the maintainer whose drive is gone for good, I want to find its titles in Manage library, delete them together and then remove the folder, so that I'm never stuck.
12. As the maintainer, I want adding or removing a folder refused while a sync runs, with a sentence that says when I can, so that a run never loses its footing.
13. As the maintainer, I want a folder to show how many videos I left out and a _Bring back_ button, so that a deletion can be undone.
14. As the maintainer, I want _How to arrange your folders_ one press away, so that I can look up the layout when I need it.

### Sync library

15. As the maintainer, I want one _Sync library_ button with no options, so that there is nothing to choose.
16. As the maintainer, I want it to say when I last synced, so that I know whether it's worth pressing.
17. As the maintainer with no folder linked, I want the button disabled and a line telling me to add one, so that I know the first step.
18. As the maintainer whose folders are all unreachable, I want the button disabled and a line saying why, so that I don't run a sync that can't find anything.
19. As the maintainer, I want new, changed and missing titles all found in one run, so that I don't have to know which kind I have.
20. As the maintainer, I want details and posters fetched for the titles that run added, so that a new film looks finished without another press.
21. As the maintainer whose spreadsheet already filled a title whole, I want TMDB not asked about it, so that my own details stand.
22. As the maintainer, I want values I filled in myself never overwritten or questioned by a sync, so that my work is safe.
23. As the maintainer, I want an unreachable folder skipped and the others synced, so that one unplugged drive doesn't stop everything.

### While it runs

24. As the maintainer, I want to see both stages and which one is under way, so that I know how far along it is.
25. As the maintainer, I want a real count and bar for each stage, so that I can judge how long is left.
26. As the maintainer, I want no count shown until the videos have been counted, so that I'm never shown an invented one.
27. As the maintainer, I want to see the folder or title being worked on, so that I can tell it's moving.
28. As the maintainer, I want to leave the screen while it runs, so that I can get on with something else.
29. As the maintainer in Settings, I want the Sync card to show the progress and _View progress_, so that I can go back to it.
30. As the maintainer, I want the folder being read to say _Checking…_, so that I can see where the sync is.
31. As the maintainer on another screen, I want one message when the sync ends, with _View_, so that I don't have to keep looking.
32. As the maintainer still watching the run, I want no message on top of it, so that I'm not told twice.
33. As a parent, I want to browse and play films while a sync runs, so that it never gets in my way.

### Cancelling

34. As the maintainer, I want to cancel a sync at either stage, so that I'm never stuck waiting.
35. As the maintainer who cancelled, I want everything already added kept, so that the time wasn't wasted.
36. As the maintainer who cancelled, I want to be told what was kept and what to press next, so that I know where I stand.
37. As the maintainer who cancelled, I want the last finished review still there, so that a cancelled run doesn't erase it.

### No key, no connection

38. As the maintainer without a TMDB key, I want the folders synced anyway and one quiet line saying details were skipped, with _Add a key_, so that nothing else is lost.
39. As the maintainer who is offline, I want the same with its own sentence, so that I know why the posters are missing.
40. As the maintainer whose key TMDB refuses, I want that said plainly, so that I don't blame the connection.
41. As the maintainer who loses the connection halfway, I want the details already fetched kept, so that only the rest are missing.
42. As the maintainer, I want to be told before the run ends that details will be skipped, so that I can cancel and fix it.
43. As the maintainer who added no title, I want no line about skipped details, so that I'm not told about something that didn't matter.

### The result and the review

44. As the maintainer with nothing to settle, I want one clear result, _4 titles added_ or _Everything is up to date_, so that I can close it.
45. As the maintainer, I want everything that needs me in one list, so that I don't visit two reviews.
46. As the maintainer, I want what I must fix in my folders kept apart from matches I can pick now, so that I know which I can settle from here.
47. As the maintainer, I want to filter by kind and skip a whole kind or section, so that a long list is quick to clear.
48. As the maintainer who dropped a video at the top of a folder, I want to be told which folder to make for it, so that I can fix it myself.
49. As the maintainer, I want FamilyFlix never to offer to move my files, so that my folders stay mine.
50. As the maintainer, I want a title whose video is gone listed with _Take out of library_, so that my parents don't press a film that can't play.
51. As the maintainer who has since put that video back, I want _Take out_ to notice and keep the film, so that an old row can't cost its history.
52. As the maintainer, I want to pick the right match when TMDB offers several, so that the film gets the right poster.
53. As the maintainer, I want to search by another title when TMDB finds nothing, so that an odd filename isn't a dead end.
54. As the maintainer, I want a title I skip to stay in the library without details, so that skipping is never a loss.
55. As the maintainer, I want a folder problem I skipped to return with the next sync if it's still true, so that I can't forget it forever by accident.
56. As the maintainer, I want _Resolve_ to open the form filled with what was found, so that I only correct what's wrong.
57. As the maintainer who closed FamilyFlix last night, I want the review and its count still there, so that I can finish today.
58. As the maintainer, I want the count in Settings to go down as I settle things, so that it always tells me what's left.
59. As the maintainer who settled everything, I want _All done_, so that I know I can leave.

### Import from spreadsheet

60. As the maintainer with a spreadsheet, I want to choose the file and press _Start import_, so that there is nothing else to set.
61. As the maintainer with no folder linked, I want to be sent to add one first, so that I know where the videos come from.
62. As the maintainer, I want a file FamilyFlix can't read refused in one sentence before anything starts, so that I can choose another.
63. As the maintainer, I want an import to run on the same screen, with the same progress, cancel and review as a sync, so that I learn it once.
64. As the maintainer, I want an import refused while a sync runs, and a sync while an import runs, so that they never mix.

### Editing a title

65. As the maintainer, I want to replace a title's video with one inside a linked folder, so that I can swap in a better copy.
66. As the maintainer who picks a video outside every linked folder, I want the pick refused and explained, with the old video kept, so that nothing breaks.
67. As the maintainer sent to Settings to link that folder, I want Back to return me to the form with everything I'd typed and picked, so that I lose nothing.
68. As the maintainer, I want the video I replaced not added again as another film, so that a swap doesn't make a double.
69. As the maintainer adding episode files to a show, I want the same rule and the same notice, so that both forms behave alike.
70. As the maintainer, I want to go on picking posters, backdrops and subtitles from anywhere, so that only videos are tied to a folder.

### Fetch details, Manage library and Back up

71. As the maintainer, I want asking TMDB called _Fetch details_ everywhere, so that _sync_ means one thing.
72. As the maintainer, I want to fetch details for one title or for those I pick, so that I can finish what a sync left bare.
73. As the maintainer, I want to use _Fetch details_ while a sync runs or its review waits, so that neither spoils the other.
74. As the maintainer, I want _Export_ called _Back up library_, so that its purpose is plain.
75. As the maintainer, I want a backup made by an older version to import as before, so that the rename costs me nothing.

### The empty home and the page column

76. As a parent opening an empty library, I want one message and one button instead of empty shelves, so that the app doesn't look broken.
77. As the maintainer pressing that button, I want to land on the folder field ready to type, so that the first film is two steps away.
78. As a parent with a full library, I want an empty tab to keep its own line, so that I'm not told my shelves are empty when they aren't.
79. As a parent, I want every screen's content in the same place, so that nothing jumps as I move around.
80. As a parent, I want nothing to shift when a scrollbar appears, so that the page stays still.
81. As the maintainer, I want a commit that sets its own page width refused, so that the screens can't drift apart again.

### By keyboard and screen reader

82. As a keyboard user, I want every new button, row and field reachable, with the focus ring, so that I never need the mouse.
83. As a screen reader user, I want refusals announced at once and progress announced politely, so that I know what is happening.
84. As someone whose PC asks for reduced motion, I want the spinner still and its words left to say it, so that nothing spins.

## Implementation Decisions

The log's 36 answers hold. This section gathers the ones that shape the build, then settles what the log leaves open.

### The run

- **A sixth server domain, `sync/`**, over the importer and the enrichment, and injected into the router as they are. The importer still reads nothing online.
- **`createSync`** (new, a deep module) answers `start`, `current`, `last`, `cancel`, `dismiss`, `pickMatch` and `searchMatch`, and passes the importer's presses on. Everything about stages, keys, connections and restoring a review is behind it.
- **One `CurrentSync` snapshot** for a sync and for a spreadsheet import: the phase, the stage a cancel stopped, `done` and a `total` that is `null` until counted, the current item, the folder being read, the titles added, the folders not reached, why details were skipped, and the Problems.
- **The sync has an enrichment of its own**, a second instance, so a **Fetch details** can run beside it. It asks only for titles that run added and that have a **Sync gap**, fills gaps, and raises no **Field conflict**.
- **The walk stays whole before the imports.** Imports then go folder by folder, and a folder is stamped as its last title settles.
- **A new `loose` Problem** for each video at the top of a Library folder, and `several` and `none` for TMDB's. A Title folder that can't be read becomes `failed`. The importer's Activity log goes.

### The last run

- **Migration 23 adds `last_sync`**, one row: the finished run, what its Problems need to be settled, and when it ended. It is written as a run finishes and as each Problem settles, read at start, and erased by a **Factory reset**. Its date is seeded from the newest folder stamp.
- **A cancelled run is never stored.**
- **Only a folder with an unsettled `differs` has its Library sheet held**, until its last one settles, the next run starts or the app quits.

### The client

- **`SyncProvider` and `useSync`** (new), above the routes and inside the snackbar stack. It reads the current run once as the app opens, polls only while a run is live, and raises the one notice.
- **A new feature, `library-sync/`**: the folders card, the Sync card, the run and the review. Settings composes them. `/sync` is the run's screen.
- **`useFormMemory`** (new, a deep module): the **Movie form**'s values and picked files, kept per history entry. A save, a cancel, _Skip this one_ and Back out of the form forget them.
- **`/settings?add=folder`** opens Settings with the folder field focused.
- **The Movie form keeps four jobs**, at `/edit`: two edits and two Resolves.

### Linked only

- **No route takes a video's bytes.** An edit posts the picked video's path, and the server checks for itself that it lies in a Library folder. The video replaced becomes a **Left-out video**.
- **A browser can't replace a video**, having no **Path bridge**: its slot shows what it holds and no picker.
- **The code that reads a copied video goes; no migration deletes a row.** A copied row reads as a missing video.

### The routes

- `POST /api/sync`, `GET /api/sync/current`, `GET /api/sync/last`, `POST /api/sync/current/cancel`, and the Problem presses under `/api/sync/problems/`.
- Gone: every import route, the folder scan, both adds, and the show-folder and film-folder reads. `/api/export` becomes `/api/backup`.

### The layout

- **`PageColumn`** (new primitive) is every screen's column at 960px, with its tokens beside the Page measure. Dialogs that were 600 and 680 are 640.
- **Every vertical scroller keeps a stable gutter.**
- **An ESLint rule of our own, `familyflix/page-layout`**, with five checks, run by `npm run lint`, by the commit hook on what is committed, and by the release workflow on everything.

### Settled here

Cases the log doesn't rule on, or that the code makes awkward:

- **A Problem's id is made from its kind and what it is about**, not drawn at random, so one still true after the next run keeps its id. Without it, linking a folder halfway through a **Resolve** would start a sync, replace the Problem, and lose the form that **Form memory** had just brought back.
- **A press on the Last sync's Problems is refused while a run is live**, with _A sync is running. Try again when it finishes._ A Resolve keeps its form open under that sentence. A Problem the new run no longer raises answers as gone, and the form returns to the review.
- **A Resolve asks whether a held title already plays its video**, as the adds did: a stored row may be days old, and its video may have come in since.
- **A video in a folder linked during an edit may be imported by the sync that link starts.** The save is then refused by today's sentence, _<Title> already plays this file._ The way out is to delete that title and save again, and taking a video on an edit forgets that it was left out.
- **A Take out never deletes a copied video.** A title an older version copied in reads as missing though its file is still there, perhaps the only one: the row, the art and the subtitles go, and the video stays where it lies.
- **A TMDB match is settled from what the Last sync stored**, not from an enrichment run in memory, so it works after a restart. One whose title has been deleted only drops its row.
- **A found path is checked against the folders listed now**, not those of the run that filed it.
- **A folder's sheet hash is recorded with its stamp.** Kept until the end as today, a cancelled run would leave a folder stamped and its sheet still Foreign.
- **A folder whose own sheet raised a `differs` still unsettled as its last title settles is neither stamped nor has its hash recorded until the run finishes**, its details included, so a run cancelled after it leaves the sheet Foreign and untouched, and the next sync raises the difference again.
- **`detailsSkipped` is set as a run starts**, for the line in the future tense, and is `null` on a finished run that had no details due.
- **A title added from the review** (a Resolve, _Import as_) gets no details: its run is over. It stands under _No details_, for **Fetch details**.
- **A spreadsheet import counts as the last sync** in the status line, since it reads every folder too, and it files `loose`, `off-layout` and `missing` Problems as a sync does, in its one section.
- **A cancelled import has its own words**, since the prototype's speak of folders and details: _The titles added so far were kept. Start the import again to add the rest._ Its button reads _Start import_ and reads the same file. The prototype is corrected with the rest in phase 1.
- **`/sync` with no run in memory draws the Last sync**, and with neither goes to Settings. After a restart mid-run there is no cancelled face: the titles added are kept and the last finished review stands.
- **A Factory reset's refusals** become three: a sync, an import, and _Details are being fetched. Stop it before erasing everything._
- **The Sync card learns of a missing key or connection from the enrichment's summary**, as Network does today. That summary loses its counts, its `since` and its last-synced date, whose only reader goes.
- **`npm run lint` ignores the packaged output.** `release/` isn't in ESLint's ignore list, and one packaged build there reports 4,914 errors beside the source's five.

### Phases

1. **Prototype.** The handoff's files into `docs/handoff/`, corrected, and `COMPONENT-SPEC.md`.
2. **The column.** ESLint's five errors, the tokens, `PageColumn`, the gutters, the rule and its hook.
3. **The thinnest sync.** `createSync` over the folders alone, `SyncProvider`, `/sync` running and done, one button in Settings.
4. **Details and the review.** The second stage, the matches, `loose`, the quiet notes, Cancel, `last_sync`.
5. **Settings and the empty home.** The Library section whole. The Library folders page and both scans go.
6. **Import from spreadsheet.** Setup, then the same run. The old import screens, the log and the import mode go.
7. **The form.** Paths only, the refusal, the memory, `/edit`. The adds go, and what read a copied video.
8. **Fetch details.** The name everywhere, two scopes, Network's row gone.
9. **Back up library.** The renames alone.
10. **The walk.** Every state by eye, the end-to-end run, the documents.

### Documents

The glossary and the checklist's entry were written in the grill-me. Phase 10 updates CLAUDE.md, the README's structure and the release checklist. Step 76 is ticked only after the refactor.

## Testing Decisions

- **What a good test proves.** What a person sees and can press, what the routes answer, and what is on the disk and in the library afterwards, through a unit's public interface. No test reads a run's inner state or a hook's.
- **`createSync`** (prior art: the importer's and the enrichment's suites, over a real library, temporary folders and a scripted TMDB client):
  - both stages, and only new titles with a gap asked for;
  - no key, offline, a refused key, a connection lost midway;
  - cancel in each stage, and what each keeps;
  - busy, for a sync and an import;
  - a review restored after a restart and after a cancel, each press still working;
  - a Problem that keeps its id across two runs;
  - a Fetch details beside it.
- **The importer** (prior art: its own suites, on Link alone): `loose`, the stamps and the sheet hash per folder, the held sheets, _Take out_ asking the disk again.
- **`last_sync`** (prior art: the migration suites): the seeded date, one row replaced, erased by a reset, a row it can't read dropped.
- **The routes** (prior art: the route suites): each press, each refusal, no video bytes accepted anywhere, a path outside every folder refused.
- **`SyncProvider`** (prior art: the snackbar and preference providers): attaching, surviving a change of screen, polling only while live, one notice, none on `/sync`.
- **The screens** (prior art: the import and settings suites): every state the handoff's README lists is a named test.
- **`useFormMemory`** (prior art: the Tree memory's suite): values and files back after Settings, separate per entry, forgotten after a save. One walk goes from a Resolve to Settings and back with a sync in between.
- **The lint rule**: each of its five checks over a passing and a failing template. The tokens are pinned by the theme's suite.
- **End to end** (prior art: the ten specs): a new spec covers the empty home, adding a folder, leaving, the notice, the review and a cancel. The three helpers that fill a library become one, and the ten specs follow.
- **By eye, against the prototype**: every state, by keyboard and with reduced motion.

## Out of Scope

- Moving any file for the maintainer, or a _Show folder_ button.
- Queueing a folder added while a sync runs.
- Remembering a skipped Problem from one sync to the next.
- Retrying a title's details in a later sync.
- Fetching details in a spreadsheet import.
- Watching the folders and syncing by itself.
- Deleting copied titles, or rebuilding the two central tables without them.
- Replacing a video from a browser.

## Further Notes

- **This repo's dev library has 28 copied films and 93 copied episodes**, which will read as missing from phase 7. It is reset or seeded again by hand.
- **The stored review ties a future release to today's shape.** A Problem whose shape changes must still be read, or the row dropped.
- **Unsettled TMDB matches go when the next run finishes**, and adding a folder starts one. Those titles stay under _No details_.
- **Not measured:** how long the walk takes before a total is known, on a slow network drive. Phase 3 measures it at 10,000 titles.
- **"Sync" changes owner.** Older documents that say Sync mean TMDB's; from here it is the library's.
