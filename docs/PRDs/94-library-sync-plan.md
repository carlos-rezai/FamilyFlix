# Plan: Library sync

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/910

One way to fill the library. Videos stay in **Linked folders**; one press of
**Sync library** finds what is new, changed or missing, fetches details for the
new titles and lists whatever needs the maintainer in one review. The run belongs
to the app, not to a screen. The add form, the Library folders page, both scans
and copying a video go. Every screen sits in one column. The spec is design log
94 and the PRD; phase 1 amends the prototype first.

## Running the phases

**All nineteen phases are AFK and run under `issue-loop`, in order.** Log 94 and
the PRD settled every decision, so none is left open. The walk's checks by eye are
the agent's too, their findings written in the journal.

- The phases are the PRD's ten, five of them split. Its phase 2 is the column (2)
  and the lint rule (3). Its phase 4 is details (5), the review's two halves (6
  and 7), the stored review (8) and Cancel (9). Its phase 5 is Settings (10) and
  the empty home (11). Its phase 6 is the new import (12) and the old one's
  removal (13). Its phase 7 is the form's jobs (14), its paths (15) and its
  memory (16).
- **What needs what:** all of them need 1. 3 needs 2. 5 to 9 build on 4 in order;
  9 needs 8, since a cancelled run falls back on the stored review. 10 needs 6 to
  9, because it retires the old way in. 11, 12 and 15 need 10 for the focused path
  field. 13 needs 12, 14 needs 10, 15 needs 13 and 14, and 16 needs 15. 17 needs
  10, 13 and 14, the callers of the scopes it removes. 18 comes after 13, so that
  it renames only what stays. 19 comes last.
- **Phases 2 to 18 each start from their own RED test** (`tdd`). Where a phase only
  removes or renames, that test states what is no longer answered, or answers
  under its new name. Phase 1 is proved by reading it against log 94. Phase 19
  adds a spec and no behaviour; a fault it finds is fixed with a test of its own.
- **No release between phases 4 and 19.** Until then old and new ways of adding
  titles sit side by side, or are half removed.
- **While both exist (4 to 12)**, the sync and the old scans and import share one
  importer: each refuses to start while another runs. The old screens stay usable
  until the phase that removes them.
- **From phase 15 this repo's own dev library reads as missing** for its 28 copied
  films and 93 copied episodes. That is expected and is no fault to fix. The
  maintainer resets or seeds it again by hand; no phase touches it.
- **`npm run e2e` runs whole after phases 2, 10, 12, 13, 15 and 17**, and in the
  walk.
- **A suite is deleted only with the behaviour it proves.** What still holds is
  moved to the unit that now does it, not dropped.
- **Every phase with a screen carries stories 82 to 84**: each new control is
  reached by keyboard with the focus ring, a refusal is an `alert`, progress is
  announced politely, and reduced motion stops the spinner, its words staying.
- The glossary was written in the grill-me. The checklist's step 76 stays 🚧 until
  the refactor.

## Architectural decisions

Durable decisions that apply across all phases:

- **Server routes**:

  | Route                                            | What                                               |
  | ------------------------------------------------ | -------------------------------------------------- |
  | `POST /api/sync`                                 | starts one, from the folders or from a spreadsheet |
  | `GET /api/sync/current`                          | the **Current sync**, or `null`                    |
  | `GET /api/sync/last`                             | the **Last sync**, or `null`                       |
  | `POST /api/sync/current/cancel`                  | stops it at either stage                           |
  | under `/api/sync/problems/`                      | every press on a **Problem**                       |
  | `POST /api/backup`                               | was `/api/export`                                  |
  | gone: every `/api/import` route, the folder scan | replaced by the above                              |
  | gone: `POST /movies`, `POST /series`             | with the show-folder and film-folder reads         |

- **Client routes**: `/sync` is the run, its result and its review. `/import` is
  setup only. `/edit` replaces `/add`. `/settings?add=folder` opens Settings with
  the path field focused. `/settings/folders` goes.
- **Schema**: migration 23 adds `last_sync`, one row: the finished run, what its
  Problems need to be settled, and when it ended. Its date is seeded from the
  newest folder stamp. No migration deletes a row, and a title's Library folder
  stays nullable.
