# Plan: Library tree

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/793

The library drawn as it lies on disk, Library folder → Title folder → files,
one organism in three **Tree modes** (`manage`, `pick`, `peek`) on four
screens: Manage library, Library folders, Sync and Export. The spec is design
log 85 and the PRD; phase 1 carries the handoff into `docs/handoff/` as the
log amends it.

## Running the phases

**Phases 1 to 9 are AFK and run under `issue-loop`, in order. Phase 10 is
the walk at scale, the spec and the documents.** Log 85 settled every
decision, so none is left open.

- The phases split the PRD's five: its phase 1 becomes 1 to 3 (the read,
  finding, keyboard and memory), its phase 3 becomes 5 and 6 (one title,
  then many) and its phase 4 becomes 7 to 9 (peek, Sync, Export).
- Two moves from the PRD's order: the `Checkbox` atom lands in phase 6,
  where it is first drawn; one title's _Clear details_ goes through
  `POST /api/library-tree/clear-details` from phase 5, so the per-id
  clear-details routes retire there.
- **Phases 1 to 9 each start from their own RED test** (`tdd`). Phase 1's
  prototype carry is proved by reading it against log 85's amendments.
  Phase 10's spec covers shipped behaviour and lands green as a `test:`
  commit.
- **Every existing test stays green after every phase**, save the ones the
  phase retires or rewrites on purpose (`libraryTitleList`'s,
  `useLibraryTitles`', `ManageLibrary`'s and `TitleRow`'s suites in phase 1;
  `routes.libraryTitles` in phase 1; `routes.clearDetails` and any suite
  that calls the per-id clear-details routes in phase 5), each replaced in
  the same phase.
- The glossary's **Library tree** section was written in the grill-me. The
  checklist's step 67 row stays 🚧 until the refactor. CLAUDE.md and the
  README's _Project Structure_ are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - `GET /api/library-tree` → `LibraryTree` (new, phase 1)
  - `GET /api/library-tree/movies/:id` and `/series/:id` → `TitleFiles` or
    `404` (new, phase 4)
  - `POST /api/library-tree/clear-details`, body `TitlePick` →
    `LibraryTree` (new, phase 5)
  - `POST /api/library-tree/delete`, body `TitlePick` → `LibraryTree`
    (new, phase 6)
  - `POST /api/enrichment` gains the `picked` scope (phase 8);
    `POST /api/export` gains `pick?` (phase 9)
  - Retired: `GET /api/library-titles` (phase 1),
    `POST /api/movies/:id/clear-details` and
    `POST /api/series/:id/clear-details` (phase 5).
    `DELETE /api/movies|series/:id` stay for the detail pages.
  - No bulk write is refused with a `409` while an Import or Sync runs.
- **Schema**: no migration. No new dependency.
- **Key models** (shared types, both build targets):
  - `LibraryTitle` grows `libraryFolderId: string | null` (`null` under
    _Added in FamilyFlix_), `folderName`, `genres` (held order), `rating`,
    `tmdbScore`. `LibraryTitles` retires.
  - `LibraryTreeFolder`: `{ id: string | null; path; reachable; scanned }`;
    `id: null` is _Added in FamilyFlix_, the Managed media directory.
  - `LibraryTree`: `{ folders, titles }`, folders in the order added then
    _Added in FamilyFlix_ only when it holds a title; titles A to Z.
  - `TitlePick`: `{ movieIds; seriesIds }`, split by table, never one list.
  - `TreeFile`: `{ name; kind: 'video' | 'image' }`.
  - `TitleFiles`: `{ kind: 'movie'; files }` or
    `{ kind: 'series'; files; seasons: { number; folder; files }[] }`.
  - `TreeMode`: `'manage' | 'pick' | 'peek'`.
  - `ENRICH_SCOPES` gains `'picked'`; `StartEnrichment` gains `movieIds?`
    and `seriesIds?` (for `picked` alone); `EnrichQuery` gains `picked?`
    and `from?: 'manage'`; `StartExport` gains `pick?: TitlePick`.
