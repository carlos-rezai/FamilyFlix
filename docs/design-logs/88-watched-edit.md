# 88: Watched edit

> **Initiative:** `watched-edit`
> **PRD:** not yet written; step 70 of the build order
> **Handoff:** `docs/handoff/handoff-watched-edit/README.md`; phase 1 carries
> its prototype into `docs/handoff/`, amended by this log, and
> `COMPONENT-SPEC.md` to it

This log is the `grill-me` session for **Watched edit** (step 70), held against
the code as it stood on 2026-12-23 (`bf8b5b8d`). It is an immutable snapshot of
that moment. The session ran alone, and the maintainer approved every
recommendation in advance, asking that the prototype be translated 1:1 while the
codebase stays consistent with its naming, code conventions, patterns and
architecture. It replaces log 22 Q38's watched box, and Q39's season button and
bulk routes.

## Background

What exists, read off the code:

- **The marks.** `EpisodeRow` ends in a 30px square box. `SeasonEpisodes` has one
  button whose label flips; `SeriesDetail` a `CircleToggle` that marks or
  unmarks every episode. All three are optimistic through `useOptimisticEdit`
  over the one read both pages hold (`useSeriesRead`), and none can be undone.
- **The rule** (log 22 Q39). Watched clears the **Resume position** and stamps
  **Last watched at**; unwatched clears the flag alone. An episode played again
  after it was watched is **Watched** with a position.
- **The wire.** `POST { value }` on `/episodes/:id/watched`,
  `/series/:id/watched` and `/series/:id/seasons/:n/watched`. The player also
  calls the first; only these two pages call the others.
- **`Menu`** already is the panel the handoff draws: surface, border, radius,
  shadow and `ffPop`, with focus moved in, arrow keys, Escape, an outside press
  and focus back on the trigger.
- **Undo exists once**, in `useContinueRemoval` (log 87): the hook takes its own
  **Actionable snackbar** off after 7s and when its screen goes.
- **Season 0** sorts first in every list, and the server's `nextEpisodeOf`
  offers specials last (log 61). The client's mirror, `nextOf`, never took that
  change.

Where the handoff and the code differ:

| The handoff says                                          | The code holds                                                                     |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| a new `ActionMenu` with a click-away layer                | `Menu`, which also has the keyboard half                                           |
| a single press is its own undo                            | not on a half-watched episode: a second press doesn't bring the position back      |
| marking is not watching, "the Continue edit rule, log 87" | log 87 Q5 says the opposite: marking watched stamps, because finishing is watching |
| the poster card has a watched toggle                      | it has a badge; the **Movie detail page** has the toggle                           |
| state `'progress'`                                        | `WatchStatus`: `'in-progress'`                                                     |
| "nothing to do" goes after 4s                             | a plain notice goes after 5s, one rule for all                                     |
| tooltips with an em dash                                  | _Watched, click to …_                                                              |

## Problem

1. A mark is hard to read (a box says _select_), a bulk press depends on a label
   that flips, and a slip can't be taken back.
2. Nothing marks everything up to an episode, clears one episode's progress, or
   resets a season or a show.
3. Translate the handoff 1:1 without a second menu, a second snackbar rule or a
   second meaning of _unwatched_, and settle its 15 open questions.

## Questions and Answers

### What the marks do

1. **Does Reset clear the Resume position?** (handoff Q1) ✅ **Yes**, as drawn:
   every episode in scope ends unwatched with no position. ❌ Only the mark: a
   reset season would still say _Resume_.

2. **What does unwatched mean?** (Q2) ✅ **What it means today**: the flag is
   cleared and a position, if there is one, stays. The menu's _Mark as
   unwatched_ does exactly what the button does, so the word has one meaning.
   This differs from the prototype's router, which clears the position there.
   Clearing it is **Reset**'s job, and **Start over**'s.