- **Domains**: `sync/` is the sixth, over the importer and an enrichment of its
  own, injected into the router like the others. The importer reads nothing
  online; TMDB stays the only network client. The `import-export/` folders become
  `import-backup/`, on both sides, in phase 18.
- **Key models**:
  - `CurrentSync`: one snapshot for a sync and a spreadsheet import. `source` is
    `folders` or `sheet`; `phase` is `first`, `second`, `cancelled` or `finished`;
    `total` is `null` until counted; `detailsSkipped` is `no-key`, `refused-key`,
    `offline` or `null`.
  - `SyncProblem`: an import Problem, plus the kinds `loose`, `several` and
    `none`. Its id is made from its kind and what it is about.
  - `createSync` on the server; `SyncProvider` and `useSync` above the routes, in
    the snackbar stack; `useFormMemory`, one draft per history entry; `PageColumn`,
    the one column.
- **Every press on a Problem asks the disk again**, against the folders listed now.
- **Measures**: page 960px, dialogs 640px, hero top 130px, lede gap 28px, section
  gap 32px, card padding 20px, 26px large, `30px 28px` for a result. They live in
  the layout tokens and nowhere else.
- **No new Setting and no new dependency.**

The full suite and the typecheck (`--force`) are green at the end of every phase,
and from phase 3 so is `npm run lint`.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for all of them

### What to build

The handoff's prototype files become the live ones under `docs/handoff/`, with the
corrections of log 94 Q12 and the PRD's _Settled here_, and `COMPONENT-SPEC.md`
follows.

### Acceptance criteria

- [ ] Every prototype file and `tokens.css` the handoff changed is in
      `docs/handoff/`, and nothing the live prototype gained since is lost: each
      difference is read before it is overwritten.
- [ ] Back is pinned in the corner on every screen; no lede is indented, and a
      column opens on Back's line.
- [ ] No stat line is drawn, and the bar is empty, until the videos are counted.
- [ ] _Search by title_ opens the search box in the row, and what it finds redraws
      the row as `several`.
- [ ] A refused key has its own note, _TMDB refused the key._, with _Add a key_.
- [ ] The series edit's episode files show the same refusal notice as the video.
- [ ] With only unreachable folders the button is disabled over its sentence.
- [ ] _How to arrange your folders_ and its dialog are drawn, with the two words
      corrected and the one rule added.
- [ ] A cancelled spreadsheet import has its own words and _Start import_.
- [ ] `COMPONENT-SPEC.md` describes the new, amended and retired parts and the page
      column.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: One page column

**User stories**: 79, 80

### What to build

The layout tokens and `PageColumn`, used by every screen but the player, and a
stable gutter on every vertical scroller. Demo: go from the home to a film, a
series, Settings and Manage library; nothing moves sideways.

### Acceptance criteria

- [ ] Every column screen, the movie, series, season and playlist pages included,
      is 960px wide and starts in the same place.
- [ ] The measures are tokens, pinned by the theme's suite.
- [ ] Dialogs that were 600 or 680 are 640.
- [ ] Every vertical scroller, menus and lists included, keeps a stable gutter; a
      page's keeps it on both edges, so its column stays centred.
- [ ] Nothing shifts when a page grows long enough to scroll.
- [ ] The Back button stays pinned where it is today.

---

## Phase 3: The lint rule

**User stories**: 81

### What to build

`npm run lint`, our own rule `familyflix/page-layout` that reads the CSS in
styled-components' templates, and the two places that run it. Demo: a commit that
sets its own page width is refused.

### Acceptance criteria

- [ ] ESLint's five errors are fixed. Warnings don't fail it. The packaged output
      is ignored.
- [ ] The rule fails on each of these, and passes a template without them: a
      `max-width` of 700px or more, or a page token read elsewhere; `margin: 0 auto`;
      a literal `130px` padding; a literal dialog width of 560 to 900px; a vertical
      scroller with no stable gutter.
- [ ] Each of the five has a passing and a failing template in the rule's suite.
- [ ] The commit hook lints what is committed, without `npx`; the release workflow
      lints everything.
- [ ] `npm run lint` passes over the whole tree.

