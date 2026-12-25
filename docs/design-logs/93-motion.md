# 93: Motion

> **Initiative:** `motion` (log 21's name, reused: its handoff was committed
> under it)
> **PRD:** not yet written; step 75 of the build order
> **Handoff:** [`handoff-motion/`](../handoff/handoff-motion/README.md); phase 1
> moves its prototype into `docs/handoff/`, corrected as below

This log is the `grill-me` session for **Motion** (step 75), held against the
code as it stood on 2026-12-25 (`831c2623`). It is an immutable snapshot of that
moment. The session ran alone, and the maintainer approved every recommendation
in advance, asking for a 1:1 translation of the handoff that stays consistent
with the codebase's naming, conventions, patterns and architecture.

It replaces log 21's card hover and its token values, and amends log 92's
playback (its Q25 and Q29). Everything else in both logs stands.

## Background

What exists, read off the code:

- **Motion has one home already.** `tokens/motion.ts` holds the durations and
  the curve, `GlobalStyle` the keyframes and the reduced-motion block, and
  `styles/interactionStates/` the shared fragments: `controlStates(press)`,
  `cardLift`, `cardFocus`. A structural guard forbids their values anywhere else.
- **`cardLift` has six callers, not four**: the Poster, Continue, Season and
  Playlist cards, and two rows, `EpisodeRow` and `PlaylistItemRow`.
- **Every dialog is one `Modal`, every menu one `Menu`, every notice one
  `Snackbar`** in the provider's queue. Most dialogs stay mounted and are told
  `open`; the Clear, Delete title and Add titles dialogs are mounted as they open.
- **Every screen but the player renders inside `ContentFrame`.**
- **`DetailBackdrop` is `position: sticky`** and one viewport tall: it stays in
  view however far the page is scrolled.
- **A Backdrop clip's last second fades into its first**, in the file (log 92
  Q7), so the turn from its end to its start is not a cut.

## Problem

1. The card lifts off the pointer at its lower edge and flickers, its art never
   answers, and hover, dialogs and menus each have their own timing.
2. Things arrive but never leave, and screens do neither.
3. The Backdrop clip pops in and never stops moving behind the text.

## Questions and Answers

### The handoff against the code

1. **What in the handoff is wrong?** Six things, each corrected here and in the
   prototype in phase 1:
   - It drops the clip's `xfade` because "without a loop there is no loop point".
     Played twice, there is one: a hard cut ten seconds in (Q16).
   - It pauses the clip when the backdrop leaves the view. The backdrop is
     sticky, so it never does (Q18).
   - `mol.ActionMenu` and `mol.FilterDropdown` still name `ffPop`, now the
     dialog's 12px rise. They take `ffMenu`, as every other menu does.
   - `mol.EpisodeRow` and `mol.PlaylistItemRow` keep a hover that moves (Q7).
   - `feat.CardCarousel` keeps 4px above its cards, and a Poster card grown to
     `1.035` needs 7 (Q8).
   - `prim.ProgressBar` and `prim.LogoLoader` keep the old literals, though the
     README puts the progress bar on the tokens. `COMPONENT-SPEC.md` is named as
     changed and is not in the package.

2. **Where file and README disagree?** ✅ **The file wins**, log 21's rule,
   except where Q1 corrects it.

### Tokens

3. **Which tokens?** ✅ **The handoff's, whole**, in `tokens/motion.ts`:
   `easeOut`, `easeIn`, `easeInOut`, `durInstant` 80ms, `durFast` 140ms,
   `durBase` 200ms, `durHover` 260ms, `durSlow` 320ms, `durScreen` 240ms,
   `durReveal` 900ms. The splash's `easeDrop`, `easeSweep` and `easeGlide` stay.
   What reads `easeOut` in the **Welcome splash** takes the new curve; no time in
   its timeline moves, so the **Welcome tune** still fits it.

4. **Is the 60ms press of a Control now `durInstant`?** ❌ **No.** Every control
   in the prototype still draws 60ms. ✅ `durInstant` is the Card's press, and the
   70ms literal goes.

### Cards

