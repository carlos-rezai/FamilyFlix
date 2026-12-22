# 86: Episode skip

> **Initiative:** `episode-skip`
> **PRD:** not yet written; step 68 of the build order
> **Handoff:** none; phase 1 amends `feat.PlayerControls.dc.html`,
> `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` first

This log is the `grill-me` session for **Episode skip** (step 68), held
against the code as it stood on 2026-12-22 (`27c8a865`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the codebase stay consistent
with its naming, code conventions, patterns and architecture. Its input was
step 68's checklist entry: _the player gets Previous episode and Next episode
controls while an Episode plays, so changing episode no longer means leaving
the player._

## Background

What exists, read off the code:

- **The player already moves on, but only at the end.** `useUpNext` draws the
  **Up next card** in an Episode's last 15 seconds; _Play now_ marks the
  episode watched and navigates to `episodePlayPath(next.id)` with a
  `replace`, a **Sideways move** (log 22 Q46). At any other moment the way to
  another episode is Back, the Season page, an Episode row.
- **`PlayerScreen` survives the move.** `Player` is keyed on its
  **Playable**, so a new `:id` is a fresh player inside the same **Fullscreen
  surface**, and the **Audio choice** and **Subtitle choice** carry over.
- **The read names one neighbour.** `GET /api/episodes/:id` answers
  `EpisodeRead { episode, series, next }`, `next` a `NextEpisodeRef | null`
  from `selectNextEpisode`: the series' next row by season, then episode
  number, across seasons, watched or not.
- **Leaving writes itself down.** `useWatchReporter`'s cleanup runs on every
  unmount, a remount by key among them: a final **Watch tick** when the film
  moved 5 seconds or more since the last write, or watched past the **Finish
  threshold** (95%).
- **The transport row** (`PlayerControls`) reads Play, Back 10s, Forward 10s,
  volume, a spacer, then the Audio picker, CC and Fullscreen.
  `SkipBackIcon` and `SkipForwardIcon` are the double chevrons of the ±10s
  buttons, whose handler is `onSkip`.
- **`COMPONENT-SPEC.md`** records _the only player addition is auto-play next
  with a countdown: no skip-intro, no in-player episode list_.

## Problem

1. Changing episode mid-play takes three presses and leaves fullscreen.
2. There is no way back to the episode before, not even at the end.
3. After _Cancel_ on the Up next card, nothing in the player reaches the
   next episode.

## Questions and Answers

### Scope

1. **What is built?** ✅ **Two buttons, two keys and one field on the
   episode's read.** No migration, no new route, no new **Setting**. ❌ An
   in-player episode list and skip-intro: `COMPONENT-SPEC.md`'s decision
   stands for both. ❌ The keyboard's media keys and the OS media overlay
   (`navigator.mediaSession`): a different mechanism, for a later step if the
   house asks.

2. **Movies?** ✅ **Untouched**: a movie has no episode beside it, so its
   transport row is drawn as today, neither button present.

### Names

3. **What are the new things called?** ✅
   - **Episode skip**: the pair of buttons and their keys.
   - **Neighbour episodes**: the episode before and the one after the one
     playing, in series order.

   The labels are _Previous episode_ and _Next episode_, the checklist's
   words. In code the handlers are `onPreviousEpisode` and `onNextEpisode`,
   never a bare `onSkip`, which is the ±10s buttons'. The glossary's **Next
   episode** stays `nextEpisodeOf`'s answer, what _Resume_ plays; the two
   differ whenever the household watches out of order. ❌ "Skip next", "track
   next": a track is audio or a **Subtitle** here.

### Which episode

4. **What order?** ✅ **Series order: season, then episode number, across
   seasons, watched or not**, the rule `next` already follows. Next on the
   last episode of season 1 is the first of season 2; numbers missing from
   the library are stepped over. ❌ Only unwatched episodes: a button that
   jumps over episodes would look broken, and _Resume_ already answers "where
   were we". ❌ Stopping at a season's edge: Up next doesn't.

5. **Specials?** ✅ **Previous is Next's exact inverse.** Season 0 sorts
   first, as the Series page draws it, so Previous on S01E01 of a show with
   specials is its last special, and Next returns. ❌ Hiding Season 0 from
   Previous: Next already crosses from the specials into season 1, and a pair
   that doesn't undo itself is worse than a special a press away. Log 61's
   "specials last" is about what _Resume_ offers, not about order.

6. **A neighbour whose file is missing or unreachable?** ✅ **It is still the
   neighbour**, as it is for Up next. The player lands on its **Player
   notice**, which holds the **Chrome** up, so both buttons are there to move
   on. ❌ Stepping over it: that asks the disk about files nobody opened, and
   hides from the household that an episode is gone.

### The wire

7. **How does the client know the previous one?** ✅ **`EpisodeRead` gains
   `previous`**, beside `next` and shaped as it is; `NextEpisodeRef` is
   renamed **`EpisodeRef`**, since it now names either. One more prepared
   statement in `library/series/read`, `selectPreviousEpisode`, the mirror of
   `selectNextEpisode`, both mapped by one helper. ❌ `previousId` alone: two
   neighbours in one answer with two shapes. ❌ Fetching the series' whole
   detail in the player: every episode of the show read for two ids.

### What a press does

8. **Where does it go, and how?** ✅ **A Sideways move**, _Play now_'s:
   `navigate(episodePlayPath(id), { replace: true })`. Fullscreen, the Audio
   choice, the Subtitle choice and the volume carry over; after any number of
   presses Back is still one step to where the evening began, and the
   **Landing** is the season of the episode now playing.

9. **Where does the episode open, and does it play?** ✅ **As any open**: it
   plays at once, at its resume position, or from the beginning when
   unwatched or watched. That holds when the one before was paused. ❌ Always
   from the start: Previous after a mistaken Next must give back the place.

10. **Does Next mark the episode watched?** ✅ **No.** The way out decides,
    as it does for Back: past the Finish threshold it is watched, otherwise
    its position is kept, and under 5 seconds of movement writes nothing, so
    walking through five episodes to find one leaves **Continue Watching** as
    it was. ❌ Marking it as _Play now_ does: that button is drawn only at an
    episode's end, while this one is pressed minutes in, and a wrong press
    would lose the place.

11. **And with the Up next card showing?** ✅ **The same**: Next never means
    _Play now_. In the last 15 seconds of anything over 5 minutes the Finish
    threshold is passed, so the episode ends up watched either way. _Cancel_
    stops the auto-play, not the button: Next reads the neighbour itself, not
    `useUpNext`'s `upNext`, so it still works afterwards.

### The control

12. **Where?** ✅ **In the transport row after Forward 10s, before the
    volume**: Play, Back 10s, Forward 10s, _Previous episode_, _Next
    episode_, volume. `ChromeIconButton`s of 44px with 22px icons, each with
    its label as its tooltip, as the ±10s buttons. ❌ Around Play, as a music
    player has them: the first button would stop being Play on episodes only,
    and the row a parent knows would shift. ❌ In the right group, which is
    about how the film is shown.

13. **At the first and last episode?** ✅ **Disabled, not absent**, a
    deliberate exception to CC's and the Audio picker's rule. Those are absent
    for the whole film; this pair changes from one press to the next. Were
    Previous absent on S01E01, the first press of Next would slide Previous
    in under the pointer, and the second press would go back. `IconButton`'s
    own disabled face (`opacity: .5`) serves.

14. **While the reads land?** ✅ **Drawn and disabled.** Whether the pair is
    drawn is the Playable's `kind`, known at the first frame, so the row
    never shifts; a press waits for the read that names the neighbour. A read
    that failed leaves both disabled, and Back works.

15. **The icons?** ✅ **`PreviousIcon` and `NextIcon`** in
    `src/primitives/Icon/`: a solid triangle against a bar, on `IconBase`
    with `fill="currentColor"` as `PlayIcon`. Unlike the double chevrons
    beside them, and what every remote prints. Named without "episode": a
    primitive knows no domain. ❌ Renaming the ±10s icons: they are right
    where they are.

### The keyboard

16. **Which keys?** ✅ **`n` for next, `p` for previous**, single letters as
    `m`, `c`, `a` and `f` are, through `usePlayerKeys`, handed the very
    handlers the buttons are; `null` when the button is absent or disabled.
    ❌ `Shift+N` / `Shift+P`: no key here takes a modifier.

17. **A key held down?** ✅ **`n` and `p` ignore `event.repeat`.** Each
    repeat would land on the next player as soon as its read does, and run
    through a season. The other keys keep repeating, which for the arrows is
    the point.

18. **A double click?** ✅ **No guard.** The second click usually meets the
    disabled button of Q14; if it doesn't, Previous undoes it and nothing was
    written (Q10). A guard would swallow honest quick presses.

### Units

19. **Who owns it?** ✅ **`useEpisodeSkip`** in `features/player/`, beside
    `useUpNext` and taking the same `episode` and `navigate`; it answers
    `previousEpisode` and `nextEpisode`, each a handler or `null`. `Player`
    hands them to `PlayerControls` and `usePlayerKeys`. ❌ Growing
    `useUpNext`: its rules are about an episode's end and what _Cancel_
    means, and Q11 keeps this apart from both. ❌ In `Player` itself, which
    draws what hooks answer.

### Proof and documents

20. **What proves it?** ✅ `read.test.ts`: `previous` within a season, across
    seasons, over a gap, from season 1 into Season 0, `null` at the first,
    never another show's. `useEpisodeSkip.test.ts`: a `replace` each way,
    `null` at the ends, for a movie and before the read; no watched write.
    `PlayerControls.test.tsx`: the pair absent for a movie, disabled at an
    end. `usePlayerKeys.test.ts`: `n`, `p`, their `null` and their repeat.
    `Player.episodeSkip.test.tsx`: Next after _Cancel_, Next from a notice.
    `PlayerScreen.test.tsx`: the surface is the same element after a press.
    The end-to-end spec `e2e/specs/episodeSkip.spec.ts`: Tidewater's two
    episodes with playable clips, Next, then Previous, then one Back to the
    Season page.

21. **Which documents change?** ✅ This log, the checklist's step 68 entry
    and the glossary now. Phase 1: the two prototype files, and
    `COMPONENT-SPEC.md`'s Icons, `PlayerControls` and Series sections (_the
    only player addition_ gains this one). The README names no player button,
    so it is untouched. Ticked ✅ only after the refactor.