---

## Phase 4: The thinnest sync

**User stories**: 15, 19, 23, 25 to 28, 31 to 33, 44

### What to build

`createSync` over the linked folders alone, `SyncProvider`, `/sync` running and
done, and one _Sync library_ button in Settings. Demo: press it, leave, play a
film, get the notice, press _View_.

### Acceptance criteria

- [ ] One press, with no options, finds new, changed and missing titles in every
      linked folder, linking each video where it lies.
- [ ] An unreachable folder is skipped and named in the result; the others sync.
- [ ] The run shows a real count of videos settled, a bar, the folder being read
      and the time elapsed. Until the videos are counted there is no count.
- [ ] Leaving the screen, and reloading the window, leave the run going; coming
      back finds it. The client polls only while a run is live.
- [ ] A run that ends away from `/sync` raises one notice with _View_; one watched
      to its end raises none.
- [ ] The done face reads _4 titles added_, _1 title added_ or _Everything is up to
      date_, with how many folders were checked.
- [ ] `/sync` with no run and no Last sync goes to Settings.
- [ ] A sync, an old scan and an old import each refuse to start while another of
      them runs, and a Factory reset is refused during a sync. The **Ordered
      shutdown** stops a sync.
- [ ] No _Cancel_ is drawn yet, and Problems are not listed until phase 6.
- [ ] The journal records how long the walk takes before a total is known, over
      10,000 titles, and how that was measured. The measuring leaves nothing in the
      repo's library and no code behind.

---

## Phase 5: Details

**User stories**: 20 to 22, 24, 38 to 43

### What to build

The second stage: the sync's own enrichment, over the titles that run added, and
the quiet notes when it is skipped. Demo: add a film to a folder and sync; it has
its poster. Clear the key and sync another; the film is there and one line says
why it is bare.

### Acceptance criteria

- [ ] Only titles this run added, and of those only ones with a **Sync gap**, are
      asked for. It fills gaps, overwrites nothing and raises no **Field
      conflict**.
- [ ] A title its folder's sheet filled whole, TMDB's id included, is never asked
      for.
- [ ] The step line shows both stages and which is active; the bar and count
      restart for the second, _Details for 2 of 4 new titles_, with the title being
      fetched.
- [ ] With no key, a refused key or no connection the folders sync anyway. The note
      says which, in the future tense while running, and _Add a key_ is offered for
      the first two. The second step reads as skipped.
- [ ] A connection lost midway keeps what was fetched and ends with the offline
      note.
- [ ] A run that added no title, or none with details due, says nothing of them.
- [ ] A Fetch details started elsewhere runs beside the sync and neither changes
      the other's run or its results.
- [ ] The importer still makes no network request.

---

## Phase 6: The review, in your folders

**User stories**: 45 to 51, 55, 56, 59

### What to build

The review face at `/sync`, with its first section: what must be put right in the
folders. Demo: drop `Heat.mkv` at the top of a folder, delete another film's
video, sync, and settle both.

### Acceptance criteria

- [ ] A run that raised Problems ends on the review: the two tiles, the quiet
      notes, then _Needs attention_ with _In your folders_ and its hint.
- [ ] The kind filter shows with two kinds or more; its bulk actions, and _Skip
      all_ for a section, act without a confirm.
- [ ] Problems that share a title are grouped, hard kinds first.
- [ ] Each video at the top of a Library folder files a `loose` Problem that names
      the folder to make for it, and offers only _Skip_. One a title already plays,
      or one left out, files nothing.
- [ ] A Title folder that can't be read files a `failed` Problem.
- [ ] _Take out of library_ asks the disk again: a film whose video is back only
      drops its row and keeps its history.
- [ ] _Resolve_ opens the form filled with what was found. A save or a skip returns
      to the review with that row gone. It refuses a video a held title already
      plays.
- [ ] A found path is checked against the folders listed now.
- [ ] A skipped folder Problem returns with the next sync if it is still true.
- [ ] A title added from the review gets no details of its own.
- [ ] With everything settled it reads _All done_.
- [ ] No press moves a file of the maintainer's.

---

## Phase 7: The review, matches on TMDB

**User stories**: 52 to 54

### What to build

