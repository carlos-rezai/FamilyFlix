# Refactor plan: Playlists, one rule for what both build targets work out of a playlist, one owner for edits saved in turn, one pair of Neighbours in the player, the body readers proven one by one, and the docs that close step 71

> Source initiative: `playlists`, issue 835 (step 71).
> Shipped by issues 836 (the prototype amended), 837 (make one), 838 (find
> one, start there), 839 to 841 (the **Playlist button**, the page and card),
> 842 and 843 (the queue, Play, one title into the next), 844 and 845 (the
> **Playlist cursor**), 846 (**Loop**), 847 (move, remove, Undo), 848 and 849
> (rename, delete), 850 and 851 (the **Add titles dialog**), 852 and 853 (the
> **Continue card**) and 854 (the reset and the walk), `c8999461` to
> `ca18d271`.
> Design log: `docs/design-logs/89-playlists.md`.
> PRD: `docs/PRDs/89-playlists.md` (835). Plan:
> `docs/PRDs/89-playlists-plan.md`.
> This is the initiative's closing round. It ticks **Playlists** and closes 835. Filed as issue ISSUE*NUMBER.
> Planned alone, on the maintainer's standing instruction: \_keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture.* The maintainer approved every recommendation in advance.

## Problem Statement

`playlists` shipped every phase of its plan. At `ca18d271` the suite is 15638
passing tests across 1137 files, one of which failed under load and passes
alone (_Further Notes_), with one more skipped. `tsc -b --force` is clean.

Read against log 89, its siblings and the house's rules, the behaviour is what
was decided, but for two defects the walk already filed (858 and 859, _Out of
Scope_). The build left seven things a later session would trip over.

### 1. The server and the client work out the same things apart

- **Which entry the cursor is on** is matched by item key and **Episode** once
  in the playlists slice, for the **Continue card**, and once in
  `playlistCurrent`, for the **Playlist page**. If they came to disagree, the
  card and the page would name different titles.
- **How long a playlist is**, its known runtimes added up or nothing when none
  is known, is written in the slice and again in `withPlaylistItems`.
- **A to Z as the stored lists have it** (ASCII letters folded, SQLite's
  `NOCASE`) is `byTitle` in the media domain's tree and again in
  `addableTitle`.
- **_Resume_ or _Up next_** is decided in `playlistCurrent` and in
  `playlistContinueView`, in two features.
- **25, then 50 more** is declared in `useAddSearch` under a comment that says
  the numbers are the **Library tree**'s, which exports them.

### 2. Edits saved in turn are written twice

`usePlaylistDetail` and `usePlaylistPresses` each hold the same machine: the
edits waiting, a ref to what the server holds, a chain of saves, what is shown
worked out by laying the one over the other, and a refused edit put back by
being dropped. It is the most delicate thing in the feature, and has no suite
of its own.

`usePlaylistDetail` is also 298 lines, and its four edits of the list (a move,
a remove, an _Add_ toggle, a **Pick**) each write out the same save.

### 3. The name dialog's state is written twice

`useNewPlaylist` and `useRenamePlaylist` share all of it line for line: the
field, the sentence for a blank name, the guard while a save is out, the way
out. Only the save and the opening value differ. Their two calls to the wire
read a `409` in two identical blocks too.

### 4. The player still has two kinds of Neighbour

Log 89 Q18 decided that `Player` works out **one pair of Neighbours** and gives
it to **Up next** and to **Episode skip**. What shipped asks `queue === null`
separately for the previous title, the next title and the card's title; builds
the show's next **Neighbour** in the screen; and leaves `useEpisodeSkip` to
make its own handlers for the same episode. The `Neighbour` type lives in
`usePlaylistQueue`, so `useUpNext` and `UpNextCard` import from a hook they
have nothing to do with.

`PlayerControls` takes `inPlaylist` and `playlistLabel` as optional, where
every other thing it is told is required.

### 5. The body readers and the leftovers on the server

- **Five body readers have no suite**, the only folders in `routes/` without
  one. The 88 refactor settled that each route's body has its reader and each
  reader its suite.
- `isIsoStamp` is exported by the watch states' reader and imported by the
  playlist's. The non-empty id check is written twice, and so is reading
  `value` off a body.
- `library/index.ts` exports `PlaylistMaking`, which nothing imports.

### 6. The molecules' styling is pasted

- A menu hung 6px under its button at a minimum width is five copies, three of
  them this build's. The ⋯ that stays filled while its menu is open is three
  identical ones.