3. **Up to here: which episodes?** (Q3) ✅ **Every regular episode up to and
   including this one, across seasons**, as drawn. **Season 0 stands apart**:
   from a regular episode the specials are left out, though they sort first;
   from a special it is the specials up to it. The family that joined at season
   3 hasn't said anything about the specials. ❌ The plain list order: it would
   mark every special.

4. **Up to here: a half-watched episode before it?** (Q4) ✅ **Marked watched**,
   as drawn. Undo brings its position back.

5. **Which episodes count as changed?** ✅ **Those whose drawn state changes**:
   for _watched_ the ones not Watched, for _unwatched_ the Watched ones, for
   _reset_ the Watched ones and any with a position. An already Watched episode
   isn't touched, not even its stamp or the position of a second viewing; today
   a bulk mark rewrites them all.

6. **Does marking stamp Last watched at?** ✅ **Watched does, on the episodes it
   changes; unwatched and reset don't.** That is `markWatched`'s rule and log 87
   Q5, which the handoff misquotes. The cost log 87 accepted stands: marking
   episodes of a show **Removed from Continue** can bring it back, if another
   episode is part-watched. ❌ A bulk mark that doesn't stamp: the same word
   would write two things.

### Undo

7. **What does Undo restore?** (Q5) ✅ **Each changed episode's Watch state**:
   the flag, the Resume position and Last watched at. Without the stamp, an
   undone mark would move the show to the front of the **Continue Watching
   row**, or bring back a removed one.

8. **Who remembers the old state?** ✅ **The server answers it**, and Undo posts
   it back. The count in the snackbar is that list's length, so it is what
   really changed. ❌ The page's held read: an optimistic mark there doesn't know
   the new stamp.

9. **Which presses offer it?** ✅ **Every menu action, and a round-button press
   that costs a Resume position.** The handoff gives the button no snackbar
   since a second press reverses it. That is untrue for a half-watched episode,
   and that slip is the one the step exists for. So a press on an in-progress
   ring takes the menu's _Mark as watched_ path, snackbar included. A press on an
   empty ring or a filled disc stays silent, as drawn.

10. **How long, and how many?** (Q6) ✅ **7 seconds, one at a time**, a whole
    show included. **Any new mark on the page takes the standing Undo off**, a
    single press too: its old states no longer describe what is on screen, and
    pressing it would silently reverse the newer mark. Log 87 keeps one per
    removal because each is another title.

11. **And on leaving?** ✅ **The snackbar goes with its page**, log 87 Q34's
    rule. A move to another season is a **Sideways move** on the same held show,
    so there it stays.

12. **In what order?** ✅ **Optimistic, then the snackbar once stored.** A refused
    save puts the episodes back and says nothing, as today. Undo is optimistic
    too: the states are known, so nothing is read again. Refused, the marks come
    back.

13. **Nothing to do?** ✅ **Decided from the held read: no request**, a plain info
    notice, on the stack's own 5s. Items are never disabled.

14. **A dialog for a whole show?** (Q7) ✅ **No.** Undo is the safety.

15. **The 7s logic, now needed by three features?** ✅ **One hook**,
    `src/hooks/useUndoNotice/`: raises a notice with _Undo_, times it out,
    retracts it on demand and on unmount. `useContinueRemoval` moves onto it.
    ❌ A `duration` on the stack: refused in log 18 Q24 and log 87 Q32.

### The wire

16. **Which routes?** ✅ **Two on the series**, replacing the two bulk ones:
    - `POST /api/series/:id/watch-marks` `{ ids, as }`, `as` one of `watched`,
      `unwatched`, `reset`; answers `{ before }`, the changed episodes' Watch
      states.
    - `POST /api/series/:id/watch-states` `{ states }`; sets each exactly, and
      echoes them. This is Undo.

    One writer serves an episode, a run, a season and a show, as the prototype's
    `setWatch` does. `/series/:id/watched` and `/series/:id/seasons/:n/watched`
    have no caller left and go, with their mutators and wire calls. ❌ A
    `clearProgress` flag, ❌ `watched-through`: each covers one action and none
    gives Undo. ❌ One request per season: half could be refused.