The review's second section, _Matches on TMDB_. Demo: sync a film with a common
name and pick the right one; sync an oddly named one and search for it.

### Acceptance criteria

- [ ] Several matches file a `several` Problem with a card each, `Movie · 1963 ·
Drama`. A press fetches and saves that title's details and raises _Match
      saved._
- [ ] No match files a `none` Problem; _Search by title_ opens the search box with
      the title filled in, and what it finds redraws the row as `several`.
- [ ] A search that finds nothing, or fails, says so in the row and keeps it.
- [ ] A skipped title stays in the library without details, under _No details_.
- [ ] Each section has its own count, hint and _Skip all_.
- [ ] A match for a title since deleted only drops its row.
- [ ] A match is settled from what the Problem holds, not from an enrichment run
      still in memory.

---

## Phase 8: The last sync is kept

**User stories**: 16, 57, 58

### What to build

Migration 23, the **Last sync**, and the status line and count that read it. Demo:
sync, close FamilyFlix with two rows left, open it, and settle them.

### Acceptance criteria

- [ ] `last_sync` holds one row, written as a run finishes and as each Problem
      settles, read at start, and replaced by the next finished run.
- [ ] After a restart `/sync` draws that review and every press on it still works,
      TMDB's matches included.
- [ ] A library in use before the migration reads a last-synced date, not _Not
      synced yet_.
- [ ] A row this version can't read is dropped, and the app opens.
- [ ] A Factory reset erases it.
- [ ] Settings says when the last sync was, in words, and how many need attention.
      The count opens the review and falls with each one settled or skipped.
- [ ] Until the first read answers no status line is drawn.
- [ ] A Problem still true after the next run keeps its id.
- [ ] While a run is live, a press on the Last sync's Problems is refused with _A
      sync is running. Try again when it finishes._ A Problem the new run no longer
      raises answers as gone, and a Resolve open on it returns to the review.
- [ ] Only a folder with an unsettled `differs` has its **Library sheet** held,
      until its last one settles, the next run starts or the app quits. Every other
      sheet is written as the run ends.

---

## Phase 9: Cancel

**User stories**: 34 to 37

### What to build

_Cancel_ at either stage, and the cancelled face. Demo: cancel a sync halfway
through its folders; what it added is there, and yesterday's review still is too.

### Acceptance criteria

- [ ] _Cancel_ stops either stage promptly, and every title already added stays,
      whole.
- [ ] Imports go folder by folder. A folder is stamped, and its sheet's hash
      recorded, as its last title settles, so no cancelled run leaves one without
      the other.
- [ ] The next sync picks up what a cancelled one left.
- [ ] The face says what was kept and what to press, in each stage's own words,
      with _Sync library_ and _Back to Settings_. It lasts until the next start.
- [ ] A cancelled run is never stored: the Last sync, its review and its count are
      as they were, after a restart too.
- [ ] After the app is closed mid-run there is no cancelled face; the titles added
      are kept and the last finished review stands.

---

## Phase 10: Settings → Library whole

**User stories**: 1 to 14, 17, 18, 29, 30

### What to build

The section as drawn: Linked folders, the Sync card and three rows. The Library
folders page, both scans and the add row go. Demo: add a folder and watch its row
read _Checking…_, then its number of titles.

### Acceptance criteria

- [ ] Each folder's row reads as the handoff's table: its titles, _Not synced yet_,
      _Can't be reached right now_ or _Checking…_, with any videos left out and
      _Bring back_.
- [ ] The list is read again when the window regains focus.
- [ ] A path typed or browsed adds a folder and starts a sync at once. Every
      refusal in the handoff's table is one sentence under the field, and _No folder
      at that path._ stays.
- [ ] A folder added again under another drive letter is re-pointed in place, and a
      sync starts.
- [ ] A folder no title plays from is removed; one with titles is refused with
      their number. With its drive gone, _Can't be reached_ in Manage library, a
      bulk delete and then Remove clear it.
- [ ] Adding, removing and _Bring back_ are refused while a run is live, by the
      server too.
- [ ] The Sync card shows the bar, the line, _Cancel_ and _View progress_ while a
      run is live, and says beforehand when details will be skipped.