- The **Playlist card**'s _Delete_ is the **Continue card**'s _Remove_, copied:
  the button's styling, the corner the **Playlist tag** stands in, and the
  handler that keeps a held Enter from pressing the next card's.
- `ContinueCardMovie` says a card is a playlist's with two optional fields,
  `playlist` and `collage`, so a playlist's card without a collage can be
  written, and the card has a fallback for it.

### 7. The suites, the prose and the documents

- Log 89 Q59 promised a suite for `usePlaylistQueue`. Its rules are proven only
  through the whole player, in a suite of 1928 lines.
- `playlistCard`, `playlistCurrent`, `playlistItemRow`, `playlistNotice` and
  `deletedPlaylistState` have no suite. Nor do the feature's `api`,
  `savePlaylistCursor` in the player's, or `savePlaylistContinueRemoved` in the
  library's, where their siblings do.
- `routes.playlists.test.ts` is 1790 lines, routes and reads together.
- Six suites the build added carry no `89, Playlists` header.
- `playlistItemKey` is missing from the utils barrel, so eight client files
  import it by path beside siblings that come from the barrel.
- Some fifteen docblocks were edited without being rewrapped, two lines the
  build wrote carry an em dash, and `useMarkUndo` and `refusalSentence` don't
  know of the callers they gained.
- The glossary still says **Episode skip** is absent for a **Movie**, that the
  **Up next card** names a **Neighbour episode**, and that `useMarkUndo` is for
  a mark or a movie's check.
- The release checklist has no _Playlists_ step, and the feature checklist's
  row and step 71 read 🚧.

The README and CLAUDE.md do not change. The build's journal entry is written.

### Considered and kept

- **`usePlaylistQueue`'s own match.** It compares the title playing too, not
  only the item key: an address can name a film's item over another film's
  route, and the cursor's rule would call that a match.
- **`usePlaylistQueue` as one hook.** Its visit, its read and its writes are one
  rule about one stay in the player. It gets a suite, not a split.
- **`createPlaylists` as one slice.** It is one table and its list. Its claims
  are proven over a real `:memory:` library by the route suites and
  `playlists.continue`, so the `playlists.test.ts` log 89 named would only
  repeat them.
- **The page suites on `PlaylistPage`.** They cover the organism, its hooks and
  its dialog through the route the family uses. Each keeps its own harness, as
  the route suites do.
- **`PlaylistAddList`'s words**, the library's own: a feature doesn't import
  another's sentences.
- **`usePlaylistGrid` outside the edits saved in turn.** It redraws from a read
  and shows nothing early, so it shares no rule with the other two.
- **The name search**, one line on the tab and one in the slice, each beside
  the list it narrows.
- **`onPreviousEpisode`, `onNextEpisode` and `hasEpisodeSkip`.** **Episode
  skip** is still the pair's name in the glossary, in a playlist too.
- **The two empty faces.** They are drawn at different sizes.

## Solution

One round in seven groups, each leaving the suite green and the typecheck
clean:

1. **One rule for both build targets**, in `src/utils/`.
2. **One owner for edits saved in turn**, one for the name dialog.
3. **One pair of Neighbours** in the player.
4. **The body readers**, each with its suite.
5. **The molecules' shared styling.**
6. **The suites and the prose.**
7. **The documents** that close step 71.

Nothing a household sees changes.

## Commits

Every commit is titled `<type>: [playlists] issue #860 <description>`.
Each runs the suites of the units it touches; each group ends on the full
suite and `tsc -b --force`. A RED suite is written only when its GREEN is the
next commit.

### Group 1: one rule for both build targets

1. **`test:` RED, where the cursor is.** A suite for `queueIndexOf` in
   `src/utils/`: the index of the entry a **Playlist cursor** is on; `-1` for no
   cursor, for one whose item has left and for an episode no longer there; and
   the right one of two when a **Series** and its **Season** both hold the
   episode.
2. **`refactor:` GREEN, both readers on it.** The slice's Continue entry and
   `playlistCurrent` call it. It stands on `playlistCursorOf`, which keeps its
   other callers.
3. **`test:` RED, a playlist's length.** A suite for `totalRuntime`: known
   minutes added up, unknown ones passed over, `null` for none known and for
   an empty list.
4. **`refactor:` GREEN.** The slice and `withPlaylistItems` call it, and both
   copies go.
5. **`test:` RED, A to Z.** A suite for `compareTitles`: ASCII letters folded,
   an accented letter left where `NOCASE` leaves it, equal titles `0`.
6. **`refactor:` GREEN.** The media domain's `byTitle` and `addableTitle`'s
   `folded` go, and both sort with it.