17. **What is refused?** ✅ A body of the wrong shape is a `400`. An unknown
    series, a movie's id among them, or an id that isn't its episode is a `404`,
    and nothing is written: one transaction. Seconds are whole and from 0; a
    stamp is an ISO string or `null`.

18. **The body's size?** ✅ **The router's JSON limit goes to `1mb`.** Express's
    100kb holds about 800 Watch states, and a long-running show has more.

19. **The single press?** ✅ `POST /api/episodes/:id/watched` stays as it is, for
    the silent presses and the player.

20. **The Library sheet?** ✅ Both mutators are wrapped in `onTitle`: the sheet
    holds Status, and one press rewrites it once, not once per episode.

### The Episode row

21. **`WatchedButton`?** ✅ **A new molecule**, `src/components/WatchedButton/`,
    `styled(IconButton)` at 36px as the poster's heart is, to the prototype's
    numbers: a 2px `textFaint` ring; a `conic-gradient` of `accent` over
    `border` with a `surface` disc 3px in; an `accent` disc with `CheckIcon` 18
    at stroke 2.6 in `#1a1109`. Press `scale(.92)`, no growth on hover. Its
    `status` is a `WatchStatus`.

22. **Its words?** ✅ The name is _Watched · S02E04_ with `aria-pressed`. The
    tooltip says the state and the press: _Mark as watched_, _In progress, click
    to mark watched_, _Watched, click to mark unwatched_.

23. **`ActionMenu`?** (Q13) ✅ **No: `Menu` and `MenuItem`.** Same panel, and the
    keyboard the handoff leaves open is already in it: focus on the first item,
    arrows, Escape, focus back on the trigger after an item. `Menu` gains
    **`align`** (`'right'` by default, or `'left'`), the prop its own styles say
    a left-aligned caller will earn. Width and the 6px gap are the caller's
    `styled(Menu)`, `SubtitleRow`'s precedent. _Reset_ is the **Danger row**,
    with the tint every other one has.

24. **Who owns the open menu?** ✅ **`Menu`, as everywhere.** One at a time comes
    free: opening another is a press outside the first. The row hears of it
    through `onOpenChange`, to hold its lift and stand above its neighbours, as
    drawn. ❌ `menuOpen`, `onToggleMenu` and `onCloseMenu` as props.

25. **Who decides the items?** ✅ **The feature.** The row takes `menuItems`,
    `{ label, onSelect }[]`, and draws a `MenuItem` for each. The ⋯ is an
    `IconButton` at 36 with `MoreIcon`, named _More for S02E04_, with the tooltip
    _More for this episode_ and the `surface` fill while open.

26. **The row's own press?** ✅ One wrapper stops clicks and the activation keys,
    so the button, the ⋯ and an item never open the player.

27. **The row's data?** ✅ `EpisodeRowEpisode.watched` becomes **`status`**. The
    row works _in progress_ out from the percent today, which is wrong for an
    episode stopped at its very end.

28. **A ⋯ on every row?** (Q8) ✅ **Drawn, on every row.** ❌ A long press or a
    right click: nobody finds them.

### The two pages

29. **The Season page's trigger?** ✅ The 38px **Watched ▾** pill where the old
    button sat, `controlStates` for its press and ring, its menu 240px,
    right-aligned.

30. **The Series page's?** (Q10) ✅ **The check circle, now opening the menu**,
    240px, left-aligned, named _Watched_. `CircleToggle` passes a menu's `ref`,
    `aria-haspopup` and `aria-expanded` through, and drops `aria-pressed` then:
    it opens, it doesn't toggle. The accent wash still marks a fully watched
    show, and the progress line beside it says so in words.

31. **One component for both menus?** ✅ **No.** They share two `MenuItem`s and
    nothing else. What they share is `useWatchedEdit`.

32. **Who owns the actions?** ✅ **`useWatchedEdit`**, in `features/series/`, over
    the held read and its `editSeries`. `useSeasonEpisodes` and `useSeriesDetail`
    call it. `marked` in `markEpisodes/` takes `as` where it took a boolean.