- [ ] With no folder, or none reachable, the button is disabled over its sentence.
- [ ] _How to arrange your folders_ opens its dialog.
- [ ] `/settings?add=folder` opens Settings with the path field focused.
- [ ] Manage library's _Library folders_ opens Settings, and its tree's empty line
      names _Sync library_.
- [ ] The Library folders page, _Scan new folders_ and _Scan all folders_ are gone,
      with their route and server scan. No row leads to the add form.
- [ ] The three end-to-end helpers that fill a library are one, through the new
      screens, and all ten specs pass on it.

---

## Phase 11: The empty home

**User stories**: 76 to 78

### What to build

One message and one button in place of empty shelves. Demo: a fresh install, _Add
a folder_, a path, Enter.

### Acceptance criteria

- [ ] With no title in the library every tab keeps the header and draws _Your
      shelves are empty_, its line and _Add a folder_.
- [ ] The button opens Settings with the path field focused.
- [ ] In a library that holds a title, an empty tab or filter keeps its own line.
- [ ] Nothing is drawn until the count answers, and a filled home never asks for
      it.
- [ ] The first title a sync adds brings the shelves back without a restart.

---

## Phase 12: Import from spreadsheet

**User stories**: 60 to 64

### What to build

`/import` as setup only, then the sync's own run, result and review on their
spreadsheet face. Demo: choose a sheet, _Start import_, cancel, start again,
settle.

### Acceptance criteria

- [ ] Setup is a path, _Choose file…_ and _Start import_; no folder list, no mode,
      no TMDB check.
- [ ] A missing, unreadable or wrong kind of file, or one with no title column, is
      refused in one sentence under the field before anything starts.
- [ ] With no linked folder it says _Link a folder first_, with _Add a folder_, and
      _Start import_ is inert.
- [ ] The stages read _Reading the spreadsheet_ and _Adding titles_, each with a
      real count.
- [ ] The review is one section, _In your spreadsheet and folders_, with the
      spreadsheet's kinds and the folders' own, and _Import all as guessed_ and
      _Keep all mine_ on their kinds.
- [ ] It fetches no details and says nothing of them.
- [ ] A cancelled import has its own words, and _Start import_ reads the same file.
- [ ] An import is refused while a sync runs, and a sync while an import runs, each
      in its sentence.
- [ ] A finished import is the Last sync, in the status line and the count.
- [ ] A backup made by an older version imports as before.

---

## Phase 13: The old import goes

**User stories**: none; it finishes 60 to 64

### What to build

What phase 12 left without a caller is removed, and the importer only links. Demo:
the same import, on far less code.

### Acceptance criteria

- [ ] The old progress and review screens, their polling hook and every
      `/api/import` route are gone.
- [ ] The **Import mode** is gone from the importer, the routes and the shared
      types. Every imported video is linked; art and subtitles are still copied.
- [ ] The importer's Activity log is gone; Fetch details keeps its own.
- [ ] _Just what was added_ is gone, with the hand-off that used it.
- [ ] The importer's suites run on Link alone. Each case that only proved copying
      is deleted, and every other one stays.
- [ ] No unit is left without a caller.

---

## Phase 14: The form keeps four jobs

**User stories**: none; it makes the way for 65 to 70

### What to build

The form at `/edit` does two edits and two Resolves, and nothing else. Demo: edit a
film, edit a show, resolve one of each.

### Acceptance criteria

- [ ] `/edit` serves the four jobs, and every link to the form points there.
      `/add` is gone.
- [ ] Both adds are gone, with their routes, the Kind tabs, the show-folder and
      film-folder reads, the add's TMDB check and where an add led.
- [ ] A record that is gone steps to its **Landing**, and so does `/edit` with no
      job named.
- [ ] Posters, backdrops and subtitles are still picked from anywhere, and travel
      as they do today.
- [ ] What the adds' suites proved of an edit or a Resolve is proved on those.

---

## Phase 15: A replacement video by its path

**User stories**: 65, 66, 68 to 70

### What to build

An edit takes a video only from inside a linked folder, by its path. The code that
reads a copied video goes. Demo: swap a film's video for a better one, sync, and
there is still one film.

### Acceptance criteria