## Design

### Chosen and rejected

- ✅ Series order across seasons, Previous the exact inverse of Next; ❌ only
  unwatched; ❌ specials left out.
- ✅ `previous` on `EpisodeRead`; ❌ the series' detail read in the player.
- ✅ A Sideways move; ❌ a push.
- ✅ The way out decides what is written; ❌ Next marks watched.
- ✅ Disabled at the ends; ❌ absent, which moves the button under the
  pointer.
- ✅ `n` / `p`, deaf to repeats; ❌ modifiers; ❌ media keys.

### Types

```ts
// src/types/series.ts
/** An episode beside another in its own series: a **Neighbour episode**. */
export interface EpisodeRef {
  id: string;
  season: number;
  number: number;
  title: string | null;
  stillPath: string | null;
}

export interface EpisodeRead {
  episode: Episode;
  series: { id: string; title: string };
  /** The episode before it in series order, or `null` for the show's first. */
  previous: EpisodeRef | null;
  next: EpisodeRef | null;
}

// src/features/player/useEpisodeSkip/useEpisodeSkip.ts
export interface EpisodeSkipOptions {
  /** The episode's read, or absent for a film and until it lands. */
  episode: EpisodeRead | undefined;
  navigate: (to: string, options: { replace: true }) => void;
}

export interface EpisodeSkip {
  /** Plays the episode before this one, or `null` when there is none. */
  previousEpisode: (() => void) | null;
  /** Plays the episode after this one, or `null` when there is none. */
  nextEpisode: (() => void) | null;
}

// PlayerControlsProps gains
hasEpisodeSkip: boolean; // the Playable is an episode
onPreviousEpisode: (() => void) | null; // null draws it disabled
onNextEpisode: (() => void) | null;

// PlayerKeys gains
onPreviousEpisode: (() => void) | null; // P
onNextEpisode: (() => void) | null; // N
```