33. **_Other seasons_?** (Q14) ✅ **Season cards, as drawn**:
    `repeat(auto-fill, minmax(160px, 200px))`. The Series page's card model moves
    to one helper, `seasonCard/`, both views call. A press is still a Sideways
    move, and the new season opens at its top.

34. **A mark on a Season card?** (Q11) ✅ **No**, not drawn. The Season page is
    one press away.

35. **After _Reset all seasons_ on a show with specials?** ✅ `nextOf` takes log
    61's rule. Today it would offer _Play S00E01_ until the page is read again,
    and Reset puts every show with specials in that state.

### Movies

36. **Do movies change?** (Q12) ✅ **One thing: Undo.** The step promises movies
    a mark that can be taken back, and the Movie detail page's circle loses a
    half-watched film's place just as the row does. A press that costs a
    position raises _Marked “Heat” watched._ with _Undo_, through the same hook.
    Any other press stays silent. ❌ The ring on the 58px circle: _Resume 52:00_
    is beside it, and nothing is drawn. ❌ A movie _Start over_: not drawn, and
    **Continue edit** already takes a film out of the row.

37. **Its wire?** ✅ `POST /api/movies/:id/watch-state`, one **Watch state**, the
    singular of the series' route. The old state is the held `Movie`'s: Undo is
    offered only over a position, and that came from the read. The Watched route
    is unchanged.

### Names

38. **The words?** (Q15) ✅ As drawn: _Watched_, _Mark … as watched_, _Reset
    season_, _Reset all seasons_, _Start over (clear progress)_. In code and
    prose a bare **Reset** is ambiguous beside **Factory reset**, so it is the
    **Watched reset**. The stored trio is a **Watch state**; what a press asks
    for is a **Watch mark**.

### Proof and documents

39. **What proves it?** ✅
    - `series/watch/watch.test.ts`: the three marks, what counts as changed, the
      stamp, `before`, the restore, a foreign id writing nothing.
    - `watch.test.ts`: a movie's restore. `changes.test.ts`: one change per press.
    - `watchMarksBody`, `watchStatesBody` and `routes.watchMarks.test.ts`: the
      three routes, `400`, `404`, 1,500 states in one body, the two old routes
      gone.
    - `WatchedButton`, `EpisodeRow`, `Menu` (`align`) and `CircleToggle` suites.
    - `useUndoNotice.test.tsx`: 7s, retract, unmount; `useContinueRemoval`'s suite
      green and unedited.
    - `episodesUpTo.test.ts`: across seasons, and both sides of Season 0.
    - `useWatchedEdit.test.tsx`: the order of Q12, both refusals, nothing to do,
      a second mark taking the first Undo off.
    - The `SeasonEpisodes`, `SeriesDetail`, `seasonView`, `markEpisodes` and
      `useMovieDetail` suites, for what changes in them.
    - `e2e/specs/watchedEdit.spec.ts`: a show with an episode part-watched; _Mark
      everything up to here_, Undo, and it still says _Resume_; _Reset season_;
      an Other season's card.

40. **Which documents change?** ✅ This log, the handoff's note, the checklist's
    step 70 entry and the glossary now. Phase 1: the prototype files and
    `COMPONENT-SPEC.md` (`WatchedButton`, `EpisodeRow`, `Menu`, `CircleToggle`,
    the two pages). The README is untouched. Ticked ✅ only after the refactor.

## Design

### Prototype amendments (phase 1)

Carried into `docs/handoff/`: `mol.WatchedButton` (new), `mol.ActionMenu` (new;
the spec maps it to `components/Menu/`), `mol.EpisodeRow`, `page.SeasonPage`,
`page.SeriesPage` and `FamilyFlix`. The other handoff files are identical copies.
Changes on the way, all in the router but the last:

