# Library tree: handoff

> **Grilled in [design log 85](../../design-logs/85-library-tree.md)
> (2026-12-16).** Where this proposal and the log differ, the log wins. The
> main differences: the code's existing icons, `BackToTop` (over `mol.Fab`),
> 880px Page measure and Score label (`★ 7.4`) are used in place of the
> look-alikes drawn here; one read of the whole library, not paged server
> reads; the tree's state is kept per history entry, not in the URL; the
> several-title dialogs pluralize the real ones; `mol.BackToTop` is not
> carried. Phase 1 carries the prototype as the log amends it.

Step 67, initiative `library-tree`. A **Claude Design** handoff, written before
the `grill-me`. It is a proposal: every choice below the line _Open questions_
is the grill's to settle.

Today a household with 20 linked **Library folders** of 500+ movies and series
each reads its library as one long list: **Settings → Manage library** is _Movies N_ /
_Series N_ over a flat run of **Title rows**; **Sync**, **Export** and the **Import
review** each say "everything" or show a flat list. The **Library tree** shows
the library the way it lies on disk, **Library folder → Title folder → Season
folder**, one folder open at a time, with the overview's search and filters on
top and, where a screen needs to say _which_ titles, a checkbox on every row.

Prototype: it runs inside the whole app. In the design, open the **FamilyFlix**
page and go **Settings → Manage library** and **Settings → Library folders**, the
gear → **Export**, or **Settings → Sync**. `prototype/` holds the files this step
changed or added, to copy over `docs/handoff/` (it is not a runnable folder on its
own: the router needs the rest of the app). `feat.LibraryTree.dc.html` is the
organism (one file); `page.ManageLibraryPage` also opens by itself.
The tree's data is mock: a generated household of 1,439 titles over 8 folders,
deterministic, so a filter, a count, a Delete and a Clear are real over it. The
rest of the app's sample library (the 30-odd movies Browse shows) is a different
mock, so a title you open from the tree shows a sample title's page.

Every action the tree offers goes somewhere real in the prototype, and Back comes
back to the tree as it was left (see _Navigation_):

| In the tree                                   | Goes to                                                       | Back to                     |
| --------------------------------------------- | ------------------------------------------------------------- | --------------------------- |
| Manage library → **Edit details**             | The movie or series form, _Edit details_ / _Save changes_     | Manage library, same state  |
| Manage library → **Sync with TMDB** (one)     | Sync, _Just this movie/series_, started on arrival            | Manage library, same state  |
| Manage library → bulk **Sync with TMDB**      | Sync, **Pick titles** chosen, the picks seeded                | Manage library, same state  |
| Manage library → **Library folders**          | Settings → Library folders                                    | Manage library, same state  |
| Library folders → press a Title folder (peek) | The movie's page or the series' page                          | Library folders, same state |
| Sync → **Pick titles**                        | The tree, pick mode, under the cards; _Sync N titles_         | Settings (as Sync today)    |
| Export → **Choose titles…**                   | The tree, pick mode, in the dialog; _Export N titles_         | closes as Export does       |
| **Delete…** and **Clear details**             | The dialogs, then the rows go or lose their details, a notice | stays                       |

No screenshots: this session never rendered the prototype. Open it and look
before the grill; the tree's `preset` tweak (below) jumps to each state.

## What changed in the prototype