- **Placement**: a title sits under
  `libraryFolderId ?? its first linked video's folder`; a title whose
  folder is no longer listed falls to _Added in FamilyFlix_.
- **Files come from the database**, never a disk listing; a Title folder's
  files are read once, when it is first opened. Only videos and the poster
  are rows.
- **One read of the whole library**, filtered, counted and paged in the
  browser by pure units (first 25 Title folders, then _Show 50 more_). No
  virtual list, no paged server read, no pick endpoint.
- **The organism**: `features/library-tree/` owns `LibraryTree` (`mode`,
  `height`: 0 the page scrolls, > 0 the tree scrolls; `pick` and `onPick`
  in `pick` mode; `onEdit`, `onSync`, `onSyncMany`, `onOpenFolders`,
  `onOpenTitle`). Not the `Accordion`.
- **Tree memory**: a module-level map keyed by `location.key` (the
  `useRestoredScroll` pattern) holds search, kind, genre, chips, open
  folders and series, page sizes, Select and its picks. Never the URL or
  `sessionStorage`; a fresh visit starts clean and collapsed.
- **The Pick to Sync** travels as React Router location state on
  `enrichPath({ picked: true, from: 'manage' })`: the app's first use of
  location state.
- **Bulk writes are many single writes**: each title as the single route
  does it, row first, then bytes, best-effort; a linked original is never
  touched; an unreachable title is still cleared and deleted.

---

## Phase 1: The tree on Manage library, read-only

**User stories**: 1 to 10, 19 to 23, 38, 85

### What to build

First the handoff: `feat.LibraryTree`, `prim.Checkbox`, `prim.Icon` and the
changed `page.ManageLibraryPage`, `page.LibraryFoldersPage`,
`feat.EnrichmentFlow`, `feat.ExportModal` carried into `docs/handoff/`
amended per log 85's table (the code's icon paths, `★ 7.4`, the plural
dialogs, 880 wide, `mol.Fab` past 420px, the Tidy comment gone, the
one-title Sync's _Back to Manage library_ in the model), and
`COMPONENT-SPEC.md`'s entries. `mol.BackToTop` and the unchanged copies are
not carried.

Then the read, end to end: `media/libraryTitleList` becomes
`media/libraryTree`, answering the roots (listed folders in the order
added, reachability checked once per folder, `scanned`; then _Added in
FamilyFlix_ when it holds a title) and the grown title, behind
`GET /api/library-tree`. Manage library keeps its header and gains the new
lede over `<LibraryTree mode="manage">`: Library folder rows (path,
_N titles_, _Not scanned yet_, _Can't be reached right now_) opening onto
Title folder rows (title, year or Year range, `★ 7.4` by the Shown rating
and Score label, folder name, Linked / Copied badge, counts, Details state,
the danger line). Paging, the empty and never-scanned notes, _No Library
folders yet._, blank until the read lands, all collapsed on arrival. The
tabs, `?tab=` (read past), `TitleRow`, `useLibraryTitles` and
`GET /api/library-titles` retire.

### Acceptance criteria

- [ ] The handoff files in `docs/handoff/` carry every amendment in log
      85's table; `COMPONENT-SPEC.md` names the new units.
- [ ] `media/libraryTree`: roots in the order added, `scanned`,
      reachability, `folderName`, placement by first linked video when no
      folder id, a removed folder's titles under _Added in FamilyFlix_,
      _Added in FamilyFlix_ absent when empty, the grown title.
- [ ] `GET /api/library-tree` answers through the real router;
      `GET /api/library-titles` is gone.
- [ ] `libraryTreeView` rows: roots, levels, open state, the first 25 then
      _Show 50 more_ with _N left_, the three note rows.
- [ ] Manage library draws the tree in the 880px Page measure, blank until
      the read lands, all collapsed; a `?tab=` URL still opens it.
- [ ] An unrated title prints no star; a rated one `★ 7.4`, honouring
      _Fill in ratings from TMDB_.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 2: Finding a title

**User stories**: 24 to 37

### What to build

The toolbar's two rows over the tree: _Search titles_ (title alone, case
folded, the hit marked, settled by `useSettledText`, which moves unchanged
from `features/search/` to `src/hooks/`), the _All N_ / _Movies N_ /
_Series N_ pill, the Genre filter (_All Genres_ then every held genre A to
Z, matching a genre at any place, the _First genre only_ switch aside), the
_No details N_ and _Can't be reached N_ chips (counted over the whole
library, either matching). Under a filter every folder without a match
hides and every folder with one opens, unless closed under that filter;
counts read _12 of 530 titles_ and the summary _37 of 1,439 titles_, else
_1,439 titles in 7 folders_. _Clear filters_, the no-match note,
_Expand folders_ and _Collapse all_.

