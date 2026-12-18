# Refactor plan: Library tree, the house's imports and spelling, one Pick vocabulary, one count, one Delete over the Pick's route, one Pick body reader, one title Delete, and the docs that close step 67

> Source initiative: `library-tree`, issue 793 (step 67).
> Shipped by issues 794 to 802 under `issue-loop`, `549ff0da` to
> `1fa38ab8`, then the peek fix (`18e22ea7`), the `libraryTree` spec and
> the walk at scale (803, `f6ff6ed2`).
> Design log: `docs/design-logs/85-library-tree.md`.
> PRD: `docs/PRDs/85-library-tree.md` (793). Plan:
> `docs/PRDs/85-library-tree-plan.md`.
> This is the initiative's closing round. It ticks **Library tree** and
> closes 793. Filed as issue 804.

## Problem Statement

`library-tree` shipped every phase of its plan. Manage library is the
**Library tree** in `manage` mode, Library folders peeks at it, Sync picks
from it (_Pick titles_) and so does Export (_Choose titles…_). 14262 tests
pass, `tsc -b --force` is clean, and `npm run e2e` passes its three specs.
The walk at 10,000 titles found no stall.

Read against its siblings and the house's rules, the build left these
things for a later session to trip over.

### 1. The feature imports itself by its absolute path

`TreeRow` and its styles reach `libraryTitleView` as
`@/features/library-tree/...`, while every other unit of the feature, and
every other feature, reaches its own units relatively. The absolute path is
for another feature's units.

### 2. The suite headers and the new prose

- **About thirty suite headers** put an em dash after `85` and quote the
  phase's name (`Phase 6: "Select and the Bulk bar" (issue #799).`), the
  form the 84 refactor retired. The house's form is `// 85, Library tree, Phase <n> (issue #<n>): …`.
- **Docblocks the build left ragged**: text spliced into an existing
  docblock without a rewrap (`ExportModal`, `useExport`, `EnrichmentSetup`,
  `enrichmentBody`, `enrichPath`, `TreeRow`, `ClearDialog`,
  `DeleteTitleDialog`), several overrunning 80 columns. `enrichPath`'s still
  says "Five callers name it", which was out of date before this build.
- New prose in shipping code carries em dashes.

### 3. Three spellings of a count

`libraryTreeView` has a `counted` that prints `1,439 titles`;
`libraryTitleView` has a `counted` that prints `1439 titles`; `LibraryTree`
has its own `named`; `ExportModal` has `titleLabel` (no separators) and
`enrichmentView` has `titles` (separators). So the tree's summary reads
_10,000 titles_ while its own kind pill reads _All 10000_ (the journal's
first follow-up), its chips likewise, and _Show 50 more_'s _N left_ prints
raw.

### 4. The Pick has no home

A **Pick** is shared by four features, but its vocabulary lives in the
tree's view and is copied around it:

- `NO_PICK` is declared three times: `libraryTreeView`, `EnrichmentFlow` and
  `useExport`.
- `pick.movieIds.length + pick.seriesIds.length` is written in
  `EnrichmentSetup` and in `ExportModal`.
- `EnrichmentFlow` has a private `pickIn` guard reading a Pick off location
  state; the server reads a Pick body three other ways (item 7).
- `ManageLibrary` imports `pickOf` out of the tree's view.

CLAUDE.md's rule is that a helper two features need moves up; a pure one
goes to `src/utils/`, which the server already imports.

### 5. The tree's own names

- **`libraryTreeView` is 682 lines** over five concerns, against a house
  ceiling near 230. Two of them have other homes: the Pick arithmetic
  (item 4), and the arrow-key moves, whose only caller is `useTreeFocus`.
- **The row type and the row component share a name**: `TreeRow` is both
  the view's union and the component, so `LibraryTree` imports the type as
  `TreeRowView` and `TreeRow` imports it as `Row`, and spells the title
  kind as `Extract<Row, { kind: 'title' }>` where `TitleTreeRow` is
  exported beside it.