7. **`test:` RED, _Resume_ or _Up next_.** A suite for `queueEntryWord`: an
   entry with a **Resume position** and one without.
8. **`refactor:` GREEN.** `playlistCurrent` and `playlistContinueView` call it.
   Their words don't change.
9. **`refactor:` the barrel and the numbers.** `playlistItemKey` joins the
   utils barrel, beside the four units above; client files import them all from
   there, and the server goes on importing by path. `useAddSearch` reads the
   **Library tree**'s two page sizes from the tree's view.

### Group 2: one owner for edits saved in turn

10. **`test:` RED, edits saved in turn.** A suite for `useOrderedEdits` in the
    playlists feature, over a held save. An edit shows at once; the second
    waits for the first; each is saved over what is stored by then; a refused
    one is dropped, and those after it still apply; an edit run before anything
    is read is dropped; something stored by another way while a save is out is
    not lost when it lands; after `close`, an edit waiting is dropped; the saves
    go on after the unmount; `run` answers once its edit is saved or dropped.
11. **`refactor:` GREEN, the Playlist page uses it.** The hook takes the load's
    `data` and `setData`, and answers what is shown, `run` and `close`. An edit
    is what it makes of the list, and a save that answers how to write what
    came back. `usePlaylistDetail` loses its machine; a delete closes it. The
    page's suites pass unchanged.
12. **`refactor:` the Playlist button uses it.** `usePlaylistPresses` runs its
    edits over the whole list of playlists, each touching the one it names. A
    playlist just made goes on being listed beside a save still out. The three
    pages' playlist suites pass unchanged.
13. **`refactor:` one edit of the items.** In `usePlaylistDetail` a single inner
    function takes what the edit does to the list and, for the two that offer
    _Undo_, what the notice says. A move, a remove, a toggle and a Pick become
    one call each. A Pick that added nothing still offers nothing.
14. **`test:` RED, the name dialog.** A suite for `usePlaylistName`: it opens
    on the name given, or empty; a blank name is refused in the drawn sentence
    without a save; the name is saved trimmed; typing clears the sentence; a
    refusal is said and the dialog stays; while a save is out a second accept
    and a way out do nothing; a stored name closes it.
15. **`refactor:` GREEN, both dialogs on it.** `useNewPlaylist` and
    `useRenamePlaylist` keep their names and results, and hold only their own
    save, their own words and the mode. The dialog still closes before
    `onMade` is told.
16. **`test:` the feature's wire.** A suite for the playlists `api`: each call's
    method, address, body and answer; an id with a `/` in it encoded; a `409`
    with a sentence resolving as a refusal, one without rejecting; any other
    refusal rejecting. Cases for `savePlaylistCursor` join the player's `api`
    suite, `keepalive` included, and for `savePlaylistContinueRemoved` the
    library's.
17. **`refactor:` one reading of a name refused.** Making and renaming share one
    private call that posts a body and answers the response, or the route's
    sentence on a `409`. Commit 16's suite passes unchanged.

### Group 3: one pair of Neighbours

18. **`refactor:` `Neighbour` has a home.** A `neighbour` unit in the player
    feature holds the type and the two ways to draw one: from an episode of the
    show, and from an entry of the **Playlist queue**. They move out of `Player`
    and `usePlaylistQueue` with their words, and get a suite: an episode's tag,
    title and **Still**; a queue's episode under its series' title; a film's
    _Movie_ and its backdrop.
19. **`test:` RED, Episode skip answers Neighbours.** `useEpisodeSkip`'s suite
    asks for `previous` and `next` as **Neighbours**, moved by their `play`, in
    place of two handlers: `null` where there is nowhere to go, `next`
    `undefined` until the read lands, and neither for a film by itself. Every
    claim it holds today stays.
20. **`refactor:` GREEN, the player asks once.** `Player` takes the queue's pair
    in a playlist and the show's otherwise, in one place, and hands it to
    `useUpNext`, the skip buttons and the keys. `nextInShow` goes. The player's
    suites pass unchanged.
21. **`refactor:` the controls are told.** `PlayerControls`' `inPlaylist` and
    `playlistLabel` become required, as their neighbours are. Its suite's
    default props gain the two.

### Group 4: the body readers

22. **`test:` the five readers.** A suite each for `playlistBody`,
    `playlistItemsBody`, `playlistNameBody`, `playlistCursorBody` and
    `wholePlaylistBody`: a good body read with its known fields only; each
    refusal in its sentence; an item named twice; Season 0 taken and a negative
    or broken season refused; a cursor of `null`; a stamp that isn't
    `toISOString`'s. What a route does with them stays the route suites'.