### Acceptance criteria

- [ ] `libraryTreeView`: the filter (search, kind, genre at any place, no
      genres never matching, the chips as an either), auto-open and a folder
      closed under a filter staying closed, counts and both summaries.
- [ ] `useSettledText` lives in `src/hooks/`; Search's behaviour and suites
      are unchanged.
- [ ] The tree redraws only once the search settles; the hit is marked.
- [ ] _Clear filters_ shows whenever a filter is on and restores the whole
      tree; _No titles match. Clear the filters to see every folder._
      when nothing matches.
- [ ] _Expand folders_ and _Collapse all_ open and close every root.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Keyboard, accessibility and Tree memory

**User stories**: 39 to 43, 81 to 83

### What to build

The tree as one Tab stop with a roving focus: ↓ / ↑ among visible rows,
→ opens or goes to the first child, ← closes or goes to the parent,
Home / End, Enter and Space do the row's press, Tab reaches the row's own
controls then leaves. `role="tree"`, `treeitem`, `aria-level`,
`aria-expanded` on rows that open (`aria-checked` arrives with the
`Checkbox` in phase 6). Tree memory: the search, kind, genre, chips, open
folders and series, page sizes kept per history entry, so Back finds the
tree as it was left and a new visit from Settings starts clean; the page's
scroll restored on Back as every Maintainer page's is.

### Acceptance criteria

- [ ] `libraryTreeView`'s arrow-key moves: each key from each row kind,
      including the edges.
- [ ] The tree is one Tab stop; the keys move focus and Enter / Space open
      and close rows, through @testing-library.
- [ ] The ARIA roles, levels and expanded states are on the rows.
- [ ] The memory survives a remount on the same `location.key` and not on a
      new one; it is never in the URL or `sessionStorage`.
- [ ] Back from a title's page restores the tree and the scroll.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Title files

**User stories**: 11 to 18

### What to build

New domain unit `media/titleFiles` behind
`GET /api/library-tree/movies/:id` and `/series/:id`: a movie's held videos
and poster by file name; a series' poster and its Season folders, each
named by the folder its linked episodes lie in, else `Season NN`, with its
episode videos. A linked video named as it lies, a copied one as in its
Media folder. Reads no directory; an unreachable title still answers. In
the tree a Title folder opens onto its file rows, read once on first open;
a series' Season folder opens onto its episodes, with its count; icons
follow what a row is on disk (folder, video, picture).

### Acceptance criteria

- [ ] `media/titleFiles`: a movie's videos and poster, a series' Season
      folders by their linked folder else `Season NN`, no subtitles,
      backdrops or `.nfo`, no disk read, an unreachable title answered.
- [ ] Both routes answer `TitleFiles`, and `404` for an unknown id.
- [ ] Opening Manage library is still one read; a Title folder's files are
      read once on its first open and not again.
- [ ] Season folders open onto their episodes; the files keep their place
      in Tree memory as open series.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: One title's ⋯ menu