- **`titleRowView` and `TitleRowView` name a retired term**: the glossary
  retired the **Title row** in log 85; the words are a **Title folder**
  row's now.
- **`titlePaths` answers three paths and one is read**: `ManageLibrary`
  reads `.edit` and builds its own Sync path (with `from: 'manage'`, which
  `.sync` lacks), and `LibraryFolders` builds the page path with its own
  ternary, which is `.page`.
- **`useLibraryTree` holds the Tree memory's store** (the module map, the
  `useTreeMemory` hook) inside its own file, at about 490 lines. A hook is a
  unit and gets its folder.

### 6. One title's Delete goes another way

Log 85 Q21: "The tree sends one title through them too." Clear does: one
title's Clear is a one-title Pick over `POST /api/library-tree/clear-details`.
Delete does not: one title's Delete calls `DELETE /api/movies|series/:id`
and filters the tree locally, so the hook carries `deleteTitle` beside
`deleteTitles`, and the organism carries an `Asked.bulk` flag only to tell
them apart.

### 7. The server reads a Pick three ways and deletes a title three times

- **The Pick body**: `exportBody` has a private strict `pickBody` (a `400`
  for a malformed or empty Pick); `enrichmentBody` checks its flat id lists
  inline; the two bulk routes call `readPick`, a function at the foot of the
  router that reads a malformed body as an empty Pick and answers `200`.
  Every other body in the router is read by a `*Body` unit that answers
  `400`.