- [ ] A video picked inside a linked folder is saved by its path, and the server
      checks for itself that it lies in one.
- [ ] One picked outside is not taken: the old video stays, and the notice stands
      under the field until the next pick or Remove.
- [ ] Episode files follow the same rule and show the same notice; those inside a
      linked folder are still taken.
- [ ] No route accepts a video's bytes.
- [ ] The video replaced becomes a **Left-out video**, so the next sync adds no
      second film. Taking a left-out video on an edit forgets that it was one.
- [ ] A video another title plays is refused in today's sentence.
- [ ] In a browser the slot shows what it holds and no picker.
- [ ] The code that reads a copied video is gone, _Added in FamilyFlix_ with it. No
      row is deleted: a copied title reads as a missing video.
- [ ] `db:seed-series` links its videos.

---

## Phase 16: Form memory

**User stories**: 67

### What to build

`useFormMemory`, and _Link a folder in Settings_ on the notice. Demo: type a new
synopsis, pick a poster, pick a video that is refused, link its folder, press Back,
and pick it again.

### Acceptance criteria

- [ ] The link opens Settings with the path field focused, and Back returns to the
      form with every value and every picked file as it was.
- [ ] Each history entry has its own draft; two edits never share one.
- [ ] A save, a cancel, _Skip this one_ and Back out of the form forget it.
- [ ] A Resolve comes back with its draft after the sync that the new folder
      started, if its Problem is still true; if not, the form returns to the
      review.
- [ ] A save while that sync still runs keeps the form open under its sentence.
- [ ] Saving a video that sync has already added is refused with the title that
      plays it.

---

## Phase 17: Fetch details

**User stories**: 71 to 73

### What to build

One name for asking TMDB, everywhere, over one title or a pick. Demo: _Fetch
details_ from a film's menu, then for three titles in Manage library while a sync
runs.

### Acceptance criteria

- [ ] No screen calls TMDB's work a sync. The menus, the bulk bar, the flow and the
      tree's status read as the handoff has them.
- [ ] The flow offers _Just this movie_ or _Pick titles_; the whole-library scopes
      are gone from the client and the server.
- [ ] Network holds the key and its test, and nothing else.
- [ ] The enrichment's summary keeps the key and the connection and loses its
      counts and dates. The Sync card reads it.
- [ ] A Fetch details during a sync, or while its review waits, changes neither.
- [ ] A Factory reset is refused in its own sentence for a sync, an import and a
      Fetch details.
- [ ] In the code, **Sync** names only the library's; TMDB's domain stays
      **Enrichment**.

---

## Phase 18: Back up library

**User stories**: 74, 75

### What to build

_Export_ becomes _Back up library_ on screen and in the code. Renames alone, so
that the diff reads as one. Demo: back up, then import the backup.

### Acceptance criteria

- [ ] The row, the dialog, its button and its result read as the handoff has them.
- [ ] The route, the types and the units say backup, and the domain folder is
      `import-backup/` on both sides.
- [ ] Nothing on disk changes: the folder's name, `_meta/` and every cell are as
      before.
- [ ] A backup made before this phase imports as before, and so does one made
      after.
- [ ] No behaviour changes; the moved suites differ only in names.

---

## Phase 19: The walk

**User stories**: 82 to 84, and it proves the rest in the built app

### What to build

The new end-to-end spec, every state held against the prototype by eye, and the
documents.

### Acceptance criteria

- [ ] A new spec covers the empty home, adding a folder, leaving, the notice, the
      review and a cancel.
- [ ] Every state in the handoff's scenario table is checked against the prototype
      and written down.
- [ ] The same states by keyboard alone, and with reduced motion: everything is
      reached, the focus ring shows, and nothing spins.
- [ ] Refusals and progress are announced as drawn.
- [ ] A film plays without a stutter while a sync of a large folder runs.
- [ ] The journal names what was not checked, a slow network drive and the parents'
      PC included.
- [ ] `npm run e2e` passes whole, in all eleven specs.
- [ ] CLAUDE.md has the six domains, the linked-only rule, the form's four jobs and
      the lint gate. The README's structure and the release checklist follow.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's step
      76 entry describes what was built and stays 🚧.