**User stories**: 44 to 49, 84

### What to build

One ⋯ per Title folder: _Edit details_, _Sync with TMDB_, _Clear details_
(disabled for _No details_), _Delete…_, with hints; no menu on a Library
folder row, and the toolbar's _Library folders_ link. `ClearDialog`,
`DeleteTitleDialog`, `DeleteTitleBody`, `GoesAndStays` and
`libraryTitleView` move from `features/manage-library/` to
`features/library-tree/`; the movie and series pages import from the new
home. One title's Clear goes through the new bulk Clear details domain unit
behind `POST /api/library-tree/clear-details` with a one-title Pick, which
answers the tree as it now stands; the per-id clear-details routes retire.
_Edit details_ opens the Movie form's edit and Save returns to the tree as
left; _Sync with TMDB_ opens Sync Started on arrival with Finish reading
_Back to Manage library_, going one step back. `MaintainerLayout` gains a
`backToTop` flag mounting the existing `BackToTop` Fab past the Scroll
threshold; Manage library passes it.

### Acceptance criteria

- [ ] The menu's four items in order, with hints; _Clear details_ disabled
      for a title with no details; no menu on a folder row.
- [ ] One title's Delete and Clear dialogs read exactly as today's.
- [ ] The bulk Clear details unit: row first then bytes, best-effort, an
      unreachable title cleared, the tree answered; the route through the
      real router; the per-id clear-details routes gone.
- [ ] The dialogs live in `features/library-tree/`; the detail pages'
      Delete is unchanged.
- [ ] `enrichmentView` reads _Back to Manage library_ for `from: 'manage'`;
      `enrichPath` carries `from`; Finish goes one step back.
- [ ] Save from _Edit details_ returns to the tree as left.
- [ ] `MaintainerLayout`'s `backToTop` draws the Fab past the threshold,
      on Manage library only.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 6: Select and the Bulk bar

**User stories**: 50 to 63

### What to build

The `Checkbox` atom: a tri-state `<button role="checkbox">`,
`checked: boolean | 'mixed'`, `label`, `onChange`, `disabled`. **Select**
puts one on every folder and Title folder row (never a Season folder) and
becomes **Done**, which drops the picks. A folder's tick ticks its matching
titles only, tri-state over them. The sticky Bulk bar under the tree once
one title is picked: _37 titles picked_ · _31 movies · 6 series_ ·
_Clear selection_ · _Sync with TMDB_ (wired in phase 8) · _Clear details_
(disabled when every pick has none) · _Delete…_. The bulk Delete domain unit
behind `POST /api/library-tree/delete`. The dialogs made plural: _Delete 37
titles?_ with its goes and stays, confirmed by _Delete 37 titles_; _Clear
details of 37 titles?_; _Deleting 37 titles_ and the Clear's loader under
the Busy phase; _37 titles were deleted._ and _Details cleared for 37
titles._, the tree redrawn from the answer. Select and the picks join Tree
memory.

### Acceptance criteria

- [ ] `Checkbox`: the three states, the label, disabled, `aria-checked`
      including `mixed`.
- [ ] `libraryTreeView`: the tri-state folder tick over matching titles,
      the Bulk bar's words.
- [ ] `deleteView` / `clearView` for one and several, the copied and linked
      counts in the goes and stays.
- [ ] The bulk Delete unit: row first then bytes, best-effort, linked
      originals in a Library folder untouched, an unreachable title deleted,
      the tree answered; the route through the real router.
- [ ] Select / Done, the bar's appearance, _Clear selection_ and both bulk
      dialogs with their Busy phase and notices, through @testing-library.
- [ ] Select and its picks survive Back.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 7: The peek on Library folders

**User stories**: 66 to 69

### What to build

_Titles in these folders_ under the Folders card on Library folders:
`<LibraryTree mode="peek" height={460}>`, read-only. A Title folder has no
chevron, menu or checkbox; its press opens its movie or series page, and
Back returns to the tree as left. The page's stale Loose videos / Tidy
comment goes.