- _Mark as unwatched_ keeps a position (Q2).
- Up to here leaves the specials out (Q3).
- An already watched episode isn't counted (Q5).
- The round button on an in-progress episode raises the snackbar (Q9).
- A new mark, or leaving the page, takes the snackbar off (Q10, Q11).
- The Movie page's check raises it over a position (Q36).
- `mol.WatchedButton`'s tooltips lose their em dashes (Q22).

### Types

```ts
// src/types: both build targets
/** What a play or a mark leaves on a film or an episode. */
export interface WatchState {
  watched: boolean;
  resumePositionSeconds: number;
  lastWatchedAt: string | null;
}
export interface EpisodeWatchState extends WatchState {
  id: string;
}
/** What a press asks for. */
export type WatchMark = 'watched' | 'unwatched' | 'reset';

// server/src/library/series/watch: `null` when the series doesn't hold every id
markEpisodes(seriesId: string, ids: string[], as: WatchMark): EpisodeWatchState[] | null;
restoreEpisodes(seriesId: string, states: EpisodeWatchState[]): boolean;
// server/src/library/watch
restoreWatchState(id: string, state: WatchState): void;

// hooks/useUndoNotice
export interface UndoNotice {
  /** Raise a notice offering Undo, for 7s; nothing once unmounted. */
  raise: (message: string, onUndo: () => void) => void;
  /** Take every notice of ours off. */
  retract: () => void;
}

// components/WatchedButton
export interface WatchedButtonProps {
  status: WatchStatus;
  /** 0 to 100, the ring's fill while in progress. */
  percent: number;
  /** The episode's code, which completes the name: `S02E04`. */
  rowLabel: string;
  onToggle: () => void;
}

// components/EpisodeRow gains
menuItems: { label: string; onSelect: () => void }[];

// features/series/useWatchedEdit
export interface WatchedEdit {
  /** The round button. */
  toggleEpisode: (episodeId: string) => void;
  /** An Episode menu's items, for the episode as it stands. */
  menuItemsFor: (episodeId: string) => { label: string; onSelect: () => void }[];
  /** The Watched menu's two, over a season or, without one, the show. */
  markAll: (season?: number) => void;
  resetAll: (season?: number) => void;
}
```

`useMovieDetail`'s local `WatchState`, which also carries `status`, gives way to
the shared one, its `status` derived again.

### Routes

| Route                                     | Body                              | Answers                                         |
| ----------------------------------------- | --------------------------------- | ----------------------------------------------- |
| `POST /api/series/:id/watch-marks` new    | `{ ids: string[], as }`           | `{ before: EpisodeWatchState[] }`, `400`, `404` |
| `POST /api/series/:id/watch-states` new   | `{ states: EpisodeWatchState[] }` | `{ states }`, `400`, `404`                      |
| `POST /api/movies/:id/watch-state` new    | `WatchState`                      | the same, `400`, `404`                          |
| `POST /api/series/:id/watched`            |                                   | removed                                         |
| `POST /api/series/:id/seasons/:n/watched` |                                   | removed                                         |

### The snackbars

| Action                              | Changed                              | Nothing to do                               |
| ----------------------------------- | ------------------------------------ | ------------------------------------------- |
| _Mark as watched_, ring in progress | _Marked 1 episode watched._          |                                             |
| _Mark as unwatched_                 | _Marked 1 episode unwatched._        |                                             |
| _Mark everything up to here …_      | _Marked 4 episodes watched._         | _Everything up to here is already watched._ |
| _Start over (clear progress)_       | _Cleared the progress of 1 episode._ |                                             |
| _Mark season_ / _series as watched_ | _Marked 8 episodes watched._         | _Every episode is already watched._         |
| _Reset season_ / _all seasons_      | _Reset 8 episodes._                  | _Nothing to reset._                         |
| the movie's check, over a position  | _Marked “Heat” watched._             |                                             |

The prototype's other two empty answers can't be reached: those items are drawn
only when they have something to do.

### The units