23. **`refactor:` the guards they share.** `isIsoStamp` moves to a folder of its
    own in `routes/` with a suite, imported by both readers of it. A second
    unit, `bodyValue`, answers `value` off an unknown body, for the name's
    reader and the cursor's; a third, `isId`, is the non-empty string both ask
    for. Commit 22's suites and `watchStatesBody`'s pass unchanged.
24. **`refactor:` the unused export goes.** `PlaylistMaking` leaves
    `library/index.ts`' exports.

### Group 5: the molecules' shared styling

25. **`refactor:` one hung menu.** A flat `hungMenu.styles.ts` in `components/`,
    `fileRow.styles.ts`' precedent, holds the panel's drop at a given minimum
    width and the ⋯ that stays filled while open. The **Playlist button**, the
    playlist's row, the **Playlist page**, the **Episode menu** and the
    **Watched menu** take them, each keeping its width and its `flex`.
26. **`test:` RED, a held key.** A suite for `stopHeldKey` in `src/utils/`,
    beside `stopActivationKey`: Enter and Space don't reach the card; a repeat
    of Enter does nothing more; its first press does; any other key passes.
27. **`refactor:` GREEN, one corner for two cards.** Both cards' key handlers
    are it. A flat `cardCorner.styles.ts` holds the tag's corner and the round
    button at the top right that turns danger. _Remove_ and _Delete_ keep their
    names, labels and icons. Both cards' suites pass unchanged.
28. **`refactor:` a playlist's card is one fact.** `ContinueCardMovie` keeps
    `collage` alone, given only for a playlist, and the tag follows it. The
    fallback goes. Suites that set `playlist: true` drop the field.

### Group 6: the suites and the prose

29. **`test:` the pure units.** A suite each for `playlistCard`,
    `playlistCurrent`, `playlistItemRow`, `playlistNotice` and
    `deletedPlaylistState`: the words of log 89 Q28, Q31 and Q44, facts not
    known left out of a line, and a location's state that isn't one read as
    none.
30. **`test:` the Playlist queue in the player.** The suite log 89 Q59 named,
    for `usePlaylistQueue`: the Neighbours and the wrap on **Loop**, one title on
    Loop saying `fromStart`, the cursor written on the first **Watch tick**, on
    a move, and at the finish, a move deciding it, a tick stored before the read
    lands, and a playlist that is gone or no longer holds the item. It makes no
    claim about leaving before the read lands, which is 858's to change.
31. **`test:` the reads in a suite of their own.** From `routes.playlists.test.ts`
    the blocks about what the reads answer (length, collage, rows, a show's
    items, a season left empty, the queue) go to `routes.playlistReads.test.ts`,
    with the harness each route suite carries. Cases are moved, not edited.
32. **`test:` the six headers.** `addableTitle`, `afterPress`,
    `movePlaylistItem`, `withAddedItems`, `withPlaylistItems` and
    `collageTiles` get `89, Playlists, Phase <n> (issue #<n>): …`. No claim
    changes.
33. **`refactor:` comments say what the code does.** The docblocks the build
    edited are rewrapped at 80 columns, `PlaylistDetail`'s, `usePlaylistDetail`'s
    and `AddToPlaylist`'s among them, in the suites and test builders too. The
    two lines with an em dash (`LibraryTabs`, `useWatchReporter`) lose it.
    `useMarkUndo` says it serves any edit of the thing on screen, a playlist's
    included, and `refusalSentence` names its fifth feature. No code moves.

### Group 7: the documents

34. **`docs:` the glossary and the release checklist.**
    - The glossary: **Episode skip** is drawn for a **Movie** in a playlist and
      walks the **Playlist queue** there; the **Up next card** names a
      **Neighbour**; **Neighbour** names its unit; **Playlist cursor** names
      `queueIndexOf`; **Undo notice** names `useMarkUndo` for a playlist's
      edits.
    - The release checklist's _Play_ section gains a _Playlists_ step, on the
      installed app with two films and a show of two seasons: make one from a
      film's page and _Open_ it; add a season from its page and the other film
      from _Add titles_, then a folder's titles; _Play_, _Next_ into the season,
      leave part-way, and the page says _Resume_ and which row it is on; the
      Continue card is first on both tabs, plays that episode, and is back once
      played again after a removal; the last title's end says _Finished_, and
      with **Loop** on it starts over; _Move up_, then _Remove from playlist_
      and _Undo_; rename to a name in use is refused in the dialog; delete from
      the page, and _Undo_ on the tab brings it back with its place; the titles
      and their files are all still there; Previous and Next are off at the ends
      without Loop.