### Acceptance criteria

- [ ] `LibraryTree` in `peek`: no menus, chevrons on Title folders or
      checkboxes; a press reaches `onOpenTitle`.
- [ ] `LibraryFolders` draws the peek at 460px, scrolling within it.
- [ ] A press opens the title's page; Back finds the peek as left.
- [ ] No comment in the Library folders page names Loose videos or Tidy.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 8: Sync a Pick

**User stories**: 64, 65, 70 to 74

### What to build

The `picked` Enrichment scope: `StartEnrichment` names `movieIds` and
`seriesIds`, and the Sync searches exactly those titles, refused for
unreachable titles as any Sync is. On Sync, a fourth scope card, _Pick
titles_ (_Choose them folder by folder_, else _N titles picked from your
Library folders_), opens `<LibraryTree mode="pick" height={440}>` under the
cards; Start reads _Sync N titles_, disabled with none. The Bulk bar's
_Sync with TMDB_ pushes `enrichPath({ picked: true, from: 'manage' })` with
the Pick as location state, seeding Sync's tree; Back returns to Manage
library as left, picks and all.

### Acceptance criteria

- [ ] The `picked` scope searches exactly the named movies and series, and
      touches nothing else; its reachability refusal is as today's.
- [ ] `enrichPath` with `picked` and `from`; `enrichmentView`'s
      _Sync N titles_ and the card's two words.
- [ ] `LibraryTree` in `pick`: ticks reach `onPick`; the host holds the
      Pick.
- [ ] `EnrichmentSetup`: the card, the tree at 440px, Start disabled with
      none picked.
- [ ] From the Bulk bar, Sync opens on _Pick titles_ with the picks ticked;
      Back finds Manage library with its picks.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 9: Export a Pick

**User stories**: 75 to 80

### What to build

`StartExport.pick` narrows what the Export writes: only the picked titles
and their Library sheet rows, into its own new folder; absent, the whole
library as today. In `ExportModal`, _What to export_ between _Folder name_
and _Include_: _The whole library_ / _Choose titles…_ as two `ChoiceCard`s,
the latter opening `<LibraryTree mode="pick" height={300}>` in a 600px
dialog that scrolls, the toolbar wrapping with the search on its own line.
The label row reads _N titles_ and the button _Export N titles_.

### Acceptance criteria

- [ ] An Export with a pick writes only those titles and their sheet rows;
      without one, the whole library; either only adds its own new folder.
- [ ] A sheet of a pick imports back, Already in library settling what is
      held.
- [ ] `ExportModal`: the two cards, the tree at 300px, the dialog 600px and
      scrolling, the wrapped toolbar, _N titles_ and _Export N titles_.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 10: Walk it at scale

**User stories**: 86

### What to build

A seeded household of 10,000 titles over 20 Library folders: measure the
read's time and size over the loopback, the first draw, a filter and a tick
of a 500-title folder, and fix any visible stall. The `libraryTree`
end-to-end spec in its own Spec sandbox, walking the handoff's navigation
table: every Back from _Edit details_, a one-title Sync, the bulk Sync,
Library folders and a title's page finds the tree as left. The checklist's
step 67 entry is rewritten to describe what shipped and stays 🚧.

### Acceptance criteria

- [ ] At 10,000 titles over 20 folders, opening Manage library, a filter
      and a 500-title tick show no visible stall; the read's time and size
      are recorded in the journal.
- [ ] `libraryTree` passes under `npm run e2e`, finding things by role,
      label and text; the earlier specs still pass.
- [ ] Every Back in the handoff's navigation table is walked and holds.
- [ ] Every changed unit's docblock describes its behaviour; the
      checklist's step 67 entry describes the initiative and stays 🚧.
- [ ] The full suite and the typecheck (`--force`) are green.