5. **How do four cards share the new hover?** ✅ **Three fragments in
   `interactionStates`, replacing `cardLift`**: `cardRoot` (position, `z-index: 2`
   while hovered, and `cardFocus`'s outline), `cardFrame(Root)` and
   `cardArt(Root)`. The hover is now the root's, as `.ff-card:hover` is, so the
   frame and the art are written against their card's `Root`. ❌ The handoff's
   global classes or a CSS module: nothing here is styled that way. ❌ A `Card`
   component: the four roots are a `div` or a `button`, with different roles.

6. **The numbers (open question 1)?** ✅ **As drawn**: frame `1.035` over
   `durHover`, art `1.07` over 600ms, sheen, deeper shadow, 1px accent ring, press
   `.985`. The 600ms is a literal in `tokens.css`, so it is written once, in
   `cardArt`. Scale, sheen and ring sit under `@media (hover: hover)`, the press
   outside it. The Season card has no art zoom, as drawn. In an edit mode the card
   stands still: its frame takes the resting shadow alone, as `inert` does today.

7. **And the two rows?** ✅ **They stop moving.** They have the same fault: a row
   that lifts 4px drops the pointer at its lower edge. A row grown by `1.035`
   would swell 35px across the page, so it does not scale either. A new fragment,
   `rowCard`, keeps today's deeper shadow and accent line over `durHover`, returns
   to the resting shadow on press, and has no `transform`. `heldDown`, which held
   the lift off under an open menu, goes from both.

8. **Does the carousel clip a grown card?** ✅ **It would, so its scroller gains
   the room**: padding above and below for the growth and the shadow, given back
   with negative margins, so no row or arrow moves. Grids need nothing: their
   scroller is the page.

9. **Stagger a grid's cards on first load (open question 5)?** ❌ **No.** Log 77
   promises that every card in view paints with its poster at once.

### Arriving

10. **Dialogs, menus, snackbars?** ✅ **As drawn.** `ffPop`, `ffFade`, the new
    `ffMenu` and `ffSnackIn` are defined once, in `GlobalStyle`. A scrim takes
    `durBase`, a dialog and a snackbar `durSlow`, a menu `durFast`. The **Busy
    overlay** and the **Dialog loader** fade as scrims do. The player's notices
    and **Up next card** use `ffPop` at `durSlow`; its chrome and the subtitle
    shift ease at `durSlow`. `Toggle` and `ProgressBar` take `durBase`.

11. **Screens (open question 4)?** ✅ **One fade, for every screen but the
    player**: `ffScreen`, `durScreen`, on the element `ContentFrame`'s outlet
    renders, so it runs when a screen mounts and no page knows of it. From one
    season to another, or one Genre page to another, the screen is the same and
    nothing fades, as in the prototype. ❌ A slide: a transform would break the
    sticky headers and the fixed corner buttons. ❌ Keying the frame by path: it
    would remount a page that today only changes its data.

12. **Chip and Fab?** ✅ **As drawn**: neither rises. The Fab still swells to
    `1.05`, `IconButton` to `1.06`.

### Leaving

13. **What leaves with an exit (open question 7)?** ✅ **Every dialog, every menu
    and every snackbar**, at `durFast` on `easeIn`, back along the way it came:
    `ffPopOut`, `ffFadeOut`, `ffMenuOut`, `ffSnackOut`. All dialogs, because all
    are one `Modal`. A dialog whose confirm leaves the page goes with the page.
    ❌ **Screens**, which the README lists and the prototype does not draw: every
    press in the app would wait 140ms, with two screens and their reads alive.

14. **How is something kept after it closes?** ✅ **`useExit(value)`**, in
    `src/hooks/`: it answers the value while there is one, then the last one for
    `durFast` more, marked `leaving`. It keeps the content and not only the fact
    of being open, so a dialog whose words come from the title just deleted does
    not empty as it fades. `Modal` and `Menu` use it on their own content; the
    three dialogs mounted as they open gain an `open` prop, and their parents hold
    their subject with the same hook. The snackbar is a list, so its provider
    marks the entry `leaving` and drops it after the same time.
    ❌ `animationend`: it never fires in a hidden window. ❌ A motion library.

15. **What can a leaving thing do?** ✅ **Nothing.** It is `inert` and
    `aria-hidden`; focus returns, `onOpenChange` is told and Escape is let go the
    moment it closes, as today. Only its picture stays. A row with a menu stays
    above its neighbours until the panel is gone. Under reduced motion `useExit`
    holds nothing.

### The Moving backdrop

16. **The clip's file (open question 6)?** ✅ **Unchanged: 10 seconds with the
    fade inside.** It is what makes the second play follow the first unseen, and
    every clip already cut stays good. `clipArgs`, the **Clip sweep** and the
    table are not touched: this step has no server work.

17. **How often does it play (open question 2)?** ✅ **Twice per visit**, revealed
    over `durReveal`, still 1.5 s after the page. No `loop`: the first `ended`
    plays it again, the second settles it, fading out over 1.6 s on `easeInOut`,
    ended and so decoding nothing. ❌ Again after a while, or on a mouse move:
    motion that starts by itself while someone reads is what this step removes.

18. **When does it pause (open question 3)?** ✅ **While the window is hidden, or
    less than 15% of the page's first screenful is in view.** What is watched is a
    marker one viewport tall at the top of the page, which scrolls away as the
    sticky backdrop does not. Paused, its frame stays; back in view, it goes on
    from there, and a pause is no play. ❌ Pausing once content covers the title:
    it would stop at the first turn of the wheel.

19. **Who decides?** ✅ **`useBackdropClip` still answers which clip and when; a
    new hook, `useClipPlayback`, plays it**: the count, the two pauses and whether
    it shows. `DetailBackdrop`'s `ClipLayer` only draws what it answers.

20. **Sampling for the brightest of three scenes (open question 8)?** ❌ **No.**
    Log 92 Q5 refused to guess at content, and nothing has changed.

### Reduced motion

21. **What changes?** ✅ **The one global block gains `animation-delay: 0s`, and
    the card fragments drop their scale and zoom there.** Shadow, ring and colours
    still change, at once. No clip, as today.

### Proof and documents

22. **What proves it?** ✅
    - `theme.test.ts`: the new scale. `interactionStates.test.tsx`: the fragments,
      and the guard over the new values; its 70ms clause goes.
    - `resolvedStyle` learns to read `@media (hover: hover)`: today it drops every
      at-rule, so the new hover would be untestable.
    - The six cards' and rows' suites; `CardCarousel`'s room; `Chip`, `Fab`,
      `Toggle`, `ProgressBar`, `BusyOverlay`, `Snackbar`, `UpNextCard`, whose
      suites name the old values.
    - `useExit.test.tsx`: held, dropped, reopened while leaving, reduced motion.
    - `Modal`, `Menu`, `SnackbarProvider`: inert and hidden while leaving, focus
      back at once, content kept. Suites that read text after a close wait for it.
    - `ContentFrame.test.tsx`: the fade on a new screen, none on the player.
    - `useClipPlayback.test.tsx`, over a stubbed `IntersectionObserver`: two plays,
      both pauses, a pause that is no play. `DetailBackdrop.clip.test.tsx`: no
      `loop`, the reveal, the settle.
    - `movingBackdrop.spec.ts` expects `loop: true` today: it expects the clip to
      play, end twice and fade, the still under it.
    - By eye, against the prototype: a card's lower edge, a carousel's first and
      last card, 500 cards scrolled, and the turn between the two plays.

23. **Which documents change?** ✅ This log, the checklist (step 75, 🚧) and the
    glossary now. Phase 1: the prototype files and `COMPONENT-SPEC.md` (the tokens
    row, §2a, the cards, the overlay, the clip layer). CLAUDE.md and the README
    are untouched. Ticked ✅ only after the refactor.

## Design

### Types

```ts
// src/tokens/motion.ts, beside the splash's three curves
durInstant: '80ms', // a Card's press
durFast: '140ms', // a colour, a small control, a menu, every exit
durBase: '200ms', // a scrim, a fade
durHover: '260ms', // a Card's hover
durSlow: '320ms', // a dialog, a snackbar, the player chrome
durScreen: '240ms', // a screen arriving
durReveal: '900ms', // the Backdrop clip over its still
easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
easeIn: 'cubic-bezier(0.5, 0, 0.75, 0)',
easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',

// src/styles/interactionStates/interactionStates.ts; `cardLift` goes
export const cardRoot: RuleSet;
/** `Root` is the card's own root, whose hover, focus and press these answer. */
export function cardFrame(Root: StyledTarget): RuleSet;
export function cardArt(Root: StyledTarget): RuleSet;
/** The Episode row and the Playlist item row: shadow and edge, no travel. */
export const rowCard: RuleSet;

// src/hooks/useExit/useExit.ts
export interface Exit<T> {
  /** What to draw: the value, or the last one while it leaves. */
  shown: T | null;
  leaving: boolean;
}
export function useExit<T>(value: T | null): Exit<T>;

// src/hooks/useClipPlayback/useClipPlayback.ts
export interface ClipPlayback {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** The page's first screenful, which scrolls away under a pinned backdrop. */
  markerRef: RefObject<HTMLDivElement | null>;
  /** `waiting` until it plays, `settled` after its second end. */
  phase: 'waiting' | 'shown' | 'settled';
  onPlaying: () => void;
  onEnded: () => void;
}
export function useClipPlayback(): ClipPlayback;

// ClearDialogProps, DeleteTitleDialogProps, PlaylistAddModalProps gain
open: boolean;
```

### The units

| Unit                                                              | Where                                | Change                                        |
| ----------------------------------------------------------------- | ------------------------------------ | --------------------------------------------- |
| `motion`                                                          | `src/tokens/motion.ts`               | the new scale                                 |
| `GlobalStyle`                                                     | `src/styles/`                        | keyframes in and out, the reduced block       |
| `interactionStates`                                               | `src/styles/interactionStates/`      | `cardRoot`, `cardFrame`, `cardArt`, `rowCard` |
| `PosterCard`, `ContinueCard`, `SeasonCard`, `PlaylistCard`        | `src/components/`                    | the fragments                                 |
| `PosterCollage`                                                   | `src/components/`                    | takes a `className`, to be zoomed             |
| `EpisodeRow`, `PlaylistItemRow`                                   | `src/components/`                    | `rowCard`; `heldDown` goes                    |
| `CardCarousel`                                                    | `src/features/library/`              | room for a grown card                         |
| `Chip`, `Fab`, `Toggle`, `ProgressBar`                            | `src/primitives/`, `src/components/` | as drawn                                      |
| `BusyOverlay`, `DialogLoader`                                     | `src/components/`                    | tokens                                        |
| `PlayerControls`, `PlayerNotice`, `SubtitleOverlay`, `UpNextCard` | `src/features/player/`               | tokens                                        |
| `ContentFrame`                                                    | `src/App/ContentFrame/`              | the screen fade                               |
| `useExit` (new)                                                   | `src/hooks/useExit/`                 | what is drawn while it leaves                 |
| `Modal`, `Menu`, `Snackbar`                                       | `src/components/`                    | the exits                                     |
| `SnackbarProvider`                                                | `src/App/SnackbarProvider/`          | a `leaving` entry                             |
| `ClearDialog`, `DeleteTitleDialog`, `LibraryTree`                 | `src/features/library-tree/`         | `open`, held by `useExit`                     |
| `PlaylistAddModal`, `PlaylistDetail`                              | `src/features/playlists/`            | the same                                      |
| `useClipPlayback` (new)                                           | `src/hooks/useClipPlayback/`         | the count and the pauses                      |
| `DetailBackdrop`                                                  | `src/components/DetailBackdrop/`     | no `loop`, the marker, reveal and settle      |
| `resolvedStyle`                                                   | `src/test-support/resolvedStyle/`    | reads `(hover: hover)`                        |
| `movingBackdrop.spec.ts`                                          | `e2e/specs/`                         | two plays and the settle                      |

```mermaid
stateDiagram-v2
  [*] --> waiting: 1.5 s after the page
  waiting --> shown: playing, revealed over 900 ms
  shown --> shown: first end, played again
  shown --> paused: hidden, or under 15% in view
  paused --> shown: seen again
  shown --> settled: second end, 1.6 s out
  settled --> [*]: the still
```

### Chosen and rejected

- ✅ Fragments in `interactionStates`; ❌ global classes, a CSS module, a `Card`.
- ✅ The hover on the root; ❌ on the tile, the element that moves.
- ✅ Rows that stand still; ❌ rows that lift or scale.
- ✅ `useExit` holding the content; ❌ holding only an `open` flag.
- ✅ Exits for dialogs, menus and snackbars; ❌ for screens.
- ✅ The clip's file as it is; ❌ a file with no fade, cut again for every title.
- ✅ A marker that scrolls; ❌ watching a backdrop that never leaves the view.

## Implementation Plan

1. **Prototype.** The handoff's files into `docs/handoff/`, Q1's corrections,
   `COMPONENT-SPEC.md`.
2. **Tokens and arrivals.** The scale, the keyframes, the guard, the reduced
   block, and every unit that only changes its timing. Demo: a dialog, a menu and
   a snackbar arrive as drawn.
3. **Cards and rows.** `resolvedStyle`, the fragments, the Poster card first, then
   the other three, the two rows and the carousel's room.
4. **Screens.** The fade in `ContentFrame`.
5. **Exits.** `useExit` through `Modal`, then `Menu`, the dialogs mounted as they
   open, and the snackbars.
6. **The Moving backdrop.** `useClipPlayback`, `DetailBackdrop`, its spec.
7. **The walk.** Q22's checks by eye, reduced motion, the full e2e run.

## Trade-offs

- **Easier:** one scale and one place for every arrival and exit; a new dialog,
  menu or card gets both by being one. The next conditional panel has `useExit`.
- **Harder:** a closed dialog is in the DOM 140ms longer, so a suite that reads
  its text must wait. A card's frame must be written after its root.
- **Accepted:** hovering a title under a poster now grows the poster, as drawn;
  the turn between the two plays may hold a frame while the video seeks; the Up
  next card and the player's notices arrive but leave at once.
- **Not measured:** 500 cards scrolling with the new layers, and the turn. Phases
  3 and 6 do.
- **Out of scope:** screen exits, slides, stagger, choosing a clip's scene, a
  setting for less motion (the system's is honoured), the **Welcome splash**'s own
  timeline.