35. **`docs:` step 71 is done.** The feature checklist's row and step 71 read
    ✅, the step's words kept. The journal gains this round's entry: counts
    before and after, what each commit changed, what was kept, and that 855 to
    859 stay open. `npm run e2e` green. The commit's body closes 835 and this
    plan's issue, and lists the five by bare number.

## Decision Document

- **What both build targets work out of a playlist lives once, in
  `src/utils/`**, pure: where the cursor is, how long it is, and the order of
  titles. The server imports them by path, as it does `playlistItemKey` and
  `nextEpisodeOf`.
- **`useOrderedEdits` owns edits saved in turn**, in the playlists feature,
  since both its callers are there; it moves to `src/hooks/` when a second
  feature needs it. It stays apart from `useOptimisticEdit`, whose saves don't
  wait for one another.
- **It is told what to write, not handed a new whole.** A save answers a change
  to what is stored by then, so a playlist made while it was out isn't lost.
- **`useMarkUndo` still owns "only the latest edit can be undone"**, and the
  edits' owner knows nothing of notices.
- **`usePlaylistName` owns the name dialog's state**; its two callers own their
  save and their words.
- **`Player` picks one pair of Neighbours, once.** `useEpisodeSkip` answers the
  show's pair, `usePlaylistQueue` the queue's, in the same type from the same
  unit. This is log 89 Q18 as decided.
- **Each body reader has its suite**, and a guard two readers share is a unit
  of `routes/`, not one reader's export.
- **Styling two molecules share is a flat file in `components/`** that neither
  owns.
- **No route, wire shape, status code, sentence, schema, setting, dependency or
  prototype changes.**

## Testing Decisions

- A good test checks behaviour seen from outside: what is drawn, what is sent
  and in what order, what a body is refused for. It does not check which hook
  or helper did it.
- Commits 1, 3, 5, 7, 10, 14, 19 and 26 are the REDs; the next commit turns each
  green. Commits 16, 22, 29 and 30 prove what already works, so they are green
  when written; 16 and 22 come before the refactor they guard.
- The safety net exists already: the six `PlaylistPage` suites, the playlist
  suites of the Movie, Series and Season pages, `PlaylistGrid`'s two, the
  player's, `LibraryBody.continuePlaylists`, the route suites,
  `playlists.continue`, and the `playlists` end-to-end spec.
- **No claim is removed.** The count is measured against 15638 passing tests.
- Prior art: `nextEpisodeOf.test.ts` for a util both targets read;
  `useMarkUndo.test.tsx` for a hook's suite; `watchMarksBody.test.ts` for the
  readers'; `routes.watchMarks.test.ts` for blocks moved out of a long route
  suite; the library's `api.test.ts` for the wire's.
- Each group ends on the full suite and `tsc -b --force`. A lone failure under
  load in a suite the journal names is rerun alone before it is believed.
  `npm run e2e` runs at the end of group 3, which is the player's, and at
  commit 35.

## Out of Scope

- **858 and 859**, this initiative's two open defects: a place not saved when
  the player is left before its read of the playlist lands, and the Playlist
  page's backdrop drawn before it is decoded. Each changes behaviour, so each
  is a `fix:` with its own RED test, as plan 75 split 713 out.
- **855, 856 and 857**, found on the same walk and older than playlists.
- **`BodyRead` living in `enrichmentBody/`**, imported from there by every body
  reader: older, and a move of its own.
- **The twelve routes that take `{ value: boolean }`** and check it inline, the
  playlist's two among them.
- **`#1a1109`**, the ink on `accent`, still a literal.
- **The other em dashes and long lines** in the touched files.
- Shuffle, drag, single episodes, Loop per item, adding from a poster card, a
  season picker in the dialog, playlists per person (log 89's _Out of scope_).

## Further Notes

- **Commits 11, 12 and 20 carry the risk.** If a page's or the player's suite
  needs more than a rename to pass, stop and report rather than edit the claim.
- 858 and 859 can be fixed before or after this round. If 858 goes first, commit
  30 takes in its new claim.
- **`MovieDetail.warm` failed once** in the full run this plan was measured on
  (_draws the gradient alone until the backdrop is decoded_), and passed three
  times out of three alone. The journal already names it as a load flake.
- The release checklist's new step is the next release's to run.
- This plan files nothing else.