| Unit                                                 | Where                               | Change                                         |
| ---------------------------------------------------- | ----------------------------------- | ---------------------------------------------- |
| `createSeriesWatch`, `createWatch`                   | `server/src/library/`               | the mutators above; two bulk ones go           |
| `watchMarksBody`, `watchStatesBody` (new)            | `server/src/routes/`                | the bodies; the first over `idListBody`        |
| `createApiRouter`                                    | `server/src/routes/`                | three routes in, two out; the `1mb` limit      |
| `WatchedButton` (new)                                | `src/components/WatchedButton/`     | the round button                               |
| `EpisodeRow`, `Menu`, `CircleToggle`                 | `src/components/`                   | Q23 to Q27, Q30                                |
| `useUndoNotice` (new)                                | `src/hooks/useUndoNotice/`          | out of `useContinueRemoval`                    |
| `useWatchedEdit`, `episodesUpTo`, `seasonCard` (new) | `src/features/series/`              | the actions, the run, the card model           |
| `markEpisodes`                                       | `src/features/series/markEpisodes/` | `marked` takes `as`; `nextOf`, specials last   |
| `saveWatchMarks`, `restoreWatchStates` (new)         | `src/features/series/api/api.ts`    | `saveSeasonWatched` and `saveSeriesWatched` go |
| `restoreWatchState` (new)                            | `src/features/movie-detail/api/`    | the movie's Undo                               |
| `SeasonEpisodes`, `SeriesDetail`, `useMovieDetail`   | `src/features/`                     | the menus, the cards, the movie's Undo         |

```mermaid
sequenceDiagram
  participant P as page
  participant H as useWatchedEdit
  participant S as server
  participant N as Snackbar stack
  P->>H: Mark everything up to here
  H->>N: take the standing Undo off
  alt nothing would change
    H->>N: Everything up to here is already watched. (5s)
  else
    H-->>P: marked at once
    H->>S: POST watch-marks { ids, as: 'watched' }
    alt refused
      H-->>P: put back, no word
    else stored
      S-->>H: { before }
      H->>N: Marked 4 episodes watched. Undo (7s)
      N->>H: Undo
      H-->>P: the old states, positions included
      H->>S: POST watch-states { states: before }
    end
  end
```

### Chosen and rejected

- ✅ `Menu`; ❌ `ActionMenu`.
- ✅ One marks route with the old states in its answer; ❌ a flag per action.
- ✅ _Unwatched_ means one thing, and Reset clears; ❌ unwatched always clears.
- ✅ Specials stand apart from _up to here_; ❌ list order.
- ✅ Watched stamps, one or many; ❌ a silent bulk mark.
- ✅ Undo wherever a position is lost; ❌ only on the menus.

## Implementation Plan

1. **Prototype.** The files as amended above; `COMPONENT-SPEC.md`.
2. **One episode, read and marked.** `WatchedButton`, `status` on the row,
   `Menu`'s `align`, the ⋯ with _Mark as …_ and _Start over_; `watch-marks`,
   `watch-states` and the limit; `useUndoNotice`, `useWatchedEdit` and Undo, on
   the Season page.
3. **Many episodes.** `episodesUpTo`, _Mark everything up to here_; the **Watched
   ▾** pill; the Series page's circle; `nextOf`'s specials. The two old routes
   and all under them go.
4. **Other seasons.** `seasonCard`, the cards for the pills.
5. **The movie's Undo.** `watch-state`, `useMovieDetail`.
6. **The walk.** `watchedEdit.spec.ts`, and the docs per Q40.

## Trade-offs

- **Easier:** a row says where the family is at a glance; joining at season 3 is
  two presses; no mark on these three pages loses a position for good within its
  7 seconds.
- **Harder:** two more things to press on each row, and one more press to mark a
  whole season or show.
- **Accepted:** Undo ends with the page or the next mark; marking episodes of a
  show Removed from Continue can bring it back; _Mark as unwatched_ on an episode
  being watched a second time shows its ring, since the position is still there.
- **Out of scope:** marking from a Season card or a poster card, a movie's _Start
  over_ and ring, a history of marks, right-click menus.