### The units

| Unit                             | Where                                 | Change                                    |
| -------------------------------- | ------------------------------------- | ----------------------------------------- |
| `EpisodeRef`, `EpisodeRead`      | `src/types/series.ts`                 | `NextEpisodeRef` renamed; `previous`      |
| `createSeriesReader`             | `server/src/library/series/read/`     | `selectPreviousEpisode`, one ref helper   |
| `PreviousIcon`, `NextIcon` (new) | `src/primitives/Icon/`                | a triangle against a bar                  |
| `useEpisodeSkip` (new)           | `src/features/player/useEpisodeSkip/` | the two Sideways moves                    |
| `PlayerControls`                 | `src/features/player/PlayerControls/` | the pair after Forward 10s, episodes only |
| `usePlayerKeys`                  | `src/features/player/usePlayerKeys/`  | `n`, `p`, no repeats                      |
| `Player`                         | `src/features/player/Player/`         | the hook, handed to the controls and keys |
| `useUpNext`, `UpNextCard`        | `src/features/player/`                | the renamed type only                     |
| `episodeSkip.spec.ts` (new)      | `e2e/specs/`                          | the walk of Q20                           |

```mermaid
flowchart LR
  READ["GET /api/episodes/:id: previous, next"] --> HOOK["useEpisodeSkip"]
  HOOK --> BTN["PlayerControls: the pair"]
  HOOK --> KEY["usePlayerKeys: P, N"]
  BTN & KEY --> NAV["replace to episodePlayPath(id)"]
  NAV --> OUT["the old Player unmounts: useWatchReporter's last write"]
  NAV --> NEW["a fresh Player on the same Fullscreen surface"]
```

## Implementation Plan

1. **Prototype.** The pair in `feat.PlayerControls.dc.html`; `episodeBefore`
   beside `episodeAfter` in `FamilyFlix.dc.html`, whose press keeps the
   position instead of marking watched; `COMPONENT-SPEC.md`.
2. **Next, end to end.** The icons, `useEpisodeSkip`, the pair in the row,
   Next working off the `next` already on the wire and Previous drawn
   disabled.
3. **Previous.** `EpisodeRef`, `selectPreviousEpisode`, `previous` on the
   read; Previous works.
4. **The keys.** `n` and `p`.
5. **The walk.** `episodeSkip.spec.ts`, and the docs per Q21.

## Trade-offs

- **Easier:** any episode is a few presses away without leaving fullscreen; a
  mistaken press is undone by the other button, place kept; an episode that
  won't play is no longer a dead end.
- **Harder:** two buttons more in the row, and one rule with an exception
  (disabled here, absent elsewhere); two ways to the next episode that differ
  in one thing, since only _Play now_ marks watched whatever the length.
- **Accepted:** Next near the end of a short under 5 minutes can leave it
  part-watched on **Continue Watching**; letting it run out, or _Play now_,
  does not.
- **Out of scope:** an in-player episode list, skip-intro, media keys, a
  setting for auto-play, stepping over missing files.