| File                              | Status      | What                                                                                                                                   |
| --------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `prim.Icon.dc.html`               | **new**     | Five icon atoms: `folder`, `video`, `image`, `chevron-right`, `arrow-up`. `currentColor`, 24px grid (COMPONENT-SPEC §3a)               |
| `prim.Checkbox.dc.html`           | **new**     | The tri-state checkbox: `checked` `'true' \| 'false' \| 'mixed'`, `label`, `onChange`, `disabled`                                      |
| `mol.BackToTop.dc.html`           | **new**     | The round back-to-top button: `visible`, `onClick`                                                                                     |
| `feat.LibraryTree.dc.html`        | **new**     | The organism: toolbar, tree, row menus, Select + bulk bar, Delete / Clear dialogs. Three modes: `manage`, `pick`, `peek`               |
| `page.ManageLibraryPage.dc.html`  | **changed** | Header unchanged; the tabs, summary and Title rows are replaced by `feat.LibraryTree` in `manage` mode. Widened 880 → 960              |
| `page.LibraryFoldersPage.dc.html` | **changed** | A new section, _Titles in these folders_, between the _Folders_ card and _Scan_: the tree in `peek` mode                               |
| `feat.EnrichmentFlow.dc.html`     | **changed** | Sync: a fourth scope card, **Pick titles**, and the tree in pick mode under the cards                                                  |
| `feat.ExportModal.dc.html`        | **changed** | Export: _What to export_ (**The whole library** / **Choose titles…**) with the tree in pick mode; the dialog scrolls and is 600px wide |
| `FamilyFlix.dc.html`              | **changed** | The router, prototype only: the navigation above, the pick scopes' state, and the Export model (it was out of step with the modal)     |
| everything else in `prototype/`   | unchanged   | Copies the pages import (`mol.SearchBar`, `mol.PillTabs`, `mol.FilterDropdown`, `mol.FolderRow`, `mol.EnrichCheckCard`, `prim.*`)      |

