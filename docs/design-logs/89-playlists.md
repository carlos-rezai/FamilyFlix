# 89: Playlists

> **Initiative:** `playlists`
> **PRD:** not yet written; step 71 of the build order
> **Handoff:** `docs/handoff/handoff-playlists/README.md`; phase 1 carries its
> prototype into `docs/handoff/`, amended by this log, and `COMPONENT-SPEC.md`
> to it

This log is the `grill-me` session for **Playlists** (step 71), held against
the code as it stood on 2026-12-23 (`0a4def11`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the prototype be translated 1:1 while the
codebase stays consistent with its naming, code conventions, patterns and
architecture.

## Background

What exists, read off the code:

- **`LibraryTab` means two things.** It is the tab the home shows and, on the
  Genre page, the **Row view** and the genre lists, the kind of title. Every
  reader asks `=== 'series'` and takes anything else for Movies.
- **A season isn't stored.** It is `season_number` on `episodes`, so nothing can
  point at one with a foreign key.
- **The player is one route per title.** `/movie/:id/play` and
  `/episode/:id/play`; `PlayerScreen` outlives the `Player` it keys on
  `kind:id`, so a **Sideways move** keeps fullscreen and the audio and subtitle
  choices. `useUpNext` and `useEpisodeSkip` read `previous` and `next` off the
  episode's read.
- **`openAt`** starts a **Watched** title at 0 even when it holds a **Resume
  position** from a second viewing.
- **`useWatchReporter`** writes nothing under 5 seconds of movement, and leaving
  past 95% is finishing.
- **Four bodies** draw the **Continue Watching row**, from four payloads.
- **`Menu`, `CircleToggle`, `Modal`, `RowEditButton`, `BinIcon` and `PlusIcon`**
  exist. `useUndoNotice` takes its own notice off after 7s and on unmount.

Where the handoff and the code differ:

| The handoff says                                | The code holds                                                                         |
| ----------------------------------------------- | -------------------------------------------------------------------------------------- |
| the cursor is a playable key                    | an episode can be in a queue twice: in its series and in its season                    |
| the playlist keeps its own seconds              | the title already keeps a Resume position                                              |
| the end of a title moves to the next route      | with one title on Loop that is the same route, and the keyed `Player` wouldn't remount |
| leaving the player always opens the page        | one **Back rule**: a step back through history                                         |
| `mol.ActionMenu`, checkable                     | `Menu` and `MenuItem`; no checkable item yet                                           |
| `PATCH` for name and loop                       | **Single-signal writes**, `POST { value }`                                             |
| dialogs of 440px and 680px, a filled red button | `Modal` at 520px and 600px, the outlined `danger` **Button**                           |
| _5 h 10 min_                                    | _5h 10m_, on the Movie detail page                                                     |

## Problem

1. Nothing lines up an evening's viewing, and nothing remembers where the family
   was in it.
2. Translate the handoff 1:1 without a second menu, dialog, Back rule or resume
   position, and settle its 17 open questions.

## Questions and Answers

### What a playlist is

1. **What goes in one?** (handoff Q2, Q5) ✅ **Movies, whole series and single
   seasons, mixed**, as drawn. ❌ Single episodes: a season is the smallest
   thing the prototype adds.

2. **The same title twice?** (Q4) ✅ **An item is in a playlist once; a series
   and one of its seasons may both be**, as drawn. The button's tick could not
   say "twice".

3. **What does an item play?** ✅ A movie, itself. A season, its episodes in
   order. A series, **its regular seasons in order, then its specials**: log
   61's rule for what _Play_ offers. ❌ Series order, Season 0 first: a family
   pressing Play on a show would start on its extras.

4. **A live link or a snapshot?** (Q14) ✅ **An item is live, a folder's tick is
   not.** The queue is worked out on each read, so a new episode joins a series
   already in a playlist. Ticking a folder adds the titles it holds now.

5. **What if a title goes?** ✅ **Its item goes with it**, by cascade. A season
   whose episodes are all gone isn't drawn or counted, and is back when they
   are. A season item follows its number, not its episodes, through a renumber.

6. **Per user?** (Q10) ✅ **Per household.** FamilyFlix has no users.

7. **Shuffle, Loop per item?** (Q1, Q8) ❌ **Neither is drawn, neither is
   built.**

8. **Names?** ✅ Trimmed, not blank, and unique whatever the case. The check is
   in the mutator's transaction with `toLowerCase`, since SQLite's `NOCASE` only
   folds ASCII. The drawn sentences: _Give the playlist a name._ and _You already
   have a playlist called that._

9. **Does it travel in the Library sheet or an Export?** ✅ **No.** The **Sheet
   columns** describe titles. A **Factory reset** erases playlists, and its
   dialog says so: _Every playlist_ joins **What goes**.

### The cursor

10. **Who owns the place?** (Q7) ✅ **The playlist owns which title, the title
    owns the seconds.** The **Playlist cursor** is `{ itemKey, episodeId }`. The
    item is in it because an episode can be in the queue twice; without it, the
    end of a season would jump back into its series. ❌ `cursor_seconds`: a
    second Resume position that goes stale when the film is watched from its own
    page.

11. **Then how does Loop resume a film already Watched?** ✅ **In a playlist,
    `openAt` takes the Resume position whether or not the title is Watched.**
    Finishing zeroes it, so a Watched title with a position is one being watched
    again, which is what a second round is. Outside a playlist the rule is
    unchanged.

12. **When does it move?** ✅
    - a title's first stored **Watch tick**: onto that title. Opening a playlist
      and leaving within 5 seconds starts nothing;
    - _Next_, _Previous_, _Play now_ and the end of a file: onto the target;
    - leaving past the **Finish threshold**: onto the next entry, since leaving
      in the credits is finishing. The prototype stays on the finished title and
      would resume it in its credits.

    A move decides the cursor, and the way out then says nothing about it.

13. **And at the end?** (Q9) ✅ **As drawn.** Without Loop the cursor clears and
    _Finished “Friday family night”._ is raised; with it, on to the first entry.
    Titles are marked Watched exactly as anywhere else.

14. **When is it "not started"?** ✅ **When the cursor isn't in the queue**,
    worked out on read. Taking its item out clears it, and Undo brings it back.

### Playing

15. **The route?** ✅ **The title's own play route with the playlist in its
    query**: `/movie/:id/play?playlist=<id>&item=<itemKey>`, built by
    `playlistPlayPath`. A reload keeps the place, and no route is added. ❌
    Location state: a pick rides one visit, an evening should survive a reload.
    ❌ `/playlist/:id/play`: a second player page, and the title in no URL.

16. **Who holds the queue?** ✅ **`PlayerScreen`**, through
    `usePlaylistQueue`, read once per sitting, as it holds the audio choice. The
    read is apart from the opening reads, so it never delays the film.

17. **One title on Loop?** ✅ **`Player` is keyed on the history entry too**
    (`location.key`), so a replace onto the same route is a fresh player. Such a
    move carries `{ fromStart: true }` in the location state, because the read
    can beat the finished write and would open the film at its end.

18. **Next, Previous and Up next?** ✅ **The same controls, fed by the queue.**
    `Player` works out one pair of **Neighbours**, the queue's in a playlist and
    the episode's otherwise, and gives it to `useUpNext` and `useEpisodeSkip`.
    So a movie in a playlist gets the pair, `n` and `p`, and the card. The labels
    are _Previous in playlist_ and _Next in playlist_. Without Loop they are
    disabled at the ends; with it they wrap. Until the queue lands they are drawn
    disabled (log 86 Q14).

19. **_Cancel_ on the card?** ✅ **The film stays at its end**, as today.

20. **A title whose file is missing?** ✅ **Its Player notice, with _Next_ in
    reach**, log 86 Q6. ❌ Skipping it: the family would never learn it's gone.

21. **The playlist or item is gone?** ✅ **The title plays as if opened by
    itself**, with no chip.

22. **Where does Back go?** ✅ **One step back, the Back rule.** From the
    Playlist page that is the Playlist page, as drawn. From a Continue card it is
    the home, as for an episode's card; the prototype would open the Playlist
    page. The player's **Landing** is the Playlist page.

23. **The chip?** ✅ As drawn, before the title: _Friday family night · 3 of 9_,
    counted in films and episodes.

### The Playlists tab and page

24. **A third Library tab?** ✅ `LIBRARY_TABS` gains `'playlists'`, and a new
    **`TitleTab`** (`'movies' | 'series'`) takes over wherever the tab means a
    kind of title: `genrePath`, `allTitlesLabel`, `otherRowTitle`, the Genre
    page. There `?tab=playlists` reads as Movies.

25. **The header?** ✅ **Search only**, as drawn, _Search your playlists_, over
    names. `LibraryFilters` draws nothing on this tab. On the other two the third
    pill widens the first line by about 105px, so the **Header end** drops to its
    second line below about 1450px, not 1347px. Accepted: the header was built to
    do that (log 73).

26. **The order?** ✅ **As made**, as drawn. No Sort.

27. **The card's art?** ✅ **Real posters**: a season's **Season poster**, else
    its series'. A title with none draws its gradient, without the Wordmark,
    which would be too small to read. One **Poster collage** serves this card and
    the Continue card: one tile, two side by side, three with the last across the
    foot, or a 2x2.

28. **Durations?** ✅ **The app's _5h 10m_.** `toRuntimeLabel` moves from
    `detailView` to `src/utils/`. Known runtimes are added up; with none known
    the part is left off.

29. **The rows' thumbnails and the page's backdrop?** ✅ **The title's
    Backdrop**, else its gradient; behind the page, the first title's, through
    `DetailBackdrop` as on the Season page.

30. **Reordering?** (Q6) ✅ **_Move up_ and _Move down_**, as drawn. It works by
    keyboard and by touch. ❌ Drag.

31. **The words on the current row?** ✅ _Resume · S01E04_ or _Up next · S01E04_;
    for a movie just _Resume_ or _Up next_, where the prototype adds _Movie_
    beside a tag that already says it. A playlist not started says _Up next_ on
    its first row.

32. **A playlist that isn't there?** ✅ The Season page's message shape: _That
    playlist isn’t here_, with _Back to playlists_.

33. **Start on Playlists, with none made?** (Q16) ✅ **It opens on the empty
    state**, as drawn. The household chose it, and the screen says what to do. ❌
    Falling back to Movies: it would look like the setting didn't work.

### Adding titles

34. **`mol.PlaylistButton`?** ✅ **A molecule and an organism.**
    `components/PlaylistButton/` draws the round `CircleToggle` or the 38px pill
    over a `Menu`; `features/playlists/AddToPlaylist/` reads the playlists, owns
    the presses and the name dialog, and is what the three pages place.

35. **`ActionMenu`?** ✅ **`Menu`, as in log 88.** `MenuItem` gains **`checked`**:
    given, the row is a `menuitemcheckbox` with a trailing accent `CheckIcon`.
    `MenuDivider` is the rule above _New playlist…_.

36. **From a poster card?** (Q11) ❌ **Not drawn.** The card has its heart, and
    the title's page is one press away.

37. **The Add titles dialog?** ✅ As drawn: _Movies_ and _Series_ act at once,
    _Folders_ picks and then adds. The flat lists are the existing movie and
    series reads, A to Z, searched by title in the browser.

38. **A season picker in it?** (Q12) ❌ **No.** _A season is added from its own
    page._, as drawn.

39. **Thousands of titles?** (Q15) ✅ **25, then _Show 50 more_**, the **Library
    tree**'s numbers.

40. **The tree?** ✅ **A fourth Tree mode, `playlist`**, as drawn: the host holds
    the **Pick**, as in `pick`; a new prop `inPlaylist`, a `TitlePick`, marks the
    titles already in, which read _In playlist_ and can't be ticked; a title's
    press ticks it and it doesn't open. All folders start collapsed, log 85's
    rule, where the prototype opens the first.

41. **Confirm a large folder?** (Q14) ❌ **No.** The button says _Add 214
    titles_, and Undo takes them all back.

42. **Three quick presses on _Add_?** ✅ **Saves go out one at a time, in
    order.** Each sends the whole list, so two that crossed would lose a title.

### Undo and deleting

43. **What offers Undo?** ✅ As drawn: adding or removing through the button's
    menu, _Remove from playlist_, _Add N titles_, and a delete. Not the _Add_
    toggles, a move, a rename or Loop: each is its own undo.

44. **What does it restore?** ✅ **The whole playlist as it was, cursor
    included.** Every change of items, and a delete, answers `before`; Undo puts
    it back through one route, log 88's pattern. **Any newer edit takes the
    standing Undo off**, or it would silently reverse that edit too. A title
    deleted meanwhile is left out.

45. **The dialog and Undo both, for a delete?** (Q13) ✅ **Both, as drawn**, for
    7 seconds like every **Undo notice**.

46. **A delete from the Playlist page: who holds its Undo?** ✅ **The Playlists
    tab.** The page goes with its playlist, and a notice goes with its page. So
    it navigates to the tab with `before` in the location state, and the grid
    raises the notice and clears the state, so a reload can't raise it again. The
    navigation is a `replace`: Back must not reach a deleted playlist.

47. **_New playlist…_ from a title: its _Open_ notice?** ✅ **Drawn, for the same
    7 seconds.** `useUndoNotice`'s timing moves into `useActionNotice(label)`,
    which it then calls with _Undo_. ❌ An untimed **Actionable snackbar**: it
    would sit over the page until pressed.

### The dialogs

48. **On `Modal`?** ✅ **All three.** Its `wide` boolean becomes `size`:
    `'narrow'` 440px, `'default'` 520px, `'wide'` 600px, and `'picker'`, 680px by
    `min(620px, 100%)`. All three are `bare`, with their own headings. `Modal`
    gains `role`, for `alertdialog`, and `initialFocus`, for the name field.

49. **`ConfirmDialog`?** ✅ **A new molecule**, words from its caller. The focus
    is on the card, `Modal`'s rule: a stray Enter does nothing, which is what the
    prototype wants from focusing Cancel. Its buttons are the app's `secondary`
    and `danger` **Buttons**, not a filled red one no other dialog has.

### Continue Watching

50. **Which row?** (Q3) ✅ **Both tabs, first**, as drawn. A playlist can hold
    both kinds. Several stand in the order last played, on top of the row's 15.
    A film being watched through a playlist keeps its own card.

51. **Under a search or a rating?** ✅ **A search narrows them by name; a rating
    band leaves them out.** The prototype draws them always, and a search with no
    match would then never say _Nothing here_.

52. **What does a press do?** ✅ **It plays**, as drawn, like an episode's card.

53. **The label?** ✅ _3 of 9 · Resume S01E04_, or _Up next_ when the title has
    no position. For a movie, _2 of 3 · Resume Comet Season_, without the
    prototype's _Movie ·_.

54. **Continue edit?** ✅ **Log 87's rule**: `continue_removed_at` against
    `last_played_at`, which every cursor write stamps, so playing it again brings
    it back. The route is its twin, `/playlists/:id/continue-removed`.

### The code

55. **Where on the server?** ✅ **`library/playlists/`.** `library/` is the one
    SQLite door, and a playlist is made of its titles. ❌ A sixth domain: it would
    own no file, no process and no network. Nothing here is wrapped in `onTitle`:
    the sheet holds none of it.

56. **Who expands the queue?** ✅ **The server**, in one pure unit,
    `playlistQueue`, over episodes in series order.

57. **How is an item named?** ✅ **By an item key**, `movie:<id>`, `series:<id>`
    or `season:<id>:<n>`, from `playlistItemKey` in `src/utils/`, used by both
    build targets. An item is unique in its playlist, so it needs no id. ❌ `m:`,
    `s:` and `n:`: they save nothing.

58. **In the client?** ✅ **`features/playlists/`**: `PlaylistGrid`,
    `PlaylistDetail`, `PlaylistAddModal`, `AddToPlaylist`. Reading one playlist is
    in `src/api/`, since the player reads it too; the cursor's write is the
    player's, the Continue removal the library's.

### Proof and documents

59. **What proves it?** ✅
    - `db.playlists.test.ts`: migration 20 and its `CHECK`s. `resetDatabase`'s
      guard takes both tables.
    - `playlists.test.ts`: names, items, `before`, restore, cascades, a cursor
      out of the queue, the Continue entries in and out.
    - `playlistQueue.test.ts`: the three kinds, specials last, an episode twice.
    - `routes.playlists.test.ts`: every route, `400`, `404`, `409`.
    - `usePlaylistQueue.test.tsx`: neighbours, the wrap, one title on Loop, the
      four cursor moves of Q12, the finish, a playlist gone.
    - `useUpNext`, `useEpisodeSkip` and `useWatchReporter` suites green, with a
      movie's neighbours added.
    - A suite per new molecule and organism; `Menu` (`checked`), `Modal`
      (`size`, `role`, `initialFocus`), `LibraryTree` (`playlist` mode).
    - `e2e/specs/playlists.spec.ts`: from a movie's page, _New playlist…_; add a
      season from its page; Play, _Next_, Back onto the page saying _Resume_;
      Loop past the last title; the Continue card; delete, and Undo.

60. **Which documents change?** ✅ This log, the handoff's note, the checklist's
    step 71 entry and the glossary now. Phase 1: the prototype files and
    `COMPONENT-SPEC.md`. CLAUDE.md and the README are untouched. Ticked ✅ only
    after the refactor.

## Design

### Prototype amendments (phase 1)

Carried into `docs/handoff/`: the eight new files (`page.PlaylistPage`,
`feat.PlaylistGrid`, `feat.PlaylistAddModal`, `mol.PlaylistCard`,
`mol.PlaylistItemRow`, `mol.PlaylistButton`, `mol.PlaylistNameModal`,
`mol.ConfirmDialog`) and the changed `FamilyFlix`, `feat.LibraryTree`,
`feat.PlayerControls`, `mol.ActionMenu`, `mol.ContinueCard`, `prim.Icon`,
`page.LibraryPage`, `page.MoviePage`, `page.SeriesPage`, `page.SeasonPage` and
`page.SettingsPage`. The rest are identical copies. Changes on the way:

| File                    | Amendment                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| `FamilyFlix`            | cursor names its item (Q10) and moves on from the credits (Q12); Continue cards narrow (Q51) |
| `FamilyFlix`            | _5h 10m_ (Q28); the movie wording of Q31 and Q53; a missing playlist (Q32)                   |
| `mol.ContinueCard`      | the card's collage layout for three titles (Q27)                                             |
| `mol.ConfirmDialog`     | the app's two Buttons (Q49)                                                                  |
| `mol.PlaylistCard`      | `BinIcon`'s path                                                                             |
| `feat.PlaylistAddModal` | _Show 50 more_ (Q39)                                                                         |
| `feat.LibraryTree`      | `playlist` mode starts collapsed (Q40)                                                       |
| `page.SettingsPage`     | the reset dialog's _Every playlist_ (Q9)                                                     |

### Server

```sql
-- migration 20
CREATE TABLE playlists (
  id                  TEXT PRIMARY KEY,
  name                TEXT NOT NULL,
  loop                INTEGER NOT NULL DEFAULT 0,
  cursor_item_key     TEXT,
  cursor_episode_id   TEXT,
  last_played_at      TEXT,
  continue_removed_at TEXT,
  created_at          TEXT NOT NULL
);
CREATE TABLE playlist_items (
  playlist_id   TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
  position      INTEGER NOT NULL,
  movie_id      TEXT REFERENCES movies(id) ON DELETE CASCADE,
  series_id     TEXT REFERENCES series(id) ON DELETE CASCADE,
  season_number INTEGER,
  PRIMARY KEY (playlist_id, position),
  CHECK ((movie_id IS NULL) <> (series_id IS NULL)),
  CHECK (season_number IS NULL OR series_id IS NOT NULL)
);
```

Both join `ERASED_TABLES` ahead of `movies` and `series`. The cursor has no
foreign key: a stale one simply isn't in the queue (Q14).

| Route                                      | Body                                | Answers                                                |
| ------------------------------------------ | ----------------------------------- | ------------------------------------------------------ |
| `GET /api/playlists`                       |                                     | `PlaylistSummary[]`, as made                           |
| `POST /api/playlists`                      | `{ name, items }`                   | `201` `Playlist`, `400`, `404`, `409`                  |
| `GET /api/playlists/:id`                   |                                     | `PlaylistDetail`, `404`                                |
| `PUT /api/playlists/:id`                   | `Playlist`                          | the same; Undo, a deleted one made again; `400`, `409` |
| `DELETE /api/playlists/:id`                |                                     | `{ before }`, `404`                                    |
| `PUT /api/playlists/:id/items`             | `{ items: PlaylistItemRef[] }`      | `{ before, detail }`, `400`, `404`                     |
| `POST /api/playlists/:id/name`             | `{ value: string }`                 | `{ value }`, `400`, `404`, `409`                       |
| `POST /api/playlists/:id/loop`             | `{ value: boolean }`                | `{ value }`, `400`, `404`                              |
| `POST /api/playlists/:id/cursor`           | `{ value: PlaylistCursor \| null }` | `{ value }`, `400`, `404`                              |
| `POST /api/playlists/:id/continue-removed` | `{ value: boolean }`                | `{ value }`, `400`, `404`                              |

The four browse payloads (`HomePayload`, `MovieGridPayload`,
`SeriesHomePayload`, `SeriesRowsPayload`) gain
`continuePlaylists: PlaylistContinueEntry[]`.

### Types

```ts
// src/types/playlists.ts: both build targets
export type PlaylistItemRef =
  | { kind: 'movie'; movieId: string }
  | { kind: 'series'; seriesId: string }
  | { kind: 'season'; seriesId: string; season: number };

/** Which entry of the queue the playlist is on. The seconds are the title's. */
export interface PlaylistCursor {
  itemKey: string;
  /** `null` for a movie. */
  episodeId: string | null;
}

/** A playlist as stored: what Undo puts back. */
export interface Playlist {
  id: string;
  name: string;
  loop: boolean;
  items: PlaylistItemRef[];
  cursor: PlaylistCursor | null;
  lastPlayedAt: string | null;
  continueRemovedAt: string | null;
  createdAt: string;
}

/** A title's art, for a collage tile, a thumbnail or the Up next card. */
export interface PlaylistArt {
  /** What `gradientFromId` reads. */
  titleId: string;
  posterPath: string | null;
  backdropPath: string | null;
}

export interface PlaylistSummary {
  playlist: Playlist;
  titleCount: number;
  /** The known runtimes added up; `null` when none is known. */
  runtimeMinutes: number | null;
  /** The first four titles'. */
  collage: PlaylistArt[];
}

/** An item as its row draws it. */
export interface PlaylistItem {
  key: string;
  ref: PlaylistItemRef;
  title: string;
  year: number | null;
  /** `null` but for a whole series. */
  seasonCount: number | null;
  episodeCount: number | null;
  runtimeMinutes: number | null;
  art: PlaylistArt;
}

/** One film or episode of the **Playlist queue**. */
export interface QueueEntry {
  itemKey: string;
  playable: Playable;
  /** The movie's title, or its series'. */
  title: string;
  episode: EpisodeRef | null;
  resumePositionSeconds: number;
  runtimeMinutes: number | null;
  art: PlaylistArt;
}

export interface PlaylistDetail extends PlaylistSummary {
  items: PlaylistItem[];
  queue: QueueEntry[];
}

export interface PlaylistContinueEntry {
  id: string;
  name: string;
  collage: PlaylistArt[];
  current: QueueEntry;
  /** From 1. */
  position: number;
  total: number;
}

// features/player/usePlaylistQueue
export interface PlaylistQueue {
  /** _Friday family night · 3 of 9_; `null` until the read lands. */
  label: string | null;
  previous: Neighbour | null;
  next: Neighbour | null;
  /** The title's first Watch tick is stored: the cursor comes onto it. */
  onWatched: () => void;
  /** The title is finished: the cursor goes to the next entry, or clears. */
  onFinished: () => void;
}

/** What plays before or after, and what the Up next card draws of it. */
export interface Neighbour {
  /** _S01E04_, or _Movie_. */
  code: string;
  title: string | null;
  artPath: string | null;
  gradientId: string;
  /** The **Sideways move** onto it. */
  play: () => void;
}
```

### The units

| Unit                                                                                                                                  | Where                           | Change                                            |
| ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | ------------------------------------------------- |
| `createPlaylists`, `playlistQueue` (new)                                                                                              | `server/src/library/playlists/` | the mutators, the reads, the expansion            |
| `createHome`, `createSeriesBrowse`                                                                                                    | `server/src/library/`           | `continuePlaylists`                               |
| `playlistBody`, `playlistItemsBody` (new)                                                                                             | `server/src/routes/`            | the two bodies read whole                         |
| `PlaylistPage` (new)                                                                                                                  | `src/pages/`                    | `/playlist/:id`                                   |
| `PlaylistGrid`, `PlaylistDetail`, `PlaylistAddModal`, `AddToPlaylist` (new)                                                           | `src/features/playlists/`       | the four organisms, their hooks and `api/`        |
| `PlaylistCard`, `PlaylistItemRow`, `PlaylistButton`, `PlaylistNameModal`, `ConfirmDialog` (new)                                       | `src/components/`               | the drawn molecules                               |
| `PosterCollage`, `PlaylistTag` (new)                                                                                                  | `src/components/`               | shared by the Playlist card and the Continue card |
| `PlaylistIcon`, `RepeatIcon` (new)                                                                                                    | `src/primitives/Icon/`          | the prototype's two paths                         |
| `Menu`, `Modal`, `ContinueCard`                                                                                                       | `src/components/`               | Q35, Q48, the collage face                        |
| `usePlaylistQueue` (new), `Player`, `PlayerScreen`, `PlayerControls`, `UpNextCard`, `useUpNext`, `useEpisodeSkip`, `useWatchReporter` | `src/features/player/`          | Q10 to Q23                                        |
| `LibraryTree`                                                                                                                         | `src/features/library-tree/`    | the `playlist` mode                               |
| `LibraryBody`, `useContinueRemoval` and the two Continue hooks                                                                        | `src/features/library/`         | the third body; a playlist's card                 |
| `LibraryFilters`, `LibrarySearch`                                                                                                     | `src/features/search/`          | Q25                                               |
| `useStartTabSettled`                                                                                                                  | `src/features/library/`         | any tab but Movies replaces the entry             |
| `useActionNotice` (new)                                                                                                               | `src/hooks/`                    | out of `useUndoNotice`                            |
| `playlistItemKey`, `playlistPath`, `playlistPlayPath`, `playlistsTabPath` (new), `toRuntimeLabel` (moved)                             | `src/utils/`                    | each with its test                                |

```mermaid
sequenceDiagram
  participant P as Playlist page
  participant S as PlayerScreen
  participant R as useWatchReporter
  participant A as server
  P->>S: /movie/heat/play?playlist=p1&item=movie:heat
  S->>A: GET /playlists/p1
  A-->>S: detail, its queue
  R->>A: first Watch tick
  R->>A: cursor: movie:heat
  Note over S: the file ends
  R->>A: watched
  alt an entry follows, or Loop wraps
    S->>A: cursor: the target
    S->>S: replace onto its route, same surface
  else the last, no Loop
    S->>A: cursor: null
    S->>P: Finished “Friday family night”. then Back
  end
```

### Chosen and rejected

- ✅ A cursor of item and episode, seconds on the title; ❌ a key and its own
  seconds.
- ✅ The title's play route with a query; ❌ a playlist player, ❌ location state.
- ✅ One pair of Neighbours for skip and Up next; ❌ a second pair of rules.
- ✅ `before` and one restore route; ❌ an inverse per action.
- ✅ `Menu`, `Modal`, `CircleToggle`; ❌ the handoff's look-alikes.
- ✅ `TitleTab` split from `LibraryTab`; ❌ _playlists_ read as a kind of title.

## Implementation Plan

1. **Prototype.** The files as amended above; `COMPONENT-SPEC.md`.
2. **Make one.** Migration 20, create, list and read; `TitleTab`, the third tab,
   `PlaylistGrid`, the name dialog, the Playlist page; `AddToPlaylist` on the
   Movie detail page.
3. **Play it.** `playlistQueue`, `playlistPlayPath`, `usePlaylistQueue`, the
   cursor, Neighbours, the chip, Loop, the finish.
4. **Shape it.** Series and seasons from their pages; move, remove, rename,
   delete, `before` and Undo; the grid's edit mode.
5. **Add titles.** `PlaylistAddModal`, its flat lists, the tree's `playlist`
   mode.
6. **Continue Watching.** The four payloads, the card's collage face, Continue
   edit.
7. **The walk.** _Start on_, the reset dialog's line, `playlists.spec.ts`, the
   header at 1024, 1366 and 1440px, and the docs per Q60.

## Trade-offs

- **Easier:** an evening is one press, and the next evening picks up where it
  stopped; a new episode joins by itself.
- **Harder:** the player has a second source of neighbours, and each Continue
  body a third kind of card.
- **Accepted:** playlists are lost in a Factory reset and don't travel in an
  Export; the header takes two lines on windows up to about 1450px; a missing
  file stops an unattended playlist on its notice; a film being watched through a
  playlist has two Continue cards.
- **Out of scope:** shuffle, drag, single episodes, Loop per item, adding from a
  poster card, a season picker in the dialog, playlists per person.
