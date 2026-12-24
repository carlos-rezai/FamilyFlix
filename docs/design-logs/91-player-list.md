# 91: Player list

> **Initiative:** `player-list`
> **PRD:** not yet written; step 73 of the build order
> **Handoff:** none; phase 1 amends `feat.PlayerControls.dc.html`,
> `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` first

This log is the `grill-me` session for **Player list** (step 73), held against
the code as it stood on 2026-12-24 (`581495fb`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the codebase stay consistent with its
naming, code conventions, patterns and architecture. Its input was step 73's
checklist entry: _a button in the player opens a list of what can be played from
there, so changing title takes neither leaving the player nor pressing next again
and again._

## Background

What exists, read off the code:

- **An in-player list was ruled out twice.** Log 22 left it out, log 86 Q1 kept
  it out, and `COMPONENT-SPEC.md` records _no skip-intro, no in-player episode
  list_. Step 73 is the maintainer reversing that, after using **Episode skip**.
- **The two pickers are the pattern.** `AudioMenu` and `SubtitleMenu` are each a
  chrome button over `Menu`, opening upward. An open one holds the **Chrome** up,
  `usePlayerKeys` leaves its keys alone, and `Menu` opens on the marked row.
- **`Menu` has no headings.** `MenuDivider` is the only child its arrow keys walk
  past.
- **A playlist is already here whole.** `usePlaylistQueue` holds the
  `PlaylistDetail`, its **Playlist queue** included, read once per sitting, and
  builds a **Neighbour** with a `play` for two of its entries.
- **A show is not.** `EpisodeRead` names two **Neighbour episodes**.
  `GET /api/series/:id` answers every season with its episodes, Season 0 first,
  and `src/api/fetchSeriesDetail` already calls it for two features.
- **Every move is a Sideways move**: `moveToEpisode` in a show; in a playlist,
  the **Playlist cursor** written onto the target, then `playlistPlayPath`.
- **`hasEpisodeSkip`** is true for an **Episode**, and for any title in a
  playlist, from the first frame.
- **The player's window** is at least 1024 by 640.

## Problem

1. Reaching an episode five along takes five presses of _Next_, each loading a
   player, or leaving for the Season page.
2. In a playlist, nothing in the player says what else is in it.

## Questions and Answers

### Scope

1. **What is built?** ✅ **One button, one menu, and the hook that fills it.** No
   migration, no route, no **Setting**, no server change. This reverses log 22
   and log 86 Q1 on the list alone; skip-intro stays out.

2. **A Movie by itself?** ✅ **No button**, as drawn for the skip pair: there is
   nothing beside it to list. In a playlist it has one.

### Names

3. **What are the new things called?** ✅ **Player list**: the button and the
   menu it opens. The button reads _Episodes_ in a show and _Playlist_ in a
   playlist, nouns as _Audio_ and _Subtitles_ are. A row is **chosen**, as a
   picker's is (`onChoose`): **Pick** is the **Library tree**'s ticked titles.
   ❌ "Queue": that is the **Playlist queue**, and a show has none.

### What it lists

4. **For an Episode?** ✅ **Every episode of its show, under a heading per
   season**, _Season 1_, in series order, Season 0 first: the order _Previous_
   and _Next_ walk, so the row under the one playing is always what _Next_ plays.
   Season 0 reads _Season 0_, as on the Series page. ❌ Specials last: that is
   what _Resume_ offers (log 61), and the list would disagree with _Next_. ❌ The
   season playing alone, with a way to the others: a second level for what
   scrolling does.

5. **In a playlist?** ✅ **The Playlist queue in playing order, with no
   headings.** A film's row directly after a show's would read as that show's. An
   episode that two items hold is listed twice, as it plays twice. **Loop**
   changes nothing: the queue is listed once.

6. **What does a row say?** ✅ **What the title line will say once it plays**: in
   a playlist `Heat` or `Harbor & Vine · S01E04 · The Auction`; in a show the
   same without the show's name, `S01E04 · The Auction`, or `S01E04` with no
   title. One line, ellipsised. ❌ Stills: hundreds of pictures decoded over a
   running film, for rows told apart by their tag. ❌ Two lines, as the **Up next
   card**: half as many rows in reach.

7. **Watched marks or progress?** ❌ **Not drawn.** The list answers "play that
   one"; the Season page answers "where were we", and is one Back away. In a
   playlist they would also be false: the queue is read once a sitting, so what
   the family just watched would still say unwatched.

8. **The one playing?** ✅ **`MenuItem`'s `selected`**, as the pickers mark
   theirs: accent, 600, `aria-current`. `Menu` opens with focus on it, which
   scrolls it into view. In a playlist it is found by its place in the queue,
   item key included, so of an episode listed twice only one is marked.

9. **A title whose file is missing?** ✅ **Listed like any other**, log 86 Q6:
   choosing it lands on its **Player notice**, where the Chrome, and so the list,
   stays up.

### What choosing does

10. **Where does it go?** ✅ **A Sideways move, the same one _Previous_ and
    _Next_ make.** Fullscreen, the **Audio choice**, the **Subtitle choice** and
    the volume carry over, Back is still one step, and the title plays from its
    **Resume position**. In a playlist the cursor goes onto it, as with every
    move.

11. **Is the one left marked watched?** ✅ **The way out decides**, log 86 Q10:
    watched past the **Finish threshold**, else its place kept, and nothing
    written under 5 seconds. The episodes jumped over are not touched. ❌ Marking
    them: _Mark watched up to here_ exists on the Season page, and has Undo.

12. **Choosing the one playing?** ✅ **The menu shuts, and the film goes on.** A
    move onto the same route would reload it a few seconds back.

13. **The same title at another place in the queue?** ✅ **It moves there and
    starts from the beginning**, as _Next_ onto the same title does (log 89 Q17):
    the finished write may not have landed, and the place in the playlist is what
    was asked for.

### The control

14. **Where?** ✅ **After _Next episode_, before the volume**, 44px with a 22px
    icon: it belongs to the pair that changes title. ❌ In the right group, which
    is about how the film is shown (log 86 Q12). The menu hangs from the button's
    left edge, opening upward.

15. **When is it disabled?** ✅ **Until the list has landed, for good if its read
    failed, and when it holds one title**: the pair's rule, drawn and disabled,
    never absent, so the row doesn't shift. It is drawn exactly when the pair is,
    on the same `hasEpisodeSkip`.

16. **The icon?** ✅ **`ListIcon`**, three lines each led by a dot, in
    `src/primitives/Icon/`. ❌ `PlaylistIcon`: it means a playlist on every
    screen, and here it would stand over a show's episodes.

17. **How big is the menu?** ✅ **420px wide, up to `min(60vh, 480px)` tall**,
    then it scrolls: ten rows or so. The pickers keep their 340px.

18. **A key?** ❌ **None.** `Menu` owns whether it is open, and neither picker has
    a key that opens it: `a` and `c` act on the film. Tab reaches the button and
    Enter opens it; then the arrows, Home and End walk it, Enter chooses, and
    Escape shuts it without leaving the player. All of that is `Menu`'s already.

19. **With the list open, does the Chrome fade?** ✅ **No**: a third flag beside
    `audioMenuOpen` and `subtitleMenuOpen`.

20. **And if the file ends, or the Up next card shows?** ✅ **As with a picker
    open.** The card is drawn, the next title plays at the end, and the list
    goes with its player. ❌ Holding the end while it is open: a list left open
    would stop an evening.

### Units

21. **Where does a show's list come from?** ✅ **`fetchSeriesDetail`, read by the
    player once the episode's read has landed**, apart from the opening reads, so
    it never holds the film up; made again per episode, as `Player` is keyed.
    Skipped in a playlist, and made after all if the playlist turns out gone. ❌
    Growing `EpisodeRead`: every episode of the show on a read the film waits
    for. ❌ Reading on the press: a menu opening empty, and a failure with nowhere
    to be said. ❌ A slimmer route: a second read of the same seasons.

22. **Who builds it?** ✅ **`usePlayerList`** answers sections of rows, each row
    with its own `play`, as a Neighbour has. In a playlist it takes them from
    `usePlaylistQueue`, which gains `rows`, since the move there writes the
    cursor and is that hook's. ❌ Two menus, or a menu that knows about playlists.

23. **How are the seasons headed?** ✅ **`MenuHeading`**, a new part of `Menu`
    beside `MenuDivider`: a named `separator` that the arrow keys walk past, in
    the 12px uppercase **Group heading** face. ❌ Sticky headings: every row
    carries its season in its tag, and a sticky one would cover the focused row.

24. **The title line's words?** ✅ **`episodeTitle` leaves `Player.tsx` for a unit
    of its own, `titleLine`**, now that the rows say the same thing. It stays in
    `features/player/`: nothing else draws it.

25. **Hundreds of rows, redrawn at every tick?** ✅ **Measured in the build, with
    a show of 500 episodes.** `Player` redraws as the position moves, and only an
    open list pays. `usePlayerList` keeps its answer between ticks, so a `memo`
    on the menu is one word if it stalls. ❌ Adding it unmeasured: nothing in the
    app is memoised that way. ❌ _Show 50 more_: it would hide the one playing.

### Proof and documents

26. **What proves it?** ✅
    - `Menu.test.tsx`: the arrows, Home and End walk past a `MenuHeading`.
    - `titleLine.test.ts`: a film, an episode, one untitled, one without its show.
    - `playerList.test.ts`: seasons to headed sections, one row playing.
    - `usePlayerList.test.ts`: the show read once the episode lands, not in a
      playlist, and when the playlist is gone; a refused read is an empty list; a
      `replace` onto the chosen episode.
    - `usePlaylistQueue.test.tsx`: `rows` in playing order, an episode twice with
      one marked, the cursor written onto a chosen entry.
    - `PlayerListMenu.test.tsx`: headings, the marked row, choosing it does
      nothing, disabled with fewer than two rows.
    - `PlayerControls.test.tsx`: absent for a movie by itself, its two names.
    - `Player.playerList.test.tsx`: the Chrome held up while open; the list from
      a notice.
    - `PlayerScreen.test.tsx`: the surface is the same element after a choice.
    - `e2e/specs/playerList.spec.ts`: from Tidewater's S01E01 choose S01E02, then
      one Back to the Season page; in a playlist of Die Hard and Tidewater, choose
      the last episode from the film, the chip reading _3 of 3_.

27. **Which documents change?** ✅ This log, the checklist (step 73, 🚧) and the
    glossary now. Phase 1: the two prototype files, and `COMPONENT-SPEC.md`'s
    Icons, `Menu`, `PlayerControls` and Series sections, where _no in-player
    episode list_ goes. CLAUDE.md and the README are untouched. Ticked ✅ only
    after the refactor.

## Design

### Types

```ts
// src/features/player/titleLine/titleLine.ts
/** What the title line says of a title; `title` is `null` to leave its show out. */
export function titleLine(
  title: string | null,
  episode: Pick<EpisodeRef, 'season' | 'number' | 'title'> | null
): string;

// src/features/player/playerList/playerList.ts
/** One title of the **Player list**. */
export interface PlayerListRow {
  /** The episode's id, or in a playlist its item key and its title's id. */
  key: string;
  /** What the title line will say, without the show's name in a show. */
  label: string;
  playing: boolean;
  /** The **Sideways move** onto it. */
  play: () => void;
}

export interface PlayerListSection {
  /** _Season 1_; `null` in a playlist, which has one section. */
  heading: string | null;
  rows: PlayerListRow[];
}

/** A show's seasons as the **Player list** draws them. */
export function sectionsFromSeasons(
  seasons: SeasonSummary[],
  playingId: string,
  play: (episodeId: string) => void
): PlayerListSection[];

// src/features/player/usePlayerList/usePlayerList.ts
export interface PlayerListOptions {
  /** The episode's read, or absent for a film and until it lands. */
  episode: EpisodeRead | undefined;
  /** The playlist it is played in, or `null`. */
  queue: PlaylistQueue | null;
  navigate: SidewaysNavigate;
}

/** Empty until the list has landed, and when its read was refused. */
export function usePlayerList(options: PlayerListOptions): PlayerListSection[];

// PlaylistQueue gains
rows: PlayerListRow[]; // the whole queue, empty until the read lands

// PlayerControlsProps gains
playerList: PlayerListSection[];
onPlayerListChange: (open: boolean) => void;

// src/components/Menu/Menu.tsx
/** A group's name over its rows, never a stop for the arrow keys. */
export function MenuHeading(props: { children: string }): JSX.Element;
```

### The units

| Unit                       | Where                                   | Change                                         |
| -------------------------- | --------------------------------------- | ---------------------------------------------- |
| `ListIcon` (new)           | `src/primitives/Icon/`                  | three lines, each led by a dot                 |
| `Menu`                     | `src/components/Menu/`                  | `MenuHeading`, walked past as `MenuDivider` is |
| `titleLine` (new)          | `src/features/player/titleLine/`        | `Player`'s `episodeTitle`, moved and widened   |
| `playerList` (new)         | `src/features/player/playerList/`       | the shapes, and seasons to sections            |
| `usePlayerList` (new)      | `src/features/player/usePlayerList/`    | the show's read, or the queue's rows           |
| `usePlaylistQueue`         | `src/features/player/usePlaylistQueue/` | `rows`; one move for a row and a Neighbour     |
| `PlayerListMenu` (new)     | `src/features/player/PlayerListMenu/`   | the button and its `Menu`                      |
| `PlayerControls`           | `src/features/player/PlayerControls/`   | the button after the pair                      |
| `Player`                   | `src/features/player/Player/`           | the hook, and the third menu flag              |
| `playerList.spec.ts` (new) | `e2e/specs/`                            | the walk of Q26                                |

```mermaid
flowchart LR
  EP["the episode's read lands"] --> Q{"in a playlist?"}
  Q -->|no| S["fetchSeriesDetail: seasons"]
  Q -->|yes| P["usePlaylistQueue: rows"]
  S & P --> H["usePlayerList: sections"]
  H --> M["PlayerListMenu: Episodes, or Playlist"]
  M -->|"choose a row"| V["its Sideways move, the cursor first in a playlist"]
  V --> N["a fresh Player on the same Fullscreen surface"]
  M -->|"the row playing"| X["the menu shuts"]
```

### Chosen and rejected

- ✅ `Menu`, as both pickers; ❌ a side panel or a dialog over the film.
- ✅ The order _Next_ walks; ❌ specials last.
- ✅ One text line; ❌ Stills; ❌ watch marks.
- ✅ The show's own read, apart from the opening ones; ❌ a longer `EpisodeRead`;
  ❌ a read on the press.
- ✅ Disabled when there is nothing to choose; ❌ absent.
- ✅ No key; ❌ a controlled `Menu` for one letter.

## Implementation Plan

1. **Prototype.** The button and its menu in `feat.PlayerControls.dc.html`, fed
   by `allEpisodes` or the playlist's queue in `FamilyFlix.dc.html`;
   `COMPONENT-SPEC.md`.
2. **A show's list.** `ListIcon`, `MenuHeading`, `titleLine`, `playerList`,
   `usePlayerList`, `PlayerListMenu`. Demo: S01E01, _Episodes_, S02E03 plays, in
   fullscreen.
3. **A playlist's list.** `rows` on `usePlaylistQueue`, the _Playlist_ name.
   Demo: from a film to an episode, the chip and the cursor following.
4. **The walk.** `playerList.spec.ts`, the 500 episodes of Q25, the docs per Q27.

## Trade-offs

- **Easier:** any title in the show or the playlist is two presses away, in
  fullscreen, and a dead title is no longer left one step at a time.
- **Harder:** a sixth button in the row's left group; one more read per episode
  played, of the whole show, whether or not the list is opened.
- **Accepted:** on a window narrower than about 1180px the **Up next card**
  covers part of an open list in a title's last 15 seconds; a title added to the
  playlist while it plays is listed from the next sitting.
- **Out of scope:** watch marks in the list, a search in it, moving or removing a
  playlist's titles from the player, skip-intro.