Phase 1 of the log carries these into `docs/handoff/` (every `.dc.html` above except
`FamilyFlix.dc.html`, which is the prototype's container and not built) and
`COMPONENT-SPEC.md` (the entries at the end of this file, and the five icons in its
§3a inventory).

## Using this folder

1. Copy `handoff-library-tree/` into the repo's `docs/handoff/`. Then copy
   `prototype/*.dc.html` over the same names in `docs/handoff/` (the new files
   `feat.LibraryTree`, `prim.Icon`, `prim.Checkbox`, `mol.BackToTop` are added, the
   rest replaced). `support.js` and `tokens.css` here are unchanged copies.
2. Open the design's **FamilyFlix** page and try: Settings → Manage library
   (search, expand, Select, ⋯, Edit details, Back), Settings → Library folders
   (the peek), Settings → Sync (**Pick titles**), gear → Export (**Choose titles…**).
3. Read **Open questions** below. They are the grill-me's agenda; every other line
   is a proposal until the grill rules on it.

## Where the tree goes, and where it does not

| Screen                               | Mode     | Why the tree there                                                                                                                               |
| ------------------------------------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Settings → Manage library**        | `manage` | The step. Find a title among thousands, edit, sync, clear or delete it, or tick many and do it once                                              |
| **Settings → Library folders**       | `peek`   | See what a folder holds before you Scan or remove it. A press opens the title's page. Read-only                                                  |
| **Sync** (`/enrich`), _What to sync_ | `pick`   | A fourth scope card, **Pick titles**: today a household can sync "what's missing", "everything", "what was added" or one title, never _these 40_ |
| **Export dialog**, _What to export_  | `pick`   | Today an **Export** is the whole library. _Choose titles…_ writes one folder's worth, or one franchise's, without the rest                       |

Left alone on purpose:

- **Browse, Genre page, Search.** The tree is a maintainer's tool. Your parents
  keep the grid, the rows and the cards, unchanged.
- **Series page, Season page.** Already hierarchical, and where an episode is
  watched. The tree stops at **Season folders**: an episode is not a row here.
- **Import review.** Its problems already group by title and filter by kind, and
  the prototype's sample problems carry no Library folder, so a grouping by
  folder is not drawn (Q12). **Tidy** is not here either: step 40 was dropped
  (2026-11-06), so the tree offers no move of a file.
- **Enrichment review.** Log 42 Q14 left grouping it for later; the same grouping
  as the Import review's would apply. Not drawn.
- **A per-folder Scan.** Rejected twice (log 30 Q16, log 54 Q6). The folder's ⋯
  has no menu at all: its actions are on **Library folders** (a link in the toolbar
  goes there), never a Scan.

## The tree

### Roots and depth

1. **Library folder**, one per listed folder, in the order added. At the end,
   _Added in FamilyFlix_ for titles with no Library folder (a **Managed media
   directory** title added by hand), its path under the label.
2. **Title folder**: a film or a series. A copied title sits under the Library
   folder it was copied from (`originalPath`).
3. Inside a Title folder: its **files**. A movie always has its own folder, so a
   movie opens onto its video file(s) and `poster.jpg`; a series opens onto
   `poster.jpg` and its **Season folders** (`Season 01` spelled by
   `spellSeasonFolder`, with its episode count), each opening onto its episode
   video files (level 4). The tree ends at the files.

**Icons follow what a row is on disk**: the folder glyph for every folder (Library
folder, Title folder, Season folder), the film-frame glyph with a play mark for
a video (episode, movie file), the picture glyph for an image
(`poster.jpg`). A movie and a series differ by their year, badge and meta, not
by a tile glyph.

### Row anatomy

One flat list of rows (`role="tree"`, each row `role="treeitem"` with
`aria-level`). Every row has 6px top and bottom padding, so Title, Season
and Library folder rows share one rhythm. Hover tints the **whole row**
(`rgba(243,236,224,.04)`, inset, so it reaches the checkbox and the ⋯ too). Every
row is a card slice: the folder's rows share one bordered
card, `surface` over a `surface2` header, `borderSoft` 1px, `radius.md`, 8px
between folders. Row `padding-left: 8px + (level − 1) × 18px`, `padding-right: 8px`.

| Row                     | Min height | Tile                                                | Line 1                                                                                      | Line 2 (12px `textFaint`, `gap 4px 8px`)                                                                                                                               |
| ----------------------- | ---------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Library folder**      | 58         | 32, 8px radius, `accentSoft`, `accent` folder glyph | Path, mono 15/600 `text`; or the label for _Added in FamilyFlix_                            | _N titles_ (_12 of 530 titles_ while filtering) · _Not scanned yet_ · `danger` _Can't be reached right now_                                                            |
| **Title folder**        | 58         | 28, `surface3`, `textDim` film or tv glyph          | Title 15/600 `text`, year 13 `textFaint` (a series' **Year range**), `★ 4.5` 12 `textFaint` | Folder name mono · **Linked** / **Copied** badge (the Title row's) · _N files_ or _N seasons · N episodes_ · **Details state** dot + label · `danger` unreachable line |
| **Season folder**       | 58         | 28, `surface3`, folder glyph                        | _Season 02_ 14/500 `textDim`                                                                | _12 episodes_                                                                                                                                                          |
| **File** (video, image) | 44         | 24, `surface3`, video or picture glyph              | `Coco (2017).mkv`, `poster.jpg`, 14/500 `textDim`                                           | none. Not focusable, no menu                                                                                                                                           |
| **Show more**           | 46         | none                                                | _Show 50 more_ 14/600 `accent`                                                              | _164 left_ 13 `textFaint`                                                                                                                                              |

- Level 3 rows draw one 1px `border` guide at x = 44.
- **Chevron**: 16px `textFaint`, rotates 90° open, `--dur-fast`; `visibility:
hidden` (not removed) on a file, so tiles line up.
- A folder's **first page** is 25 Title folders; _Show N more_ adds 50. The tree
  never draws a folder's whole list, so 500+ stays light. (Suggested; see Q4.)
- A search hit is marked in the title: `accentSoft` fill, `accentLine` 1px ring,
  3px radius.
- **Checkbox** (`prim.Checkbox`; Select, `pick`): 20px, 6px radius, 1.5px `textFaint` ring; on
  and mixed: `accent` fill, `#1a1109` check or dash. Folder rows are tri-state
  (_all of the matching titles_, _some_, _none_); a Season folder has none.

### Toolbar

Two rows over the tree, `gap 12px`, wrapping:

1. `SearchBar` (_Search titles_) takes all the width the rest leaves, min 220 ·
   `PillTabs` _All N_ / _Movies N_ / _Series N_ · `FilterDropdown` Genre. All
   three are 46px tall and sit on one line; below ~700px the search takes its
   own line. There is no Rating filter: a rating shows on the row (★ 4.5), but a
   maintainer finds a title by name, kind and genre.
2. `manage` only: two `Chip` sm filters, **No details N** and **Can't be reached
   N**, either or both (a title matching _either_ shows). Then the summary
   (`13px textFaint`: _1,439 titles in 7 folders_, or _37 of 1,439 titles_
   while filtering), **Clear filters** when any is on, **Expand folders**,
   **Collapse all**, and `manage`'s **Select** (a toggle that becomes **Done**).

Same words as the overview's, so a filter learned on Browse is the one here. Same **Settled text** rule for the search box (one settled read, not a
read per key).

