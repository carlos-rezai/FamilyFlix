> **Initiative:** `library-tree`
> **Issue:** #793 (the PRD, step 67)
> **Design log:** `docs/design-logs/85-library-tree.md`
> **Handoff:** `docs/handoff/handoff-library-tree/`, carried into `docs/handoff/` in phase 1 as the log amends it
> **Build order:** step 67, **Library tree**. No migration; no new dependency.

## Problem Statement

**Settings → Manage library** is one flat run of **Title rows** under _Movies N_ / _Series N_ tabs. A household with 20 linked **Library folders** of 500+ titles each reads that as one long list: the maintainer cannot see what a folder holds, cannot find a title by where it lies on disk, and cannot act on many titles at once. **Sync** can say "what's missing", "everything", "what was added" or one title, never _these 40_. An **Export** is always the whole library. **Library folders** shows the folders but not what is in them.

## Solution

**The Library tree: the library drawn as it lies on disk, Library folder → Title folder → files, one organism in three Tree modes on four screens.**

- **Manage library** (`manage`): the tree replaces the tabs and Title rows. A search, an _All / Movies / Series_ kind pill, a Genre filter, the _No details_ and _Can't be reached_ chips, a summary, _Clear filters_, _Expand folders_, _Collapse all_ and **Select**. Each Title folder has one ⋯ menu (_Edit details_, _Sync with TMDB_, _Clear details_, _Delete…_). Select puts a checkbox on every folder and Title folder row, and a sticky **Bulk bar** offers _Sync with TMDB_, _Clear details_ and _Delete…_ over the **Pick**.
- **Library folders** (`peek`): _Titles in these folders_ under the Folders card, read-only; a Title folder's press opens its page.
- **Sync** (`pick`): a fourth scope card, _Pick titles_, opens the tree under the cards; Start reads _Sync N titles_.
- **Export** (`pick`): _What to export_, _The whole library_ / _Choose titles…_, the latter opening the tree in the dialog; the button reads _Export N titles_.
- **Roots**: each listed Library folder in the order added, then _Added in FamilyFlix_ for titles with no listed folder. A movie opens onto its videos and poster; a series onto its poster and **Season folders**, each onto its episode videos. File rows come from the database, never a disk listing.
- **Back comes back**: the search, filters, open folders, page sizes, Select and its picks are kept per history entry, so returning from _Edit details_, a Sync, Library folders or a title's page finds the tree as it was left. A fresh visit starts all collapsed.

## User Stories

### Reading the tree