- **The delete steps** (record the **Left-out videos**, take the Media
  folder's place, delete the row, then remove the folder, best-effort) are
  written in `DELETE /movies/:id`, in `DELETE /series/:id` and in
  `deletePickedTitles`.
- **The Export's Pick filter** is written in the route, against "routes:
  HTTP only".
- **`titleFiles` is `async`** though its docblock says it reads no
  directory, and it awaits nothing.

### 8. The focus refs

`useTreeFocus`'s `register(key)` returns a new ref callback each render, so
React lets go of and takes every row's element on every render (the
journal's third follow-up).

### 9. The documents

The refactor has no journal entry, step 67 and its checklist row read 🚧,
and the glossary's **Library title** still says it is read by
`GET /api/library-titles`.

### Considered and kept

- **One read of the whole library.** The walk measured it at 211 to 325ms
  for 4.11 MB; nothing to design away.
- **`UNSAFE_NavigationContext` in the Tree memory.** Keying the memory by
  router keeps two `MemoryRouter`s (two suites, two tests) from sharing
  entries. It moves with the hook (item 5) and keeps its reason in its
  docblock.
- **The organism's and the row's inner components** (`TitlesClear`,
  `TitlesDelete`, `TitleMenuSlot`, `TitleBody`). `MovieRows`,
  `SeasonEpisodes` and `FolderShapes` are the precedent for a private
  helper component beside its only user.
- **`deleteFactsOf` reading the whole tree for one title.** It read the
  whole `libraryTitleList` before; the cost is unchanged.
- **No refusal of a bulk write while an Import or Sync runs.** Log 85's
  decision. No test is added: the routes read no run state, so a test would
  pin the absence of a dependency.
- **#802's "search takes its own line" test**, which passed before its
  code. It pins the wrap the 600px dialog needs; harmless, kept.
- **`BodyRead` declared in `enrichmentBody`** and imported by `exportBody`:
  older than this initiative.

## Solution

The feature reaches its own units relatively; the suite headers and the new
docblocks read the house's way. One util spells a count, so the pill, the
chips and the summary agree. One util holds the Pick: nothing picked, the
Pick of some titles, its size, whether a title is in it, a tick, and the
guard that reads one off an unknown value, which the server's one Pick body
reader is built on too. The tree's view sheds the Pick and the keys; its row
type, its title words and its paths take the names the glossary uses; the
Tree memory gets its folder; the focus refs hold still. One title's Delete
goes over the Pick's route as its Clear does. On the server, one unit
deletes a title for both single routes and the bulk one, the bulk routes
refuse a body that is not a Pick, and the Export's titles come from its
domain. The journal records the refactor and step 67 is ticked.

What the household sees changes in one way: counts of 1,000 and over print
their separators everywhere the tree and its hosts count titles.

## Commits

1. **The feature's own imports.** `TreeRow` and its styles import
   `libraryTitleView` relatively. No behaviour changes.
2. **The suite headers.** Every 85 header reads
   `// 85, Library tree, Phase <n> (issue #<n>): …`; the fix block
   `// 85, Library tree, issue #<n>: …` (it was no phase of the plan). The
   prose after the colon is kept, its em dashes rewritten.
3. **The new prose rewrapped.** The ragged docblocks of item 2 are rewrapped
   to 80 columns; their em dashes become commas, colons or parentheses;
   `enrichPath`'s caller count is made true. No code changes.
4. **RED: one spelling of a count.** A suite for a `spellCount` util:
   `1 title`, `2 titles`, `1,439 titles`, `0 titles`, and a word whose
   plural is itself (`1 series`, `6 series`). `test:` commit.
5. **GREEN: `spellCount`.** The util, in the barrel, docblocked.
6. **RED: the toolbar's labels.** A `libraryTreeView` case for a pure
   `toolbarLabels(counts)`: the kind pill's three labels and the two chips',
   _All 10,000_, _Movies 9,000_, _No details 1,250_; and a `treeRows` case
   for _Show 50 more_ over 1,450 left reading _1,450 left_. `test:` commit.
7. **GREEN: every count through `spellCount`.** `libraryTreeView`'s and
   `libraryTitleView`'s `counted`, `LibraryTree`'s `named`, `ExportModal`'s
   `titleLabel` and `enrichmentView`'s `titles` go; `TreeToolbar` reads
   `toolbarLabels`. Full suite green. The handoff's
   `feat.LibraryTree.dc.html` prints the pill's and chips' counts with
   separators, as its summary does.
8. **RED: the Pick's home.** A suite for a `titlePick` util: `NO_PICK`;
   `pickOf` titles split by table; `pickSize`; `isPicked` by table;
   `tickTitle` in and out; `pickedTitles` in the tree's order;
   `parseTitlePick` of an unknown value (two lists of non-empty ids, else
   `null`; anything beyond the two lists left behind). The moved functions'
   cases come from `libraryTreeView`'s pick suite. `test:` commit.
9. **GREEN: `titlePick`.** The util, in the barrel. `libraryTreeView`'s
   `NO_PICK`, `isPicked`, `pickOf`, `tickTitle` and `pickedTitles` move
   there; its pick suite keeps the folder ticks, `rowTicks` and the Bulk
   bar's words. Full suite green.
10. **The hosts read the Pick through it.** `EnrichmentFlow`'s `NO_PICK`,
    `isIdList` and `pickIn` go for `parseTitlePick(state) ?? NO_PICK`;
    `useExport`'s `NO_PICK` goes; `EnrichmentSetup` and `ExportModal` count
    with `pickSize`; `ManageLibrary` takes `pickOf` from the utils.
11. **The keys their own unit.** `treeKeyMove`, `TreeKeyMove` and
    `takesFocus` move out of `libraryTreeView` into a `treeKeyMove` unit
    beside `useTreeFocus`, its one caller; `libraryTreeView`'s keys suite
    moves with them, renamed. Nothing else imports them.
12. **The row type's name.** The view's union `TreeRow` becomes
    `TreeRowView`, so neither importer renames it; `TreeRow`'s
    `Extract<Row, { kind: 'title' }>` reads `TitleTreeRow`.
13. **The Title folder's words.** `titleRowView` and `TitleRowView` become
    `titleFolderView` and `TitleFolderView`, their docblocks naming the
    **Title folder** row, not the retired **Title row**.
14. **RED: the tree's paths.** `libraryTitleView`'s `titlePaths` cases:
    `sync` carries `from=manage` (Started on arrival), `page` and `edit` as
    today. `test:` commit.
15. **GREEN: the tree's paths.** `titlePaths.sync` is the Sync from the
    tree; `ManageLibrary`'s own `sync` builder goes for it, and
    `LibraryFolders`' page ternary goes for `.page`.
16. **The Tree memory its own unit.** The module map and `useTreeMemory`
    leave `useLibraryTree` for their folder in the feature, with the
    `TreeMemory` type and its clean value, docblocked with why the map is
    keyed by router. Proved by `LibraryTree`'s memory suite, unchanged.
17. **RED: steady focus refs.** A `useTreeFocus` suite: `register(key)`
    answers the same callback across renders, and a row let go then drawn
    again is focused by the keys. `test:` commit.
18. **GREEN: steady focus refs.** `register` keeps one callback per key.
19. **RED: one title's Delete over the Pick's route.** `LibraryTree`'s menu
    suite: one title's _Delete…_ confirmed posts the one-title Pick to
    `POST /api/library-tree/delete` and redraws from its answer; its notice
    and failure line unchanged. `test:` commit.
20. **GREEN: one Delete path.** `useLibraryTree` loses `deleteTitle` and
    its `deleteMovie`/`deleteSeries` imports; `LibraryTree` loses `Asked`
    and its `bulk` flag, holding the titles each dialog is open over. Both
    dialogs now go one way.
21. **RED: one Pick body reader.** A suite for a `pickBody` route unit over
    `parseTitlePick`: a Pick passes; a non-object, a missing or non-list
    `movieIds` or `seriesIds`, or a non-string or empty id is refused with
    _A pick names its movies and series_; two empty lists with _A pick
    names a title_. `test:` commit.
22. **GREEN: `pickBody`.** The unit; `exportBody`'s private `pickBody`
    goes for it. `exportBody`'s suites unchanged.
23. **RED: the bulk routes refuse a body that isn't a Pick.**
    `routes.deletePicked` and `routes.clearDetails`: a malformed body and an
    empty Pick each answer `400 { error }` and touch nothing; their headers'
    "an id list that isn't one reads empty" goes. `test:` commit.
24. **GREEN: the bulk routes read through `pickBody`.** `readPick` goes.
25. **`enrichmentBody` reads its ids through `parseTitlePick`.** Its own
    sentences and their order are kept; its suites unchanged.
26. **RED: one title Delete.** A suite for a `deleteTitle` media unit over a
    `:memory:` library and a sandboxed media root: a copied title's row and
    Media folder go; a linked title's videos stay, recorded as **Left-out
    videos**; a folder that can't be removed leaves the row gone all the
    same; an id the kind does not hold does nothing and says so. `test:`
    commit.
27. **GREEN: `deleteTitle`.** The unit; `DELETE /movies/:id`,
    `DELETE /series/:id` and `deletePickedTitles` call it. The routes keep
    their `404` and `204`; their comments keep the why and point at the
    unit.
28. **RED: the Export's titles.** A suite for an import-export unit that
    answers the films A to Z and the series' details an Export writes: the
    whole library without a Pick, only the Pick's titles with one, an id
    the library does not hold left out. `test:` commit.
29. **GREEN: the Export's titles out of the route.** `POST /api/export`
    calls the unit; `routes.exportPick` unchanged.
30. **`titleFiles` synchronous.** It answers its value, not a promise; its
    route and suite follow.
31. **The documents.** The dev journal gains _Library tree, the refactor_ in
    the house's form (what each commit changed, the counts at both ends,
    what was kept). The glossary's **Library title** gains its log 85 row
    (the wire shape of a Title folder row, read by `GET /api/library-tree`)
    and **Pick** names the `titlePick` util. Step 67 and its checklist row
    tick ✅. `npm run e2e` green. 793 closes.