### Search and filters

- While any of search, kind, genre, rating or a chip is on, every Library folder
  with **no** match is hidden and every one with a match is **open** (the only
  time the tree opens itself; with no filter it is always all collapsed, on
  every visit) (a folder
  the maintainer then closes stays closed). A folder's count reads _12 of 530_.
- With nothing matching: the card _No titles match. Clear the filters to see
  every folder._
- A **Genre** filter can only match a synced title; a title with _No details_
  never matches it. (That is the overview's rule too.)

### Select, and the bulk bar (`manage`)

**Select** puts a checkbox on every folder and Title folder row. A folder's box
ticks every _matching_ title in it (Q11). With one or more picked, a sticky bar
sits under the tree: _37 titles picked_ · _31 movies · 6 series_ · **Clear
selection** · **Sync with TMDB** · **Clear details** (disabled when every pick
already has none) · **Delete…** (`danger` outline). **Done** drops the picks.

Both dialogs are the existing **Delete dialog** and **Clear dialog**, with
counts. The prototype draws them condensed; the real ones stay as they are for
one title.

| Dialog                 | Title                         | Removed                                                                                             | Kept                                                                                     |
| ---------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Delete, one title      | _Delete "Coco"?_              | The movie and its details · Poster and artwork · Watch history · FamilyFlix's copy (a copied title) | Its files, where they lie (a linked title) · Everything else in your Library folders     |
| Delete, several        | _Delete 37 titles?_           | 37 titles and their details · Poster and artwork · Watch history · FamilyFlix's copies, _N titles_  | The files of _N linked titles_, where they lie · Everything else in your Library folders |
| Clear details, several | _Clear details of 37 titles?_ | Title, year and synopsis · Poster and artwork · Genres, cast and ratings                            | The folder and _N files_ · Watch history                                                 |

Confirm labels: _Delete 37 titles_, _Clear details_; in flight _Deleting…_ /
_Clearing…_ (the **Busy phase** applies as everywhere). Success notices:
_37 titles were deleted._, _Details cleared for 37 titles._

### Row menus (`manage`)

One ⋯ per row, 34px ghost, `textFaint` → `text` and `surface3` on hover. The
**Title row**'s _Edit ▾_ and ⋯ are folded into one ⋯ menu (Q9), min-width 250,
two-line items:

- Title folder: **Edit details** · **Sync with TMDB** · **Clear details**
  (disabled at _No details_) · divider · **Delete…** (`danger`).
- Library folder: no menu. A folder is managed on **Library folders** (the
  toolbar's _Library folders_ link opens it).

`peek` has no menus: a Title folder's press opens its page, and the chevron is gone
(a peek does not open onto files).

### Keyboard and a11y

The ARIA tree pattern on real buttons: the row's main button carries the
roving `tabindex` (one stop for the whole tree), the checkbox and ⋯ are their own
buttons. Arrow keys move among **visible** rows.

| Key               | Does                                                         |
| ----------------- | ------------------------------------------------------------ |
| ↓ / ↑             | next / previous visible row                                  |
| → on a closed row | opens it. On an open row: first child                        |
| ← on an open row  | closes it. On a closed row or a leaf: its parent             |
| Home / End        | first / last visible row                                     |
| Enter, Space      | the row's press (opens or closes; a film in Select ticks it) |
| Tab               | to the row's checkbox, then its ⋯, then out of the tree      |
| Escape            | closes a menu, a dropdown, then a dialog                     |

`aria-expanded` only on rows that open; `aria-selected` only while ticking;
`aria-checked="mixed"` on a partly ticked folder. Row text is real text, never
a `title` tooltip. Contrast follows the tokens already in use.

### Motion

Existing contract (§2a): hover 120ms, press 60ms scale (.97 buttons, .94 the ⋯,
.9 the checkbox), chevron `--dur-fast`, menus `ffPop .14s`, dialog
`ffFade`/`ffPop`. No row slides open: a folder's rows appear at once (a long
list that animates is a long wait).

### States

| State              | Draw                                                                                                                                                                       |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading            | Blank until the folders land (the **Manage library page**'s rule). Then each opened folder's rows land with the **Busy overlay**'s rule: no loader moves what is around it |
| Unreachable folder | `danger` _Can't be reached right now_ on the folder and on each of its titles; it still opens (titles are held) and Clear / Delete still work; Sync is refused as today    |
| New folder         | _Not scanned yet_; open: _Nothing yet. Scan new folders on Library folders to read it._                                                                                    |
| Empty folder       | _Nothing in this folder._                                                                                                                                                  |
| No Library folders | _No Library folders yet._ (the card)                                                                                                                                       |

### Navigation (how the prototype does it, and what the code must)

The tree sits on screens that send you elsewhere and expect you back: **Edit
details**, **Sync**, **Library folders**, a title's page. Each returns to the tree
as it was left: the search, kind, genre, chips, the open folders and series, Select
and its picks, and the page's scroll position. In the prototype the container keeps
the page mounted under the screen that opened (`mgrKeep`, `fldKeep`) and hides it.
In code, that is state that outlives the route: the filters and the open folders in
the URL or a store (Q6), the picks in the server-side selection (below), and the
scroll position restored on Back. A press of **Back** goes one step, never to
Settings. **Sync** reached from the tree ends on _Back to Manage library_.

### Back to top

A 48px round button, `surface3`, 1px `border`, bottom-right 28px, appears once the
page has scrolled past 480px and returns to the top with a smooth scroll. Hidden,
it leaves the tab order (`tabindex -1`). It is on **Manage library** (the page
scrolls); the embedded trees in Sync and Export scroll inside their own height
and have none. Whether it belongs in the app shell for every long page is Q17.

## Where it goes in the code

| Piece           | Location                                                      | Reuse                                                                                                                                                     |
| --------------- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Organism        | `src/features/library-tree/LibraryTree/` (new feature)        | Props `mode: 'manage' \| 'pick' \| 'peek'`, `picked` / `onPick` (`pick`), the filters from the URL. Owns its hook (`useLibraryTree`), types and `api/`    |
| Row             | `src/features/library-tree/TreeRow/`                          | One row, four kinds (folder, title, season, file). Words from `libraryTitleView` (`titleRowView`'s badge, files, dot, unreachable line)                   |
| Checkbox        | `src/primitives/Checkbox/` (new atom), `prim.Checkbox`        | `checked: boolean \| 'mixed'`, `onChange`, `label`. Tri-state; a real `<button role="checkbox">`                                                          |
| Icons           | `src/primitives/Icon/` (`FolderIcon` exists in the inventory) | New: `VideoIcon`, `ImageIcon`, `ChevronRightIcon`, `ArrowUpIcon`, through `IconBase`. `prim.Icon` is the prototype's shortcut; lift one per icon          |
| Back to top     | `src/components/BackToTop/` (new molecule), `mol.BackToTop`   | `visible`, `onClick`. The page owns the scroll listener and the placement. Shell-wide or per page: Q17                                                    |
| Toolbar         | `LibraryTree/` internals                                      | `SearchBar`, `PillTabs` (_All_ / _Movies_ / _Series_ with counts), `FilterDropdown` ×2, `Chip` sm ×2                                                      |
| Menus, dialogs  | existing                                                      | `Menu`, `Modal`, `DeleteTitleDialog`, `ClearDialog` (a count prop for several), `GoesAndStays`                                                            |
| Manage library  | `src/features/manage-library/ManageLibrary/`                  | Keeps the header and the dialogs' wiring; the tabs, summary and `TitleRow` list become `<LibraryTree mode="manage" />`. `TitleRow` retires into `TreeRow` |
| Library folders | `src/features/import-export/LibraryFolders/`                  | A _Titles in these folders_ section under the _Folders_ card: `<LibraryTree mode="peek" />`                                                               |
| Sync            | `src/features/enrichment/EnrichmentSetup/`                    | A fourth `ScopeCard`, **Pick titles**, with `<LibraryTree mode="pick" />` under the cards                                                                 |
| Export          | `src/features/import-export/ExportModal/`                     | _What to export_ between _Folder name_ and _Include_; the **Export summary**'s title count follows the pick                                               |
| Import review   | `src/features/import-export/ImportReview/`                    | Problems grouped by Library folder on the `Accordion` the review already uses; _Take out all N_ / _Skip all_ per group                                    |

Why not the `Accordion`? It unmounts its body when closed, draws a button
header, and says nothing of depth or `aria-level`; a tree of 20 folders with
nested rows needs `role="tree"`. The Import review's grouping is flat (folder
over problems), which the `Accordion` already does.

## Server (to confirm)

Suggested, alongside `GET /api/library-titles` (which a tree of one page per
folder replaces; the old read stays until the grill says otherwise):

- `GET /api/library-tree?q=&kind=&genre=&rating=&details=none&reachable=false` →
  `{ id, path, managed, reachable, scannedAt, titleCount, matchCount }[]`,
  every folder, cheap (about 20 rows). `matchCount` is the folder's count under
  the filters.
- `GET /api/library-folders/:id/titles?cursor=&limit=25&<same filters>` →
  `{ titles: LibraryTitle[], next: string | null }`. A `LibraryTitle` gains
  `folderName`, `genres`, `rating`; a series gains `seasons: { number, episodes }[]`.
- `POST /api/library-titles/pick` `{ filters, folderId? }` → `{ ids: string[] }`:
  what a folder's checkbox ticks under a filter, so the browser never holds
  thousands of titles to tick them.
- Bulk Clear / Delete: `POST /api/library-titles/clear-details` and
  `POST /api/library-titles/delete` `{ ids }` → `{ done: string[], failed: { id, reason }[] }`.
  Refused with `409` while an import or a **Sync** is running (as **Factory reset**).
- Sync's **Enrichment scope** gains `picked` (`titleIds`), next to `missing`,
  `all`, `added` and `single`. Held server-side like the run's `added` bound, not
  in the URL: 400 ids will not fit one.
- Export gains `titleIds?: string[]`; `null` is the whole library.
- A `missing` **Problem** carries its `libraryFolderId`; so does every **Folder
  scan** Problem. A **Sheet** import's carry none and form one group, _From the
  sheet_.

## Open questions

1. **Tabs or the tree's kind pill?** The prototype drops _Movies_ / _Series_ tabs
   for _All / Movies / Series_ in the toolbar, since the folders mix kinds. Right?
2. **Depth.** The tree now ends at files: movie files and `poster.jpg`, episode
   videos. Is a 52-episode Season folder opening onto 52 rows right, or should
   episodes stay on the Series page? Which other files (subtitles, `.nfo`) show?
3. **Roots.** Library folders, then _Added in FamilyFlix_. Where does a copied
   title with no `originalPath` sit, and is a root for it worth drawing?
4. **Paging.** 25, then 50 more: right sizes? A virtual list instead, with the
   scroll's height from `titleCount`? What does a folder of 5,000 do?
5. **Search matches** the title only, as the overview does. Should it also
   match a Title folder's name and a folder's path, so a maintainer can find
   what the scan named off a folder?
6. **Open state.** Which of the filters and the open folders go in the URL (so
   Back from _Edit details_ lands on the same tree) and which in
   `sessionStorage`? The overview's filters are in the URL already.
7. **Row menu.** One ⋯ with four items, or keep _Edit ▾_ beside it as the
   **Title row** has? One saves 90px a row; two keep what the maintainer learned.
8. **Bulk Delete.** A count on the button and the dialog's lists, as drawn, or
   past N titles a typed confirmation? A **Delete** is final, and 37 is a click.
9. **Bulk Sync** needs the TMDB key and a `picked` scope. Is a title-id set held
   server-side the right shape, or should a pick only ever be a folder or a filter?
10. **Folder tick under a filter** ticks only the matching titles (drawn). Or all
    of the folder, filter or not?
11. **Export a part** writes a sheet of the pick. Re-importing it into a library
    that holds the rest: any rule to add (an **Already in library** pass covers it)?
12. **Import review grouping** (not drawn): group the **Missing check** and other
    **Folder scan** Problems under the Library folder they came from, with _Take
    out all N_ / _Skip all_ per folder; a sheet's go in _From the sheet_. Above N
    rows only, or always? The review already groups by title.
13. **Library folders**: is a peek under the Folders card the right home, or
    should each **Folder row** itself open onto its titles (one list, not two)?
    The second merges the card and the tree; it costs a bigger **Folder row**.
14. **Narrow windows.** The Electron window's minimum width; the toolbar wraps,
    the rows' second line wraps, the menu stays 250. Anything under 760?
15. **The Enrichment review**: group it by folder too (log 42 Q14's deferral)?
16. **Per-folder Scan.** Not drawn (log 30 Q16, log 54 Q6). Reopen?
17. **Back to top** exists on Manage library only. A shell-level control for every
    long page (Browse, Genre page) instead?
18. **Rating filter** dropped from the tree. Fine, or keep it for Browse only (as today)?

## Glossary candidates

| Term             | Definition                                                                                                                                                                                     |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Library tree** | The maintainer's view of the library as it lies on disk: **Library folders**, each open onto its **Title folders**, a series onto its **Season folders**. `features/library-tree/LibraryTree/` |
| **Tree mode**    | How a **Library tree** is drawn: `manage` (menus and Select), `pick` (a checkbox on every row) or `peek` (read-only)                                                                           |
| **Pick**         | The set of **Library titles** a maintainer ticked in a `pick` or Select tree: what a bulk action, a **Sync** (`picked` **Enrichment scope**) or an **Export** acts on                          |
| **Tree page**    | One folder's next 25 (then 50) **Title folders**, `GET /api/library-folders/:id/titles`; _Show N more_ draws the next                                                                          |

## COMPONENT-SPEC entries (for Phase 1)

### LibraryTree: `feat.LibraryTree.dc.html` → `src/features/library-tree/LibraryTree/`

| Prop               | Type                                                                         | Default    | Notes                                                                                                                                                                                                                       |
| ------------------ | ---------------------------------------------------------------------------- | ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mode`             | `'manage' \| 'pick' \| 'peek'`                                               | `manage`   | Tweak. `pick` always shows checkboxes; `manage` has **Select**; `peek` is read-only                                                                                                                                         |
| `preset`           | `'overview' \| 'open' \| 'search' \| 'attention' \| 'selecting' \| 'picked'` | `overview` | Tweak, **prototype only**: jumps to a state to review (`overview` and `open` all folders collapsed; `search` _bl_; `attention` _No details_ on; `selecting` six picked; `picked` a folder and six, folders still collapsed) |
| `height`           | number (px)                                                                  | `0`        | Tweak. `0`: the page scrolls. `> 0`: the tree scrolls inside that height (embedded in Sync, Export)                                                                                                                         |
| `seed`             | string (comma-joined title ids)                                              | none       | **Prototype only**: the pick on arrival (bulk Sync from Manage library). In code: the server-side selection                                                                                                                 |
| `onSelection`      | `(count: number, ids: string[]) => void`                                     | none       | The pick, after every change. In code: `picked` and `onPick(ids)`                                                                                                                                                           |
| `onEdit`, `onSync` | `(title: LibraryTitle) => void`                                              | none       | Row menu's _Edit details_, _Sync with TMDB_ (`manage`). Without them the prototype toasts                                                                                                                                   |
| `onSyncMany`       | `(ids: string[]) => void`                                                    | none       | The bulk bar's _Sync with TMDB_                                                                                                                                                                                             |
| `onOpenFolders`    | `() => void`                                                                 | none       | The toolbar's _Library folders_ link (`manage`)                                                                                                                                                                             |
| `onOpenTitle`      | `(title: LibraryTitle) => void`                                              | none       | A Title folder's press in `peek`                                                                                                                                                                                            |

States the prototype holds: search, kind, genre, the two chips, each
folder's and series' open state, each folder's page size, Select, the pick, the
open menu and the open dialog.

### Checkbox: `prim.Checkbox.dc.html` → `src/primitives/Checkbox/`

| Prop       | Type                           | Default | Notes                                                              |
| ---------- | ------------------------------ | ------- | ------------------------------------------------------------------ |
| `checked`  | `'true' \| 'false' \| 'mixed'` | `false` | Tri-state. In code `boolean \| 'mixed'`                            |
| `label`    | string                         | `''`    | The `aria-label`: _Pick "Coco"_, _Pick all 12 titles in E:\Movies_ |
| `disabled` | boolean                        | `false` | 45% opacity, no press                                              |
| `onChange` | `() => void`                   | none    |                                                                    |

20px, 6px radius; on or mixed: `accent` fill, `#1a1109` glyph (12px check, or a
dash for mixed); off: transparent, 1.5px `textFaint` ring, `accent` ring on hover.
`role="checkbox"`, `aria-checked` `true | false | mixed`, a real `<button>`. Press
scales .9 over 60ms, focus-visible 3px `--color-focus-ring`. **Used** by LibraryTree.

### Icon: `prim.Icon.dc.html` → `src/primitives/Icon/` (§3a)

`icon: 'folder' | 'video' | 'image' | 'chevron-right' | 'arrow-up'` (prototype
shortcut; code has one component each), `size` (default 20). New in §3a's inventory:

| Icon               | Style         | Used by (prototype)                                                                 |
| ------------------ | ------------- | ----------------------------------------------------------------------------------- |
| `FolderIcon`       | stroke        | already listed; now also LibraryTree's folder rows (Library, Title, Season folders) |
| `VideoIcon`        | stroke + fill | LibraryTree's video files (a film frame with a play mark)                           |
| `ImageIcon`        | stroke + fill | LibraryTree's image files (`poster.jpg`): a picture frame, a sun, hills             |
| `ChevronRightIcon` | stroke        | LibraryTree's row chevron (turns 90° open)                                          |
| `ArrowUpIcon`      | stroke        | BackToTop                                                                           |

Paths are in `prim.Icon.dc.html`. All `currentColor`, round caps and joins.

### BackToTop: `mol.BackToTop.dc.html` → `src/components/BackToTop/`

| Prop      | Type         | Default | Notes                                                             |
| --------- | ------------ | ------- | ----------------------------------------------------------------- |
| `visible` | boolean      | `true`  | Hidden: opacity 0, `visibility: hidden`, `tabindex -1`, 8px lower |
| `onClick` | `() => void` | none    | The page scrolls itself to the top (smooth)                       |

48px round, `surface3`, 1px `border`, `ArrowUpIcon` 20px, shadow `0 6px 20px
rgba(0,0,0,.4)`. The page places it (bottom-right 28px, absolute, z-index 40) and
shows it past 480px of scroll. Hover: `accentLine` border, `accent` glyph. Press .94.
