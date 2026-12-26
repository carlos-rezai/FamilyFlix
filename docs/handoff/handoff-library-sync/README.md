# Library, Sync and Import: handoff

Initiative `library-sync`, proposed step 76. A **Claude Design** handoff, written before the `grill-me`. It follows the brief in `docs/handoff` ("Redesign the Library section of FamilyFlix's Settings, and the screens it leads to"). It is a proposal: the _Open questions_ at the end are the grill's to settle. The prototype was linted and syntax-checked, and its logic ran in Node across every state below. It was not rendered, so expect small visual fixes.

## The idea

Videos are only ever linked. So adding a title is: **put it in a linked folder, press Sync library.** Everything that existed to get a title in by hand goes: the Add a title form, the Library folders page and its tree, Scan new folders, Scan all folders, the Link or Copy choice, and the Sync in Network. What is left is one list of folders, one button and one review.

## Settings > Library, top to bottom

`page.SettingsPage` draws the heading _Library_ and then `feat.LibrarySettings` (new), 18px between its blocks.

1. **Linked folders** card (padding 20, `--color-surface`, `--radius-md`). Title 16/600, then _FamilyFlix plays your videos from these folders. It never copies, moves or deletes them._ (13px faint, 16px below). Then one `mol.FolderRow` per folder, 8px apart. With none: a dashed box, _No folders yet. Add the folder that holds your movies and series._
2. **Add a folder** (inside the same card, 20px under the list). Caption _Add a folder_ (13/600). One row, 10px gaps: a mono path field (50px, placeholder `D:\Movies`), `Browse…` (secondary) and `Add folder` (primary once something is typed, else secondary). Under it one line, 13px: _Adding a folder starts a sync._ or, when refused, the reason in `--color-danger` (the field's border turns danger too). Enter adds.
3. **Sync library** card (same padding; border `--color-accent-line`, or soft with no folder). Left: _Sync library_ 16/600, then the status line. Right: the button. A second faint line says what will be skipped (see _No TMDB key_ and _Offline_). While a run goes, a 6px bar, a progress line and _Cancel_ appear under it.
4. Three rows, the existing action-row style, 8px apart: **Manage library**, **Import from spreadsheet**, **Back up library**.

Network keeps the TMDB key and its test, and nothing else. Playback, Display, Storage and About are untouched.

### Linked folder row (`mol.FolderRow`, amended)

| State            | First line                                                                 | Notes                                                                         |
| ---------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Normal           | `214 titles` (`1 title`)                                                   | faint                                                                         |
| Not synced yet   | `Not synced yet`, or `12 titles · not synced yet`                          |                                                                               |
| Can't be reached | `Can’t be reached right now`                                               | `--color-danger`; wins over not synced                                        |
| Busy             | a 12px spinner and `Checking…`                                             | while a sync reads this folder; Remove and Bring back go inert                |
| Videos left out  | second line `3 videos left out` and **Bring back**                         | shown with any first line; Bring back forgets them so the next sync adds them |
| Removal refused  | one `--color-danger` sentence under the row, the row's border turns danger | see _Refusals_                                                                |

Remove is a 32px ✕ with the label _Remove D:\Movies_.

### Status line (Sync card)

| When                      | Reads                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| No folder                 | `Add a folder to start.` (the button is disabled)                                                                                |
| Never synced              | `Not synced yet`                                                                                                                 |
| Idle                      | `Last synced yesterday` (`just now`, `3 days ago`)                                                                               |
| Idle, something to settle | `Last synced yesterday · 3 need attention` (`1 needs attention`). The count is a button in `--color-accent`; it opens the review |
| Running                   | `Checking folders…`, then `Fetching details…`; the button reads **View progress** (secondary)                                    |

The attention count is the number of unsettled Problems from the last run. It drops as they are settled or skipped.

## Sync library

One press checks every linked folder for new, changed and missing titles, then fetches TMDB details and posters for the titles that run added, and only those. No setup screen, no options.

`feat.SyncRun` (new) is the screen. It opens when you press the button, and the run keeps going if you leave: **Back** returns to Settings, where the Sync card shows the bar and **View progress** brings you back. A snackbar tells you when a run you left finishes (_4 titles added._ with **View**).

### Faces

**Running.** One card (padding 26). A step line: `① Checking folders → ② Fetching details`, a 24px dot each (green ✓ done, accent number active, faint waiting, faint `–` and struck through when skipped). Under it a 24px serif headline (_Checking your folders…_ then _Fetching details…_), a stat line (_Checked 121 of 304 videos_, then _Details for 2 of 4 new titles_), a 10px `ProgressBar` that restarts for stage 2, the current item in mono (a folder path, then a title) and `Elapsed 0:14`. Real, determinate progress for both stages. Under the card: **Cancel** (secondary) and _You can leave this screen. The sync keeps going._ When details will be skipped, the card says so in one faint line.

**Cancelled.** _Sync cancelled._ then, from stage 1, _The folders checked so far were kept. Press Sync library to start again._ and, from stage 2, _The new titles are in your library, some without their details. Fetch them from Manage library._ Buttons: **Sync library** (primary), **Back to Settings**.

**Done** (nothing to settle). A 56px green tick and the headline, 28px serif: _4 titles added_ (_1 title added_) or _Everything is up to date_, with `Checked 3 folders.` under it (and _Nothing new or missing._ when up to date). Quiet notes under the card (13px faint): the skipped details, and any unreachable folder. Buttons: **Done**, and **View library** when titles were added.

**Review** (something to settle). Two tiles (the Import review's): the green count _titles added_ and the accent count _need your attention_. Then the quiet notes. Then **Needs attention**: the **Kind filter** (`PillTabs`, _All 4_ then each kind with its count, drawn with two kinds or more) with its **bulk actions** at the end of the row (_Skip all_ for every kind, _Import all as guessed_ for Not in sheet, _Keep all mine_ for Differs; no confirm). Then two sections, 26px apart, each a serif 20px heading, a count, a **Skip all** and a one-line hint:

- **In your folders**: _Fix these in your folders, then sync again. Or skip them for now._ Missing, loose video, no video, unplaced and the like.
- **Matches on TMDB**: _Pick the right match. A title you skip stays in your library without details._

Inside a section, Problems that share a title are one `mol.Accordion` (a group of one is its bare row), hard kinds first, as the Import review draws them. When everything is settled, _✓ All done_ and _Everything has been settled._ Buttons: **Done**, **View library**.

### Problem kinds in a sync

| Kind                                | Dot              | Reason (exact)                                                                                                                                                          | Face                                                                                          |
| ----------------------------------- | ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `loose` (new)                       | gold `#c9a86a`   | _This video is loose in E:\Movies. It needs its own folder, such as E:\Movies\Heat. Make one, put the video in it, then sync again. FamilyFlix never moves your files._ | none. **No Resolve and no move.** _Skip_ only                                                 |
| `missing`                           | `--color-danger` | _Its video is gone from E:\Movies\Salt and Cedar (2021)._                                                                                                               | **Take out of library**                                                                       |
| `several` (new)                     | accent           | _Several titles on TMDB match. Pick the right one._                                                                                                                     | one card per candidate: title, then `Movie · 1963 · Drama`. A press saves it (_Match saved._) |
| `none` (new)                        | faint            | _Nothing on TMDB matches this title._                                                                                                                                   | dashed **Search by title**                                                                    |
| `no-video`, `unplaced`, `ambiguous` | as today         | as today                                                                                                                                                                | as today                                                                                      |

Resolve is on the kinds that have a form to open (as today). The loose video is deliberately the one kind that cannot be fixed from inside FamilyFlix.

### Quiet notes (never a dialog, never red)

- No TMDB key, titles added: _Details and posters were skipped because there is no TMDB key._ **Add a key** (a text button to Settings).
- Offline, titles added: _You’re offline, so details and posters were skipped._
- A folder unreachable: _F:\Kids couldn’t be reached, so it was skipped._ (_3 folders couldn’t be reached, so they were skipped._)
- While running, the same first two, in the future tense: _Details and posters will be skipped because there is no TMDB key._ In both cases stage 2 reads _Fetching details (skipped)_.

The sync always syncs the folders first. Without a key or a connection nothing else is lost.

## Import from spreadsheet

`feat.ImportFlow`, simplified to setup only. Heading _Import from spreadsheet_; lede _Add the titles in a spreadsheet to your library. Each row finds its video in one of your linked folders._ A **Spreadsheet** caption, a mono path field with a sheet glyph and **Choose file…** beside it, a line under it (_An .xlsx or .csv file with one row for each title._, or the refusal), then **Start import**. Gone: the folder list, the Link or Copy choice, the TMDB check, the folder rules and the examples.

With no linked folder a card says _Link a folder first_ and _The spreadsheet lists your titles. The videos come from a folder you have linked._ with **Add a folder** (to Settings, path field focused); **Start import** is dimmed and inert.

Start opens the same `feat.SyncRun` on its spreadsheet face: stages _Reading the spreadsheet_ and _Adding titles_, `Read 412 of 1,240 rows`, then `Added 300 of 1,229 titles`. Its review is the same design, with the spreadsheet's kinds (No folder, Ambiguous, Not in sheet, Differs, Missing details, Failed, Unplaced) in one section, _In your spreadsheet and folders_.

Refusals (one sentence, `--color-danger`, under the field, the field's border danger): _Choose a spreadsheet first._, _That file isn’t a spreadsheet FamilyFlix can read. Choose an .xlsx or .csv file._, _Link a folder first._, _A sync is running. Start the import when it finishes._

## Refusals, in one place

| Where                        | Sentence                                                                                          |
| ---------------------------- | ------------------------------------------------------------------------------------------------- |
| Add folder, empty            | _Type a folder path, or press Browse._                                                            |
| Add folder, no drive         | _Type the folder’s full path, starting with its drive._                                           |
| Add folder, same folder      | _That folder is already in your library folders._                                                 |
| Add folder, inside one       | _That folder is inside E:\Movies, which is already a library folder._                             |
| Add folder, holds one        | _That folder holds E:\Movies, which is already a library folder._                                 |
| Add folder, FamilyFlix's own | _That folder is where FamilyFlix keeps its own files. Choose another one._                        |
| Add or remove, mid-sync      | _A sync is running. Add the folder when it finishes._ and _… Remove the folder when it finishes._ |
| Remove, titles play from it  | _12 titles play from this folder. Delete them first, then remove the folder._ (_1 title plays …_) |

A successful add starts a sync at once, without a prompt. An unreachable folder re-added under another drive letter is re-pointed in place (as today) and also starts one.

## Edit details: the replacement video

The Link or copy group is gone. A replacement video has to come from a linked folder, so when a pick is not, the pick is not taken (the Video field stays as it was) and the Files card draws, under the field, a bordered notice (`role="alert"`, danger border, 8% danger fill):

> **That video isn’t in a linked folder.**
> FamilyFlix plays videos from where they are, so a new video has to be inside a folder you have linked. **Link a folder in Settings**

The last words are a text button to Settings with the path field focused. The next pick, or Remove, clears the notice. In the prototype every second pick is outside a linked folder, so both outcomes can be seen.

## Also updated

- **Empty home** (`page.LibraryPage`): with no title, the header stays and the shelves are replaced by a centred block: a 72px accent tile with a folder, _Your shelves are empty_ (serif 30), _Add a folder to start filling your shelves._ (16, `--color-text-dim`), and a primary **Add a folder** that opens Settings with the path field focused.
- **Manage library**: its _Library folders_ link now opens Settings. The tree's empty folder line reads _Nothing yet. Press Sync library in Settings to read it._
- **Fetch details** is the one name for TMDB on a title or on picked titles: the menu item on a movie and a series (_⟳ Fetch details_), the Manage library menu and bulk bar, the flow's heading, its _What to fetch_ caption, its _Fetch again_ and its button (_Fetch details for 3 titles_). The flow offers only _Just this movie_ or _Pick titles_. Its status in the Library tree reads _Details from TMDB_.
- **Back up library** is the new name of the export dialog (heading, _What to back up_, the button, _Backup ready_).

## Prototype steps

The **Library states** tweak (the Scenario control) jumps to each state the brief lists. Each can also be reached by clicking.

| Scenario               | Lands on                                                           | By clicking                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Default                | Settings                                                           | the starting library: a normal folder with 3 videos left out, an unreachable one, one not synced, _Last synced yesterday · 4 need attention_ |
| No folders             | Settings, no folders; Back shows the empty home                    | remove every folder (the first refuses: 12 titles play from it)                                                                              |
| One folder, not synced | Settings, `D:\Movies`, _Not synced yet_                            | add `D:\Movies` from the empty home                                                                                                          |
| Several folders        | Settings, three folders                                            |                                                                                                                                              |
| One unreachable        | Settings, `F:\Kids` can't be reached                               |                                                                                                                                              |
| Syncing folders        | the run, stage 1, frozen at 121 of 304 videos; the folder row busy | press **Sync library**, or add a folder                                                                                                      |
| Fetching details       | the run, stage 2                                                   |                                                                                                                                              |
| Cancelled              | the cancelled face                                                 | press **Cancel**                                                                                                                             |
| Up to date             | done, _Everything is up to date_                                   | the third press of Sync library                                                                                                              |
| Titles added           | done, _4 titles added_                                             | the first press                                                                                                                              |
| Needs attention        | review, 4 Problems in two sections                                 | the second press, or the count on the Sync card                                                                                              |
| No TMDB key            | done with the skipped-details note                                 | clear the key in Network, then sync                                                                                                          |
| Offline                | done with the offline note                                         |                                                                                                                                              |
| Spreadsheet refused    | Import, the file-type refusal                                      | type `notes.txt` and press **Start import**                                                                                                  |

The prototype's three Sync outcomes follow each other: titles added, needs attention, up to date. The spreadsheet run adds 1,229 titles and 11 Problems. The scenario states are frozen so they can be looked at; a run you start yourself moves.

Things to try: add `D:\Films` (starts a sync); add `E:\Movies` again (refused); add during a run (refused); Back out of a run and press **View progress**; Cancel in stage 2; open a Problem's **Resolve** and Save or Skip (it returns to the review); Heat.mkv has no Resolve; Take out of library; pick a TMDB match; Edit details in Manage library, then pick a video twice.

## Transitions and motion

All from the step 75 tokens. Screens arrive with `ffScreen` (240 ms, opacity). A progress bar's width eases in `--dur-base`. The busy spinner is `ffSpin`, 0.8 s linear, 12px (new in `tokens.css`); under reduced motion it stops, and the words _Checking…_ carry the state alone. Status text changes without animation. Buttons, rows and the pills use the existing hover, press and focus styles; every new control has `style-focus-visible` (the 3px focus ring), the path fields keep their native focus, the refusals are `role="alert"`, the status lines and the run's stat line are `aria-live="polite"`, and the step line is an ordered list with `aria-current="step"` on the active stage. Everything is reachable by keyboard.

## Components

**Reused unchanged:** `prim.Button`, `prim.IconButton`, `prim.ProgressBar`, `prim.Toggle`, `mol.PillTabs`, `mol.Accordion`, `mol.ProblemRow`'s existing faces, `mol.Snackbar`, `mol.ConfirmDialog`, the action-row style of Settings.

**Added (2):** `feat.LibrarySettings`, `feat.SyncRun`.

**Amended (9):** `mol.FolderRow` (busy, refusal), `mol.ProblemRow` (kinds `loose`, `several`, `none`; faces match and no-match), `feat.ImportFlow` (setup only), `feat.EnrichmentFlow` (renamed, two scopes), `feat.MovieForm` (no Link or Copy; the Video refusal), `page.LibraryPage` (empty home), `page.SettingsPage`, `feat.ExportModal` (renamed), `feat.LibraryTree` (wording), plus `tokens.css` (`ffSpin`), `page.MoviePage` and `page.SeriesPage` (the menu label).

**Retired:** `page.LibraryFoldersPage`, Scan new folders and Scan all folders, Add a title and the add form's entry (the form stays), the Link or Copy choice (`ImportModeChoice`, the form's Import mode group, `impMode`, `fMode`, `fLinkOff`), `FolderShapes`, `mol.EnrichCheckCard`, Settings > Network > Sync metadata & posters, the whole-library Sync scopes (_Only what's missing_, _Everything_, _Just what was added_), and the Import flow's folder list, run and review. The Library tree's `peek` mode has no caller left.

**Dormant in the prototype, to delete in code:** the add-only parts of `feat.MovieForm` (the Movie and Series tabs, the Show folder pick, the _Add and sync_ check) and the Import flow's old model fields. Edit details and Resolve do not use them.

## Open questions

1. **Removing a folder that holds titles.** Every title plays from its folder now, so the rule _N titles play from this folder. Delete them first_ refuses every folder that has any. Should Remove instead offer to delete the folder's titles (a confirm that says how many), or remove them silently? An unreachable folder, whose drive is gone, is the case that hurts: its titles cannot be played and cannot be left.
2. **Who retries details?** A sync fetches details for the titles _that run added_. A run cancelled in stage 2, offline, or with no key leaves those titles bare, and the next sync will not return to them (they are no longer new). The prototype sends the person to Fetch details in Manage library. Alternative: a sync also fetches for any title with no details. The brief says new titles only, so this is kept.
3. **What Skip means.** Skipping a Problem hides it and lowers the attention count, but the next sync finds it again if it is still true (a loose video, a missing file). Is that right, or should Skip be remembered per Problem?
4. **A loose video, with no help.** The row names the video and says what to do, with no button. A **Show folder** button would open it in the file manager and move nothing. The brief forbids offering to move; it does not forbid showing. Left out until asked.
5. **Where do people learn the folder layout?** The examples and rules (_a folder with one video is a film, Season folders make a series, art in Images\\_) lived on the retired Library folders page and the Import setup. They are gone. A one-line _How to arrange your folders_ link under Linked folders would keep them.
6. **Adding a folder while a sync runs** is refused with a sentence. It could instead queue the folder for the next run.
7. **A spreadsheet import fetches no details.** Its checkbox is gone, and the sheet carries the details. Should it also fetch for titles it added when a key is set?
8. **One review for both runs.** The attention count on Settings opens the review of the _last_ run, whichever it was. Should an import's Problems and a sync's be kept apart?
9. **Replacement video leaves the form.** _Link a folder in Settings_ leaves Edit details. In the app the unsaved edits would be lost unless the form is kept; the prototype keeps its fields but returns to the library from Settings.
10. **Only unreachable folders.** The Sync button stays enabled and the run skips them all, ending _Everything is up to date_ with the unreachable note. Should it disable instead, with a line saying why?
11. **Export in code.** The dialog is renamed Back up library; the route, the code names and the CSV format wording are not.

## Page layout (applies to every screen)

One column, defined once. `prim.PageColumn` reads `--page-w` (960px), `--page-pad` and `--page-pad-hero`. Title row gap `--page-head-gap` 8px, intro line `--page-lede-gap` 28px, sections `--section-gap` 32px, dialogs `--modal-w` 640px, cards `--card-pad` 20px, `--card-pad-lg` 26px and `--card-pad-result` 30px 28px. Every scroll container keeps a stable scrollbar gutter. `node lint-layout.js` (in the prototype folder) fails when a screen sets its own page width, centering or hero padding. Details: COMPONENT-SPEC, "Page layout tokens and prim.PageColumn".