## Decision Document

- **Counts are spelled once**, by a `spellCount(count, word, plural?)`
  util, with `en-US` separators. The tree's pill and chips print them,
  departing from the prototype's raw counts; the handoff is amended to
  match its own summary.
- **The Pick's vocabulary is a util**, `titlePick`: `NO_PICK`, `pickOf`,
  `pickSize`, `isPicked`, `tickTitle`, `pickedTitles` and `parseTitlePick`.
  The folder ticks stay in `libraryTreeView`, because they read the filter.
  The server builds on `parseTitlePick` too.
- **`libraryTreeView` keeps the view**: the filter, counts, summary,
  toolbar labels, rows, ticks and Bulk bar words. The arrow keys are a
  `treeKeyMove` unit in the feature.
- **Names follow the glossary**: the row union is `TreeRowView`; a Title
  folder row's words are `titleFolderView`. `libraryTitleView` keeps its
  name: it still holds the dialogs' words over **Library titles**.
- **`titlePaths` is where the tree's presses go**: `edit` (the Movie form),
  `page` (the peek's press) and `sync` (Started on arrival,
  `from=manage`).
- **The Tree memory is a unit** in the feature, `useTreeMemory`, keyed by
  router and then by `location.key`.
- **One title's Delete is a one-title Pick**, as its Clear is (log 85
  Q21). `DELETE /api/movies|series/:id` stay for the detail pages.
