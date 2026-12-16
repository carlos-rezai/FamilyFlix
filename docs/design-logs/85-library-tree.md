# 85: Library tree

> **Initiative:** `library-tree`
> **PRD:** none yet; step 67 of the build order
> **Handoff:** `docs/handoff/handoff-library-tree/README.md`, until phase 1
> carries `feat.LibraryTree`, `prim.Checkbox` and the four changed screens into
> `docs/handoff/`, amended by this log, and `COMPONENT-SPEC.md` to it

This log is the `grill-me` session for the **Library tree**, held against the
code as it stood on 2026-12-16 (`a510888a`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the prototype be translated 1:1 while
the codebase stays consistent with its naming, code conventions, patterns and
architecture. Planned as step 67 in `891f3526`; the Claude Design handoff
landed in `a510888a`.

## Background

**Settings → Manage library** (log 47) is one read, `GET /api/library-titles`
(`media/libraryTitleList`), drawn as _Movies N_ / _Series N_ `PillTabs` over a
flat run of **Title rows**, each with an _Edit ▾_ menu and a ⋯ menu. A
household with 20 linked **Library folders** of 500+ titles each reads that as
one long list, and **Sync** and **Export** can only say "everything" or "one".

The handoff proposes the **Library tree**: **Library folder → Title folder →
files**, a series' files through its **Season folders**, one organism in three
modes on four screens (Manage library `manage`, Library folders `peek`, Sync
`pick`, Export `pick`), with the overview's search and filters on top. It was
written without the code in view, and the code already answers some of what
it proposes:

| The handoff says                                                     | The code holds                                                                                                                                   |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Five new icons through `prim.Icon`                                   | All five exist in `src/primitives/Icon/` (`FolderIcon`, `VideoIcon`, `ImageIcon`, `ChevronRightIcon`, `ArrowUpIcon`), drawn slightly differently |
| A new `mol.BackToTop`, 48px `surface3`, past 480px                   | `components/BackToTop/` over `mol.Fab` (log 19): the accent circle, past the **Scroll threshold** of 420px, on the Browse home                   |
| Manage library widened 880 → 960                                     | One **Page measure**, 880px, for every Maintainer screen, "so moving between them never moves the content"                                       |
| "The overview's" Genre filter                                        | The home has none since issue 759: its Genre pill is a **Genre pick** that opens the **Genre page**                                              |
| `★ 4.5`, a rating out of five                                        | Every rating prints out of ten, the **Score label** (logs 82, 83)                                                                                |
| Bulk Clear: "Title, year and synopsis" go                            | **Clear details** keeps the title (`CLEAR_STAYS`: _Its title and files_)                                                                         |
| Peek: "a Loose videos node that opens the Tidy dialog"               | Step 40 (**Tidy**) was dropped on 2026-11-06; a stale comment in `page.LibraryFoldersPage`                                                       |
| Server: paged folder reads, a pick endpoint, a server-held selection | One read of every title already feeds Manage library, and the browse search's state already rides per history entry (`useRestoredScroll`)        |

A title's place on disk is held: `library_folder_id` plus `source_folder`, the
**Source folder** being one **Title folder** since log 58; a copied title keeps
them as its `originalPath`. A title with neither was added by hand into the
**Managed media directory**.

## Problem

Translate the handoff's tree into the codebase: one organism on four screens,
fed by the real library, without a second design system, a second Back rule,
a second width or a second word for a rating, and settle the handoff's 18 open
questions.

## Questions and Answers

### The tree's shape

1. **Tabs, or the tree's kind pill?** (handoff Q1) ✅ **The kind pill**,
   `PillTabs` _All N_ / _Movies N_ / _Series N_, counts over the whole
   library, as drawn. A Library folder mixes kinds, and tabs would split each
   folder in two. The page's `?tab=` retires; an old URL holding it is read
   past.

2. **How deep?** (Q2) ✅ **To the files, as drawn**: a movie's Title folder
   opens onto its video files and its poster, a series' onto its poster and
   its **Season folders**, each Season folder onto its episode videos. Only
   videos and the poster are rows; subtitles, backdrops and `.nfo` are not
   drawn and are not shown. ❌ Ending at Season folders: the prototype ends at
   files, and the Series page is where an episode is watched, not where its
   file is found.

3. **Where do the file rows come from?** ✅ **The database, not a directory
   listing**: each held video by its file name (a **Linked video**'s where it
   lies, a copy's in the **Media folder**), the held poster by its file name,
   and each Season folder by the folder its linked episodes lie in, else
   `spellSeasonFolder`'s `Season NN`. Read once per Title folder opened. An
   unreachable title still opens. ❌ A disk listing: a new reader of every
   Library folder, slow on a sleeping drive, and silent when it can't be read.

4. **The roots?** (Q3) ✅ **Each listed Library folder in the order added**,
   then _Added in FamilyFlix_ (the Managed media directory's path under the
   label) for every title with no listed Library folder: a hand add, and a
   title whose folder was removed from the list. _Added in FamilyFlix_ is
   drawn only when it holds a title. A title sits under
   `libraryFolderId ?? its first linked video's folder`, the rule
   `libraryTitleList` already places it by.

5. **Paging?** (Q4) ✅ **25 Title folders, then _Show 50 more_**, as drawn,
   paging what is drawn, not what is read. ❌ A virtual list: rows of three
   heights, a sticky bar and a roving focus over a windowed list is a library
   to add for a problem paging already solves. A folder of 5,000 draws 25.

### What it reads

6. **One read, or the handoff's paged reads?** ✅ **One read of the whole
   library**, `GET /api/library-tree`, filtered, counted and paged in the
   browser by pure units. It replaces `GET /api/library-titles`, which has no
   other reader. 10,000 titles is a few megabytes over the loopback, read
   once per visit; the reachability check stays one per folder. ❌ The
   handoff's `library-tree` + per-folder pages + `pick` endpoint: three reads,
   filters in SQL that `libraryTitleList`'s disk-aware words don't live in,
   and a pick endpoint whose only job is to avoid holding ids the browser can
   hold. Phase 5 measures it on a seeded household of 10,000.

7. **What does a title carry?** ✅ **The Library title, grown**: `LibraryTitle`
   gains `libraryFolderId` (`null` under _Added in FamilyFlix_), `folderName`
   (its Title folder's name, else its Media folder's), `genres` (held order),
   and `rating` and `tmdbScore` for the **Shown rating**. A series keeps its
   `seasons` and `episodes` counts; its Season folders come with its files
   (Q3). `LibraryTitles` retires.

8. **Search matches what?** (Q5) ✅ **The title alone, case folded, as
   drawn**, the hit marked in the title. ❌ The Title folder's name and the
   folder's path: a hit there has no mark drawn, and a title with no details
   is already called by its folder name. ❌ The home's title, synopsis and
   genre arms: a maintainer finds a title by name.

9. **The Genre filter, with the home's gone?** ✅ **The tree's own filter**, a
   `FilterDropdown` _All Genres_ then every genre a held title has, A to Z,
   no counts, as drawn. A title matches holding the genre at any place, the
   household's _First genre only_ switch aside: this is a maintainer's
   filter, not the family's rows. A title with no genres never matches.

10. **The Rating filter?** (Q18) ❌ **Not drawn, not built.** The rating shows
    on the row.

11. **How is a rating printed?** ✅ **The Shown rating's Score label after a
    12px full `StarIcon`**: `★ 7.4`, 12px `textFaint`, nothing when unrated
    (`shownRating` with the household's _Fill in ratings from TMDB_). ❌ The
    prototype's `★ 4.5` out of five: every other rating in the app prints out
    of ten, and every drawn star is one `StarIcon` (log 83).

12. **The two chips?** ✅ **As drawn**, `manage` only: _No details N_ and
    _Can't be reached N_, counts over the whole library, either or both (a
    title matching either shows).

### Where its state lives

13. **Filters and open folders: URL or storage?** (Q6) ✅ **Neither: one
    memory per history entry**, the `useRestoredScroll` pattern: a
    module-level map keyed by `location.key` holding the search, kind, genre,
    chips, open folders and series, each folder's page size, Select and its
    picks. Back to the tree finds it as it was left; a fresh visit is a new
    entry and starts all collapsed, as drawn ("on every visit"). The page's
    scroll is already restored by `MaintainerLayout`. ❌ The URL: a modal and
    two embedded trees would write the host page's URL, and the Electron
    window has no address bar to bookmark it in. ❌ `sessionStorage`: it
    outlives Back's meaning; a revisit from Settings would land on old
    filters.

14. **The search box?** ✅ **The Settled text rule**, `useSettledText`, which
    moves from `features/search/` to `src/hooks/` now that a second feature
    needs it.

15. **Who holds a pick?** ✅ In `manage`, **the tree**, in its memory (Q13).
    In `pick`, **the host**: `pick` and `onPick` props, since the host sends
    it (Sync's start, Export's write). On the wire a **Pick** is a `TitlePick`,
    `{ movieIds, seriesIds }`, split as `StartEnrichment`'s `movieId` and
    `seriesId` are, never one id list across two tables. Not `Pick`, which is
    TypeScript's own utility type and already used beside it.

16. **How does a pick reach Sync from Manage library?** (Q9) ✅ **In the
    history entry's state**: the bulk bar's _Sync with TMDB_ pushes
    `enrichPath({ picked: true, from: 'manage' })` with the `TitlePick` as React
    Router `state`, which the Sync's tree is seeded from. The first use of
    location state in the app, and the right carrier: it rides the entry,
    survives Back and Forward, and 400 ids never touch a URL. ❌ A
    server-held selection: state the server keeps for the browser's sake,
    with nothing to drop it. ❌ A pick that is only ever a folder or a
    filter: the prototype ticks titles.

### Manage library

17. **Row menu: one ⋯, or _Edit ▾_ beside it?** (Q7) ✅ **One ⋯**, as drawn,
    `Menu` with two-line items in the drawn order and hints: _Edit details_,
    _Sync with TMDB_, _Clear details_ (disabled at _No details_), divider,
    _Delete…_ (danger). No glyphs: the prototype draws none. A Library folder
    row has no menu.

18. **Where do _Edit details_ and one-title _Sync_ go?** ✅ _Edit details_
    pushes the **Movie form**'s edit, as today; its Save already goes one step
    back. _Sync with TMDB_ pushes the Sync **Started on arrival** with
    `from: 'manage'`, and its Finish reads _Back to Manage library_ and goes
    one step back. ❌ Log 45's title page pushed under the flow: the
    prototype returns to the tree, not to the title.

19. **Bulk Delete: a typed confirmation?** (Q8) ❌ **The count, as drawn**:
    _Delete 37 titles?_, its lists, and _Delete 37 titles_. A Delete keeps
    every original in a Library folder; what it loses is FamilyFlix's own
    record and copies, which the dialog lists.

20. **The dialogs' words for several?** ✅ **The real dialogs, made plural**,
    not the prototype's condensed lists: `deleteView` and `clearView` take
    one title or several. One title reads exactly as today. Several: _Delete
    37 titles?_, What goes _Their details, poster and artwork_ · _Their
    watch history, rating and heart_ · _FamilyFlix's copies of N titles_ (any
    copied), What stays _The files of N linked titles, where they lie_ ·
    _Everything else in your Library folders_; _Clear details of 37
    titles?_ with `CLEAR_GOES` as today and What stays _Their titles and
    files_ · _Watch history, rating and heart_. In flight _Deleting 37
    titles_ / the Clear's loader as today; notices _37 titles were
    deleted._, _Details cleared for 37 titles._

21. **The bulk writes?** ✅ `POST /api/library-tree/delete` and
    `POST /api/library-tree/clear-details`, each sent a `TitlePick`, each answering
    the **Library tree** as it now stands, which the tree redraws from. The
    tree sends one title through them too, so `POST
/api/movies|series/:id/clear-details` lose their only caller and retire;
    `DELETE /api/movies|series/:id` stay for the detail pages. Each title is
    deleted or cleared as the single route does it today: **Row first, then
    bytes, best-effort**. ❌ The handoff's `409` while an Import or Sync runs:
    no single Delete or Clear is refused today, and a refusal is a state the
    prototype doesn't draw.

22. **A folder's tick under a filter?** (Q10) ✅ **Only its matching titles**,
    as drawn; the box is tri-state over them.

23. **Where do the dialogs live now?** ✅ **In the tree's feature**: the
    prototype's tree owns its dialogs, so `ClearDialog`,
    `DeleteTitleDialog`, `DeleteTitleBody`, `GoesAndStays` and
    `libraryTitleView` move from `features/manage-library/` to
    `features/library-tree/` (the movie and series pages import
    `DeleteTitleBody` and `deleteView` from there). `TitleRow` and
    `useLibraryTitles` retire into `TreeRow` and `useLibraryTree`.
    `ManageLibrary` stays: the header, the new lede, and `<LibraryTree
mode="manage">` with the navigation it hands out. ❌ The dialogs kept in
    `manage-library`: the tree would import a feature that imports it.

24. **The page's width?** ✅ **The Page measure, 880**, unchanged. ❌ 960: one
    width for every Maintainer screen is a rule (issue 318), and the
    tree's rows wrap their second line by design.

25. **Back to top?** (Q17) ✅ **The existing `BackToTop`**, on Manage library
    only: `MaintainerLayout` gains a `backToTop` flag that mounts it over its
    own scroll container, and `ManageLibraryPage` passes it. The accent
    **Fab** at the **Scroll threshold**, one control app-wide. ❌ The handoff's
    `mol.BackToTop`: a second back-to-top, another face and another
    threshold, drawn without sight of log 19. ❌ Every long Maintainer page:
    the prototype draws one.

### The other screens

26. **Library folders: a peek, or Folder rows that open?** (Q13) ✅ **The peek
    under the Folders card**, as drawn: _Titles in these folders_, `peek`,
    `height` 460, no chevron on a Title folder, whose press opens its page.
    Back returns to the tree as left (Q13).

27. **Sync?** ✅ **A fourth `ScopeCard`, _Pick titles_**: _Choose them folder
    by folder_, or _N titles picked from your Library folders_; the tree in
    `pick` at 440px under the cards while it is chosen; Start reads _Sync N
    titles_ and is disabled at none. The **Enrichment scope** gains `picked`,
    `StartEnrichment` gaining `movieIds` and `seriesIds` for it alone.

28. **Export?** ✅ **_What to export_ between _Folder name_ and _Include_**,
    two `ChoiceCard`s, _The whole library_ / _Choose titles…_, the latter
    opening the tree in `pick` at 300px; the dialog 600px wide and
    scrolling; the label row's count _N titles_ and the button _Export N
    titles_ while picking. `StartExport` gains `pick?: TitlePick`, absent for the
    whole library.

29. **Re-importing a part?** (Q11) ✅ **No new rule**: a sheet of a pick
    imports like any sheet, and **Already in library** settles what is held.

30. **Narrow windows?** (Q14) ✅ **Nothing to draw**: the window's minimum is
    1024px, so the column holds its 880px. The one narrow host is the
    600px Export dialog, where the toolbar wraps, the search on its own line,
    as drawn.

### Left out

31. **Import review grouped by folder, Enrichment review likewise, a
    per-folder Scan?** (Q12, Q15, Q16) ❌ **Not drawn, not built.** The
    handoff's code table lists the Import review; its own scope section
    leaves it alone, and that wins. A per-folder Scan stays rejected (logs
    30, 54).

### Proof and documents

32. **What proves it?** ✅ Pure units, each with a test: the filter, the rows
    (roots, levels, open state, auto-open under a filter, paging, the
    _Show N more_ and note rows), the counts and summary, the tri-state
    folder tick, the bulk bar's words, the plural dialog words, the arrow-key
    moves. The organism's suites per mode; `Checkbox`; the server's read
    (roots, `folderName`, a removed folder's titles under _Added in
    FamilyFlix_), the files read, the bulk writes, `picked` and the
    Export's pick. A Playwright spec, `libraryTree`, in phase 5.

33. **Which documents change?** ✅ This log; a pointer at the top of the
    handoff README; the checklist (step 67 in progress); the glossary (a
    _Library tree_ section). At phase 1, the handoff's files into
    `docs/handoff/` as amended below, and `COMPONENT-SPEC.md`'s entries.
    CLAUDE.md and the README's _Project Structure_ do not change.

## Design

### Chosen and rejected

- ✅ One organism, three **Tree modes**, four hosts; ❌ the `Accordion`, which
  unmounts and has no `aria-level`.
- ✅ One read, paged in the browser; ❌ paged server reads and a pick endpoint.
- ✅ Files from the database, one read per Title folder; ❌ a disk listing.
- ✅ State per history entry; the Pick in location state to Sync; ❌ URL,
  `sessionStorage`, a server-held selection.
- ✅ The existing icons, `BackToTop`, Page measure, Score label and dialogs;
  ❌ the handoff's look-alikes.
- ✅ One ⋯; the bulk writes for one and many; ❌ a `409`, a typed confirm.

### Prototype amendments (phase 1)

Carried into `docs/handoff/`: `feat.LibraryTree`, `prim.Checkbox`,
`prim.Icon`, and the changed `page.ManageLibraryPage`,
`page.LibraryFoldersPage`, `feat.EnrichmentFlow`, `feat.ExportModal`, amended:

| File                         | Amendment                                                                      |
| ---------------------------- | ------------------------------------------------------------------------------ |
| `prim.Icon`                  | Its five paths are the code's `IconBase` icons'                                |
| `feat.LibraryTree`           | `★ 7.4` out of ten; the several-title dialogs' lists of Q20                    |
| `page.ManageLibraryPage`     | 880 wide; `mol.Fab` past 420px in place of `mol.BackToTop`                     |
| `page.LibraryFoldersPage`    | The Loose videos and Tidy comment removed                                      |
| `FamilyFlix.dc.html` (model) | One-title Sync from the tree: _Back to Manage library_, no title page under it |
| not carried                  | `mol.BackToTop` (Q25); the unchanged copies                                    |

### Types

```ts
// src/types/libraryTitles.ts
interface LibraryTitleBase {
  // ...as today, plus:
  /** Its listed Library folder; `null` under _Added in FamilyFlix_. */
  libraryFolderId: string | null;
  /** Its Title folder's name, else its Media folder's. */
  folderName: string;
  genres: string[];
  rating: number | null;
  tmdbScore: number | null;
}

/** One root of the **Library tree**. */
export interface LibraryTreeFolder {
  /** `null`: _Added in FamilyFlix_, the Managed media directory. */
  id: string | null;
  path: string;
  reachable: boolean;
  /** `false` until its first **Folder scan**: _Not scanned yet_. */
  scanned: boolean;
}

/** `GET /api/library-tree`: every root, then every title A–Z. */
export interface LibraryTree {
  folders: LibraryTreeFolder[];
  titles: LibraryTitle[];
}

/** A **Pick** on the wire. */
export interface TitlePick {
  movieIds: string[];
  seriesIds: string[];
}

/** A file row. */
export interface TreeFile {
  name: string;
  kind: 'video' | 'image';
}

/** `GET /api/library-tree/movies/:id` and `/series/:id`. */
export type TitleFiles =
  | { kind: 'movie'; files: TreeFile[] }
  | {
      kind: 'series';
      files: TreeFile[];
      seasons: { number: number; folder: string; files: TreeFile[] }[];
    };

export type TreeMode = 'manage' | 'pick' | 'peek';
```

`ENRICH_SCOPES` gains `'picked'`; `StartEnrichment` gains `movieIds?` and
`seriesIds?` (a `picked` Sync names them, and only it does); `EnrichQuery`
gains `picked?: boolean` and `from?: 'manage'`; `StartExport` gains
`pick?: TitlePick`.

### Server

| Route                                                   | Body / query | Answers                 |
| ------------------------------------------------------- | ------------ | ----------------------- |
| `GET /api/library-tree` (new)                           |              | `LibraryTree`           |
| `GET /api/library-tree/movies/:id` (new)                |              | `TitleFiles`, `404`     |
| `GET /api/library-tree/series/:id` (new)                |              | `TitleFiles`, `404`     |
| `POST /api/library-tree/delete` (new)                   | `TitlePick`  | `LibraryTree`           |
| `POST /api/library-tree/clear-details` (new)            | `TitlePick`  | `LibraryTree`           |
| `POST /api/enrichment` (ch.)                            | `picked`     | as today                |
| `POST /api/export` (ch.)                                | `pick?`      | as today, the pick only |
| `GET /api/library-titles` (retired)                     |              |                         |
| `POST /api/{movies,series}/:id/clear-details` (retired) |              |                         |

`media/libraryTitleList` becomes `media/libraryTree` (the roots and the grown
title); the files read is `media/titleFiles`; the bulk writes are a domain
unit each, the routes HTTP only.

### Frontend

```mermaid
flowchart TB
  subgraph hosts
    ML["manage-library/ManageLibrary (manage)"]
    LF["import-export/LibraryFolders (peek)"]
    ES["enrichment/EnrichmentSetup (pick)"]
    EX["import-export/ExportModal (pick)"]
  end
  subgraph library-tree
    LT["LibraryTree"] --> TB["TreeToolbar"]
    LT --> TR["TreeRow"]
    LT --> BB["BulkBar"]
    LT --> DLG["ClearDialog, DeleteTitleDialog"]
    LT --> H["useLibraryTree: read, memory, writes"]
    H --> API["api/: tree, files, bulk"]
  end
  ML & LF & ES & EX --> LT
```

| Unit                                      | Where                                    | What                                                                                                               |
| ----------------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `Checkbox` (new atom)                     | `src/primitives/Checkbox/`               | tri-state `<button role="checkbox">`, `checked: boolean \| 'mixed'`                                                |
| `LibraryTree` (new)                       | `src/features/library-tree/LibraryTree/` | the organism; `mode`, `height`, `pick`, `onPick`, `onEdit`, `onSync`, `onSyncMany`, `onOpenFolders`, `onOpenTitle` |
| `TreeRow`, `TreeToolbar`, `BulkBar` (new) | `src/features/library-tree/`             | one row of four kinds; the two toolbar rows; the sticky bar                                                        |
| `useLibraryTree` (new)                    | `src/features/library-tree/`             | the read, the per-entry memory, the files reads, the writes                                                        |
| `libraryTreeView` (new)                   | `src/features/library-tree/`             | pure: filter, rows, counts, summary, ticks, bar words                                                              |
| `libraryTitleView`, dialogs (moved)       | `src/features/library-tree/`             | `deleteView`/`clearView` for one or several                                                                        |
| `useSettledText` (moved)                  | `src/hooks/`                             | unchanged                                                                                                          |
| `MaintainerLayout` (ch.)                  | `src/layouts/`                           | `backToTop` flag                                                                                                   |
| `ManageLibrary` (ch.)                     | `src/features/manage-library/`           | header + `<LibraryTree mode="manage">`                                                                             |
| `LibraryFolders`, `ExportModal` (ch.)     | `src/features/import-export/`            | the peek; _What to export_                                                                                         |
| `EnrichmentSetup`, `enrichmentView` (ch.) | `src/features/enrichment/`               | _Pick titles_; _Sync N titles_; _Back to Manage library_                                                           |
| `enrichPath` (ch.)                        | `src/utils/enrichPath/`                  | `picked`, `from`                                                                                                   |

## Implementation Plan

1. **The tree on Manage library, read-only.** Phase 1 carries the prototype as
   amended; `GET /api/library-tree`; `Checkbox`; the organism in `manage`
   with the toolbar, roots, Title folders, paging and keyboard, the memory per
   history entry; the tabs and `TitleRow` retire.
2. **Files.** The files read; Title and Season folders open onto their rows.
3. **Manage.** The ⋯ menu, Select, the bulk bar, the bulk writes, the
   dialogs moved and made plural; one-title Sync's _Back to Manage library_;
   `BackToTop` on the page.
4. **Pick and peek.** Library folders' peek; Sync's _Pick titles_ and
   `picked`, seeded from Manage library's bulk Sync; Export's _What to
   export_ and its pick.
5. **Walk it at scale.** A seeded household of 10,000 titles over 20 folders:
   the read's time and size, the first draw, a filter, a tick of a 500-title
   folder; the `libraryTree` spec; the walk through every Back of the
   handoff's navigation table.

## Trade-offs

- **Easier:** a title among thousands is a folder and a search away; one tick
  of a folder picks what a Sync, an Export, a Clear or a Delete acts on; the
  tree reads what the database holds, so a sleeping drive never stalls it.
- **Harder:** the whole library crosses the loopback on each visit, measured
  in phase 5 rather than designed away; the per-entry memory is one more
  module-level map; four hosts share one organism, so a change to it is
  walked four times.
- **Kept as is:** Browse, the Genre page and Search; the detail pages' own
  Delete; the single `DELETE` routes; the Import and Enrichment reviews.
- **Out of scope:** a disk listing of what FamilyFlix doesn't hold; grouping
  the reviews by folder; a per-folder Scan; a Rating filter; Back to top on
  other Maintainer pages; a virtual list.