1. As the maintainer, I want Manage library to show my library as Library folders, each opening onto its Title folders, so that a library of thousands reads as 20 folders, not one long list.
2. As the maintainer, I want the roots in the order I added the folders, so that the tree matches the list on Library folders.
3. As the maintainer, I want a last root, _Added in FamilyFlix_, with the **Managed media directory**'s path under it, so that a title I added by hand has a place.
4. As the maintainer, I want a title whose Library folder I removed from the list to appear under _Added in FamilyFlix_, so that no held title disappears from the tree.
5. As the maintainer, I want _Added in FamilyFlix_ drawn only when it holds a title, so that a household that only links folders sees no empty root.
6. As the maintainer, I want a linked title with no Library folder id placed by its first linked video's folder, so that the tree places it where the old list did.
7. As the maintainer, I want each Library folder row to show its path, _N titles_, _Not scanned yet_ before its first **Folder scan**, and _Can't be reached right now_ when its drive is away, so that a folder's state reads at a glance.
8. As the maintainer, I want each Title folder row to show the title, its year (a series' **Year range**), its rating, its folder name, its **Linked** / **Copied** badge, its file or season and episode counts, its **Details state** and, when unreachable, the danger line, so that the row says everything the Title row did.
9. As the maintainer, I want the rating printed as `★ 7.4` out of ten, the **Shown rating**'s **Score label** after one 12px `StarIcon`, honouring the household's _Fill in ratings from TMDB_, so that the tree prints a rating as the rest of the app does.
10. As the maintainer, I want an unrated title to print no rating, so that the row carries no empty star.
11. As the maintainer, I want a movie's Title folder to open onto its video files and its poster, so that I can see what FamilyFlix holds for it.
12. As the maintainer, I want a series' Title folder to open onto its poster and its Season folders, each with its episode count, and each Season folder onto its episode videos, so that I can see a series as it lies on disk.
13. As the maintainer, I want a Season folder named by the folder its linked episodes lie in, else `Season NN`, so that the tree uses the names on my disk.
14. As the maintainer, I want only videos and the poster shown as file rows, so that subtitles, backdrops and `.nfo` files don't crowd the tree.
15. As the maintainer, I want a linked video named as it lies, and a copied one as it lies in its Media folder, so that every file row names a real file.
16. As the maintainer, I want an unreachable title still to open onto its files, so that a sleeping drive never stops me from seeing what is held.
17. As the maintainer, I want a Title folder's files read only when I open it, so that opening Manage library stays one read.
18. As the maintainer, I want icons to follow what a row is on disk (folder, video, picture), so that a row's glyph says what it is.
19. As the maintainer, I want a folder to draw its first 25 Title folders, then _Show 50 more_ with _N left_, so that a folder of 5,000 stays light.
20. As the maintainer, I want an empty folder to read _Nothing in this folder._, and a folder never scanned to read _Nothing yet. Scan new folders on Library folders to read it._, so that an empty folder isn't mistaken for a broken one.
21. As the maintainer, I want _No Library folders yet._ when the library has none, so that an empty tree explains itself.
22. As the maintainer, I want the tree blank until its read lands, as every Settings read is, so that no loader flashes and then moves.
23. As the maintainer, I want a fresh visit to Manage library to start with every folder collapsed, so that the tree opens the same way every time.

### Finding a title

24. As the maintainer, I want a search box, _Search titles_, that matches the title alone, case folded, so that I find a title by its name.
25. As the maintainer, I want the hit marked in the title, so that I see why the row matched.
26. As the maintainer, I want the search to settle before it filters (the **Settled text** rule), so that typing doesn't redraw the tree per key.
27. As the maintainer, I want an _All N_ / _Movies N_ / _Series N_ pill counting the whole library, so that I can narrow to one kind without splitting each folder in two.
28. As the maintainer, I want a Genre filter, _All Genres_ then every genre a held title has, A to Z, so that I can find every Western in my library.
29. As the maintainer, I want the Genre filter to match a title holding the genre at any place, the household's _First genre only_ switch aside, so that the maintainer's filter finds every title with the genre.
30. As the maintainer, I want a title with no genres never to match a genre, so that the filter means "has this genre".
31. As the maintainer, I want _No details N_ and _Can't be reached N_ chips, counted over the whole library, a title matching either showing, so that I can find the titles that need attention.
32. As the maintainer, I want every folder with no match hidden and every folder with a match opened while a filter is on, so that the matches are in sight without clicking.
33. As the maintainer, I want a folder I close under a filter to stay closed, so that the tree doesn't fight me.
34. As the maintainer, I want a folder's count to read _12 of 530 titles_ while filtering, and the summary _37 of 1,439 titles_ (else _1,439 titles in 7 folders_), so that I know how much matched.
35. As the maintainer, I want _Clear filters_ shown whenever a filter is on, so that one press brings back the whole tree.
36. As the maintainer, I want _No titles match. Clear the filters to see every folder._ when nothing matches, so that an empty result explains itself.
37. As the maintainer, I want _Expand folders_ and _Collapse all_, so that I can open or close every root at once.
38. As the maintainer, I want an old Manage library URL holding `?tab=` read past, so that a stale link still opens the page.

### Keyboard and accessibility

39. As the maintainer, I want the tree to be one Tab stop with a roving focus, so that the keyboard doesn't walk every row.
40. As the maintainer, I want ↓ / ↑ to move among visible rows, → to open a closed row or go to its first child, ← to close an open row or go to its parent, and Home / End to the first and last visible row, so that the tree moves like any tree.
41. As the maintainer, I want Enter and Space to do the row's press, so that a row opens, closes or ticks from the keyboard.
42. As the maintainer, I want Tab to reach the row's checkbox, then its ⋯, then leave the tree, so that the row's own controls are reachable.
43. As a screen reader user, I want `role="tree"`, `treeitem`, `aria-level`, `aria-expanded` on rows that open and `aria-checked="mixed"` on a partly ticked folder, so that the tree is announced as a tree.

### Managing one title

44. As the maintainer, I want one ⋯ menu per Title folder with _Edit details_, _Sync with TMDB_, _Clear details_ and _Delete…_ in that order, with hints, so that a title's actions are in one place.
45. As the maintainer, I want _Clear details_ disabled for a title with _No details_, so that I'm not offered a no-op.
46. As the maintainer, I want a Library folder row to have no menu, and the toolbar's _Library folders_ link to take me to Library folders, so that a folder is managed where it is listed.
47. As the maintainer, I want _Edit details_ to open the **Movie form**'s edit and its Save to bring me back to the tree as I left it, so that editing doesn't lose my place.
48. As the maintainer, I want _Sync with TMDB_ on one title to open Sync **Started on arrival**, its Finish reading _Back to Manage library_ and going one step back, so that a one-title Sync returns to the tree, not to the title.
49. As the maintainer, I want one title's Delete and Clear dialogs to read exactly as today's, so that a single action is unchanged.

### Managing many

50. As the maintainer, I want **Select** to put a checkbox on every folder and Title folder row, and to become **Done**, so that I can tick many titles.
51. As the maintainer, I want a folder's checkbox to tick its matching titles only, tri-state over them, so that a filter plus a folder tick picks exactly what I see.
52. As the maintainer, I want a Season folder to have no checkbox, so that the Pick is always whole titles.
53. As the maintainer, I want a sticky Bulk bar under the tree once one title is picked: _37 titles picked_ · _31 movies · 6 series_ · _Clear selection_ · _Sync with TMDB_ · _Clear details_ · _Delete…_, so that I act on the Pick in one place.
54. As the maintainer, I want the Bulk bar's _Clear details_ disabled when every picked title already has none, so that I'm not offered a no-op.
55. As the maintainer, I want **Done** to drop the picks, so that leaving Select leaves no hidden selection.
56. As the maintainer, I want _Delete 37 titles?_ to list what goes (_Their details, poster and artwork_ · _Their watch history, rating and heart_ · _FamilyFlix's copies of N titles_ when any is copied) and what stays (_The files of N linked titles, where they lie_ · _Everything else in your Library folders_), so that I know what a bulk Delete costs.
57. As the maintainer, I want the bulk Delete confirmed by its count, _Delete 37 titles_, not a typed word, so that the dialog is the one I know, made plural.
58. As the maintainer, I want _Clear details of 37 titles?_ to list today's goes and what stays (_Their titles and files_ · _Watch history, rating and heart_), so that a bulk Clear reads like a single one.
59. As the maintainer, I want _Deleting 37 titles_ and the Clear's loader in flight, under the **Busy phase**, so that a long write shows it is working.
60. As the maintainer, I want _37 titles were deleted._ and _Details cleared for 37 titles._ when done, and the tree redrawn from the library as it now stands, so that the result is in sight.
61. As the maintainer, I want each title deleted or cleared as the single route does it, row first, then bytes, best-effort, so that a bulk action is many single actions.
62. As the maintainer, I want a bulk Delete never to touch a linked original in a Library folder, so that the tree can never delete my films.
63. As the maintainer, I want an unreachable title still to be cleared and deleted, so that a sleeping drive doesn't stop housekeeping.
64. As the maintainer, I want the Bulk bar's _Sync with TMDB_ to open Sync with _Pick titles_ chosen and my picks already ticked, so that a bulk Sync is two presses.
65. As the maintainer, I want Back from that Sync to bring me to the tree as I left it, picks and all, so that I can change my mind.

### Library folders

66. As the maintainer, I want _Titles in these folders_ under the Folders card, a read-only tree 460px tall, so that I can see what a folder holds before I Scan or remove it.
67. As the maintainer, I want a Title folder's press there to open its movie or series page, and Back to return to the tree as I left it, so that peeking is safe.
68. As the maintainer, I want no chevron, menu or checkbox on a Title folder in the peek, so that the peek is only a look.
69. As the maintainer, I want the Library folders page's stale Loose videos / Tidy comment gone, so that the code names no dropped step.

### Sync a pick

70. As the maintainer, I want a fourth scope card, _Pick titles_, reading _Choose them folder by folder_ or _N titles picked from your Library folders_, so that I can sync _these 40_.
71. As the maintainer, I want the tree in `pick` mode, 440px tall, under the cards while _Pick titles_ is chosen, so that I pick without leaving Sync.
72. As the maintainer, I want Start to read _Sync N titles_ and be disabled with none picked, so that a Sync of nothing can't start.
73. As the maintainer, I want a `picked` Sync to search exactly the titles I picked, movies and series by their own ids, so that nothing else in the library is touched.
74. As the maintainer, I want a `picked` Sync refused for unreachable titles as any Sync is today, so that the rule doesn't change for picks.

### Export a pick

75. As the maintainer, I want _What to export_, _The whole library_ / _Choose titles…_, between _Folder name_ and _Include_, so that I can export one folder's worth or one franchise.
76. As the maintainer, I want _Choose titles…_ to open the tree in `pick` mode, 300px tall, in a 600px dialog that scrolls, so that picking fits the dialog.
77. As the maintainer, I want the label row's count to read _N titles_ and the button _Export N titles_ while picking, so that I know what the Export holds.
78. As the maintainer, I want an Export of a pick to write only the picked titles and their **Library sheet** rows into its own new folder, so that a part exports like the whole.
79. As the maintainer, I want a sheet of a pick to import like any sheet, **Already in library** settling what is held, so that re-importing a part needs no new rule.
80. As the maintainer, I want the toolbar to wrap in the Export dialog, the search on its own line, so that the 600px dialog holds the tree.

### State per visit

81. As the maintainer, I want the search, kind, genre, chips, open folders and series, page sizes, Select and its picks kept per history entry, so that Back finds the tree as it was left.
82. As the maintainer, I want a new visit from Settings to start clean, so that old filters never ambush me.
83. As the maintainer, I want the page's scroll restored on Back, as every Maintainer page's is, so that I land on the row I left.
84. As the maintainer, I want the accent **Fab** back-to-top on Manage library past the **Scroll threshold**, so that the top of a long tree is one press away with the control I know.
85. As the maintainer, I want Manage library to keep the 880px **Page measure**, so that moving between Maintainer screens never moves the content.

### Scale

86. As the maintainer, I want a household of 10,000 titles over 20 folders to open Manage library, filter and tick a 500-title folder without a visible stall, so that the tree serves the library it was built for.

## Implementation Decisions

### Shape

- **One organism, three Tree modes, four hosts.** `LibraryTree` (`features/library-tree/`) takes `mode`, `height` (0: the page scrolls; > 0: the tree scrolls in that height), `pick` and `onPick` (`pick` mode: the host holds the Pick), and the navigation callbacks `onEdit`, `onSync`, `onSyncMany`, `onOpenFolders`, `onOpenTitle`. The `Accordion` is not used: it unmounts its body and has no `aria-level`.
- **Files from the database, never a disk listing.** A Title folder's rows are read once when it is first opened.
- **One read of the whole library, filtered, counted and paged in the browser** by pure units. Paging pages what is drawn, not what is read. No virtual list.

### Types (shared, both build targets)

- `LibraryTitle` grows `libraryFolderId` (`null` under _Added in FamilyFlix_), `folderName` (its Title folder's name, else its Media folder's), `genres` (held order), `rating` and `tmdbScore`. `LibraryTitles` retires.
- New: `LibraryTreeFolder` (`id` (`null` for _Added in FamilyFlix_), `path`, `reachable`, `scanned`); `LibraryTree` (`folders`, then every title A to Z); `TitlePick` (`movieIds`, `seriesIds`: split by table, never one id list); `TreeFile` (`name`, `kind: 'video' | 'image'`); `TitleFiles` (a movie's files, or a series' files and its seasons `{ number, folder, files }`); `TreeMode`.
- `ENRICH_SCOPES` gains `'picked'`; `StartEnrichment` gains `movieIds?` and `seriesIds?`, for `picked` alone; `EnrichQuery` gains `picked?` and `from?: 'manage'`; `StartExport` gains `pick?: TitlePick`, absent for the whole library.

### Server

- `media/libraryTitleList` becomes `media/libraryTree`: the roots (each listed folder in the order added, its reachability checked once per folder, its `scanned` flag; then _Added in FamilyFlix_ when it holds a title) and the grown title. A title sits under `libraryFolderId ?? its first linked video's folder`; one whose folder is no longer listed falls to _Added in FamilyFlix_.
- New domain unit `media/titleFiles`: a movie's held videos and poster by file name; a series' poster and its Season folders, each named by the folder its linked episodes lie in, else `spellSeasonFolder`, with its episode videos. Reads no directory; an unreachable title still answers.
- New domain units for the bulk writes, Delete and Clear details over a `TitlePick`, each title as the single route does it (row first, then bytes, best-effort), each answering the Library tree as it now stands. No `409` while an Import or Sync runs.
- Routes, HTTP only: `GET /api/library-tree` → `LibraryTree`; `GET /api/library-tree/movies/:id` and `/series/:id` → `TitleFiles` or `404`; `POST /api/library-tree/delete` and `POST /api/library-tree/clear-details`, body `TitlePick` → `LibraryTree`.
- Retired: `GET /api/library-titles` (no other reader), `POST /api/movies/:id/clear-details` and `POST /api/series/:id/clear-details` (the tree sends one title through the bulk route). `DELETE /api/movies|series/:id` stay for the detail pages.
- Enrichment: the `picked` scope searches exactly the named movies and series; its reachability refusal as today.
- Export: `pick` narrows the titles written and their sheet rows; absent, the whole library as today. The Export still only adds its own new folder.

### Frontend

- New atom `Checkbox`: a tri-state `<button role="checkbox">`, `checked: boolean | 'mixed'`, `label`, `onChange`, `disabled`.
- `features/library-tree/`: `LibraryTree`, `TreeRow` (four row kinds plus _Show N more_ and note rows; replaces `TitleRow`), `TreeToolbar` (two rows), `BulkBar` (sticky), `useLibraryTree` (the read, the per-entry memory, the files reads, the writes; replaces `useLibraryTitles`), `libraryTreeView` (pure: filter, rows, counts, summary, ticks, bar words, arrow-key moves), and its `api/`.
- Moved from `features/manage-library/` into `features/library-tree/`: `ClearDialog`, `DeleteTitleDialog`, `DeleteTitleBody`, `GoesAndStays`, `libraryTitleView`. `deleteView` and `clearView` take one title or several; the movie and series pages import `DeleteTitleBody` and `deleteView` from the new home.
- `ManageLibrary` keeps the header and the new lede, and renders `<LibraryTree mode="manage">` with the navigation it hands out. The tabs and `?tab=` retire.
- `useSettledText` moves from `features/search/` to `src/hooks/`, unchanged, now that two features use it.
- **Per-entry memory**: a module-level map keyed by `location.key` (the `useRestoredScroll` pattern) holds the search, kind, genre, chips, open folders and series, page sizes, Select and its picks. Not the URL, not `sessionStorage`.
- **The Pick to Sync**: the Bulk bar's _Sync with TMDB_ pushes `enrichPath({ picked: true, from: 'manage' })` with the `TitlePick` as React Router location state, which seeds Sync's tree. The app's first use of location state.
- `enrichPath` gains `picked` and `from`. `EnrichmentSetup` gains the _Pick titles_ `ScopeCard` and the tree at 440px; `enrichmentView` gains _Sync N titles_ and _Back to Manage library_.
- `LibraryFolders` gains the peek (`height` 460). `ExportModal` gains _What to export_ (two `ChoiceCard`s), the tree at 300px, 600px wide and scrolling.
- `MaintainerLayout` gains a `backToTop` flag mounting the existing `BackToTop` over its scroll container; `ManageLibraryPage` passes it.
- Existing icons are used (`FolderIcon`, `VideoIcon`, `ImageIcon`, `ChevronRightIcon`, `ArrowUpIcon`); no `mol.BackToTop`.

### Prototype (phase 1)

- Carried into `docs/handoff/`: `feat.LibraryTree`, `prim.Checkbox`, `prim.Icon`, and the changed `page.ManageLibraryPage`, `page.LibraryFoldersPage`, `feat.EnrichmentFlow`, `feat.ExportModal`, amended per log 85 (icons' paths as the code's, `★ 7.4`, plural dialogs, 880 wide, `mol.Fab` past 420px, the Tidy comment removed). `mol.BackToTop` and the unchanged copies are not carried. `COMPONENT-SPEC.md` gains the entries.

### Phases

1. The tree on Manage library, read-only: the prototype carried, the read, `Checkbox`, the organism in `manage` with toolbar, roots, Title folders, paging, keyboard and memory; the tabs and `TitleRow` retire.
2. Files: the files read; Title and Season folders open onto their rows.
3. Manage: the ⋯ menu, Select, the Bulk bar, the bulk writes, the dialogs moved and made plural; one-title Sync's _Back to Manage library_; `BackToTop` on the page.
4. Pick and peek: Library folders' peek; Sync's _Pick titles_ and `picked`, seeded from the bulk Sync; Export's _What to export_ and its pick.
5. Walk it at scale: a seeded household of 10,000 titles over 20 folders (read time and size, first draw, a filter, a 500-title tick); the `libraryTree` spec; every Back of the handoff's navigation table walked.

## Testing Decisions

- A good test proves external behaviour: what a pure unit returns for an input, what a route answers and what it leaves in the database and on disk, what the window draws and does on a press. Never internal state, call order or styled-component internals.
- **Pure units, each with its suite**: `libraryTreeView` (the filter; the rows: roots, levels, open state, auto-open under a filter and a folder closed under it, paging, _Show N more_ and the note rows; counts and summary; the tri-state folder tick; the Bulk bar's words; the arrow-key moves), `deleteView` / `clearView` for one and several, `enrichPath` with `picked` and `from`, `enrichmentView`'s new words.
- **Atoms and organisms**: `Checkbox` (the three states, the label, disabled); `LibraryTree` per mode, through @testing-library over a mocked wire (`manage`: menus, chips, Select, Bulk bar, dialogs, notices; `pick`: ticks reach `onPick`; `peek`: a press reaches `onOpenTitle`, no menus); the per-entry memory surviving a remount on the same key and not on a new one; `ManageLibrary`, `LibraryFolders`, `EnrichmentSetup`, `ExportModal` with their new parts; `MaintainerLayout`'s `backToTop`.
- **Server**: `media/libraryTree` (roots in order, `scanned`, reachability, `folderName`, a removed folder's titles under _Added in FamilyFlix_, _Added in FamilyFlix_ absent when empty, the grown title); `media/titleFiles` (a movie's videos and poster, a series' Season folders by their linked folder else `Season NN`, no disk read, `404`); the bulk writes (row first then bytes, linked originals untouched, the answered tree); the `picked` Enrichment scope; the Export's pick; the retired routes gone. Through the real router, as the route suites do.
- **End-to-end**: a `libraryTree` spec in phase 5, in its own **Spec sandbox**, walking the handoff's navigation table.
- **Prior art**: `libraryTitleList`'s and `libraryTitleView`'s suites, `ManageLibrary`'s and `TitleRow`'s suites (which the new ones replace), `useRestoredScroll`'s suite for the per-entry memory, the enrichment and export route suites, `e2e/specs/` for the spec.

## Out of Scope

- A disk listing of what FamilyFlix doesn't hold; subtitles, backdrops and `.nfo` as rows.
- Grouping the Import review or the Enrichment review by Library folder.
- A per-folder Scan (logs 30, 54).
- A Rating filter in the tree.
- A menu on a Library folder row.
- Back to top on any Maintainer page but Manage library.
- A virtual list; paged server reads; a pick endpoint; a server-held selection.
- The tree state in the URL or `sessionStorage`.
- A `409` refusal of a bulk write while an Import or Sync runs; a typed confirmation for a bulk Delete.
- Widening Manage library to 960px.
- Browse, the Genre page, Search, the Series and Season pages: unchanged.

## Further Notes

- Design log 85 is the source of truth; where the handoff README and the log differ, the log wins.
- The whole library crosses the loopback on each visit; phase 5 measures it on 10,000 titles rather than designing it away.
- Four hosts share one organism, so a change to it is walked four times.
- Glossary: the _Library tree_ section of `docs/ubiquitous-language.md` (log 85) names **Library tree**, **Tree mode**, **Tree row**, **Added in FamilyFlix**, **Title files**, **Tree page**, **Tree memory**, **Pick**, **Select**, **Bulk bar** and **Checkbox**, and retires the **Title row**.
- CLAUDE.md and the README's _Project Structure_ do not change.