- **The bulk routes refuse** a malformed body or an empty Pick with `400`,
  through the `pickBody` route unit, as `POST /api/export` does. No client
  sends either: the Bulk bar's buttons only show with a title picked.
- **One title is deleted by one media unit**, `deleteTitle(storage, media,
kind, id)`, used by both single routes and `deletePickedTitles`. **Row
  first, then bytes, best-effort** is stated there once.
- **The Export's titles are import-export's to choose**, Pick or not; the
  route parses, calls and responds.

## Testing Decisions

- A good test checks behaviour seen from outside: a util's answer, a
  route's status and body, the tree's rows and its wire calls, a hook's
  answers. It does not read source or count renders.
- Commits 1 to 3, 10 to 13 and 16 are covered by the existing suites; the
  full suite and `tsc -b --force` are green after each.
- Commits 4, 6, 8, 14, 17, 19, 21, 23, 26 and 28 start RED as `test:`
  commits; the next commit turns each green.
- The moved suites (the Pick cases, the keys) move with their units and
  keep their cases.
- `npm run e2e` runs at commit 31; nothing in between touches `e2e/`, and
  the `libraryTree` spec deletes nothing.
- Prior art: `enrichPath.test.ts` and `parseRatingBand.test.ts` for a pure
  util and its parse; `exportBody.pick.test.ts` for a body reader;
  `deletePickedTitles.test.ts` for a media unit over `:memory:` and a
  sandboxed root; `LibraryTree.menu.test.tsx` for the organism's wire.

## Out of Scope

- The other private count helpers (`seriesView`'s `plural`,
  `StorageSection`'s `titles`, `importView`'s `count`): older than this
  initiative; they move to `spellCount` when their features are next
  touched.
- Moving `BodyRead` out of `enrichmentBody`.
- Any change to the tree's look, its rows, its paging or its read.
- A refusal of a bulk write while an Import or Sync runs.
- A virtual list, paged reads, or anything else the walk did not ask for.

## Further Notes

- The pill's separators depart from the 1:1 prototype. The journal raised
  it, the maintainer approved it with this plan, and commit 7 amends the
  handoff so the prototype and the code agree again.
- Commit 23 changes the wire: a body that isn't a Pick was a `200` with the
  tree unchanged and is now a `400`. No client sends one.
- If moving the Pick out of `libraryTreeView` (commit 9) ripples past the
  feature, its hosts and their suites, stop and report rather than widen it.
