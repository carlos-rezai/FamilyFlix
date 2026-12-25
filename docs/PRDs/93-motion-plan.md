# Plan: Motion

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/898

One feel for everything that moves. A **Card** grows under the pointer and its
art zooms, with no flicker; dialogs, menus and snackbars arrive and leave on one
scale; every screen but the player fades in; the **Moving backdrop** plays twice
and settles back to its still. The spec is design log 93 and the PRD; phase 1
amends the prototype first.

## Running the phases

**All ten phases are AFK and run under `issue-loop`, in order.** Log 93 and the
PRD settled every decision, so none is left open. The walk's checks by eye are
the agent's too, their findings written in the journal.

- The phases are the PRD's seven, two of them split. Its phase 3 is the cards (3)
  and the rows (4). Its phase 5 is what leaves: dialogs (6), menus (7) and
  messages (8).
- **What needs what:** all of them need 2, and 2 needs 1. 4 needs 3, since
  `cardLift` can only go once the cards are off it. 7 needs 6 for `useExit`, and
  8 needs 6 for how an **Exit** is timed. 3, 5, 6 and 9 don't need each other. 10
  comes last.
- **Phases 2 to 9 each start from their own RED test** (`tdd`). Phase 1 is proved
  by reading it against log 93. Phase 10 adds no behaviour; a fault it finds is
  fixed with a test of its own.
- **No release between phases 2 and 8.** Until 8, some things would arrive the
  new way and still vanish in one frame.
- **`npm run e2e` runs whole after phases 5, 6, 7 and 8**, not in the walk alone:
  every spec changes screen and closes dialogs and menus.
- **Every existing test stays green after every phase.** A suite changes only
  where it names an old value, expects the lift or the loop, or reads the text of
  something just closed, which it now waits for.
- The glossary was written in the grill-me. The checklist's step 75 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes and schema**: none. Client only: no migration, no Setting, no server
  work, no new dependency. The clip's file, the **Clip sweep** and `clipArgs` are
  not touched.
- **The scale**, in the motion token file and nowhere else:

  | Token        | Value                            | For                                      |
  | ------------ | -------------------------------- | ---------------------------------------- |
  | `durInstant` | 80ms                             | a Card's press                           |
  | `durFast`    | 140ms                            | a colour, a small control, a menu, exits |
  | `durBase`    | 200ms                            | a scrim, a fade                          |
  | `durHover`   | 260ms                            | a Card's hover                           |
  | `durSlow`    | 320ms                            | a dialog, a snackbar, the player chrome  |
  | `durScreen`  | 240ms                            | a screen arriving                        |
  | `durReveal`  | 900ms                            | the Backdrop clip over its still         |
  | `easeOut`    | `cubic-bezier(0.22, 1, 0.36, 1)` | what arrives                             |
  | `easeIn`     | `cubic-bezier(0.5, 0, 0.75, 0)`  | what leaves                              |
  | `easeInOut`  | `cubic-bezier(0.65, 0, 0.35, 1)` | both                                     |

  A **Control**'s press stays 60ms. The **Welcome splash** keeps its own three
  curves and every time in its timeline.

- **Keyframes** are defined once, with the global styles: `ffPop`, `ffFade`,
  `ffMenu`, `ffSnackIn` and `ffScreen` in; `ffPopOut`, `ffFadeOut`, `ffMenuOut`
  and `ffSnackOut` out.
- **Key models**:
  - `cardRoot`, `cardFrame(Root)`, `cardArt(Root)` and `rowCard`: style
    fragments that replace `cardLift`. The hover belongs to the card's root.
  - `useExit(value)` answers `{ shown, leaving }`: the value, or the last one for
    `durFast` after it goes. Its time is read from the token.
  - `useClipPlayback()` answers the refs, the two handlers and a phase:
    `waiting`, `shown` or `settled`.
- **A thing on its way out is only a picture**: `inert`, `aria-hidden`, focus
  already returned, its caller already told, Escape already let go. Opening again
  during an Exit is a new opening, its content fresh.
- **Reduced motion**: one global block, never per component, plus no scale or zoom
  in the card fragments and nothing held by `useExit`.
- **No exit** for screens, the **Up next card** or the player's notices.

The full suite and the typecheck (`--force`) are green at the end of every phase.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for all of them

### What to build

The handoff's prototype files become the live ones under `docs/handoff/`, with
the corrections of log 93 Q1, and `COMPONENT-SPEC.md` follows.

### Acceptance criteria

- [ ] Every prototype file and `tokens.css` the handoff changed is in
      `docs/handoff/`, and nothing the live prototype gained since is lost: each
      difference is read before it is overwritten.
- [ ] The action menu and the filter dropdown open on `ffMenu`.
- [ ] The episode row and the playlist item row deepen their shadow and draw the
      accent line on hover, with no `transform`.
- [ ] The carousel has room above and below for a grown card and its shadow, and
      nothing around it moves.
- [ ] The progress bar and the logo loader read the tokens.
- [ ] The two pages stand in for a clip that plays twice with no cut between the
      plays, pauses once the page's first screenful has scrolled away, and
      settles.
- [ ] `COMPONENT-SPEC.md` describes the tokens, §2a, the cards, the rows, the
      overlays and their exits, and the clip layer as log 93 has them.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: The scale and the arrivals

**User stories**: 27, 33 to 35, 47, 48, and the arriving half of 17 to 20

### What to build

The new scale, the shared keyframes, the wider guard and the reduced-motion
block, and every unit that changes nothing but its timing. Demo: a dialog, a menu
and a snackbar arrive as drawn, and the player's chrome fades evenly.

### Acceptance criteria

- [ ] The theme exposes the whole scale; the Welcome splash's three curves and
      its times are unchanged, and the **Welcome tune** still fits it.
- [ ] The structural guard refuses every duration of the scale and any
      `cubic-bezier(` outside the token file, and the 60ms press outside its
      fragment.
- [ ] A scrim, the **Busy overlay** and the **Dialog loader** fade over `durBase`;
      a dialog and a snackbar take `durSlow`; a menu takes `ffMenu` over
      `durFast`.
- [ ] The player's chrome, notices, Up next card and subtitle shift take
      `durSlow`; the Toggle and the progress bar take `durBase`.
- [ ] No `ease` literal or `0.2s`-style time is left on a unit the log puts on the
      tokens. Loops such as the spinner and the indeterminate bar keep theirs.
- [ ] The Chip and the **FAB** no longer rise; the FAB still swells to `1.05` and
      the icon button to `1.06`.
- [ ] The reduced-motion block also takes every `animation-delay`, and the splash
      and the loaders keep their own reduced versions.

---

## Phase 3: The cards

**User stories**: 1 to 13, 44, and 45 for cards

### What to build

The three card fragments, on the **Poster card** first, then the Continue, Season
and Playlist cards, and the carousel's room for them. Demo: point at a poster's
lower edge, then its title; it grows and stays grown.

### Acceptance criteria

- [ ] The style-reading test helper resolves rules under `(hover: hover)` and a
      state on an ancestor; every suite that reads through it stays green.
- [ ] On hover anywhere on the card, title included, the frame grows to `1.035`
      over `durHover` under a sheen, a deeper shadow and a 1px accent ring, and the
      art zooms to `1.07` over 600ms, a time written once.
- [ ] The Season card has no art zoom; the Playlist card zooms its collage.
- [ ] Keyboard focus looks the same, with the outline.
- [ ] A press sinks the frame to `.985` in `durInstant`. Scale, sheen and ring
      need a pointer that can hover; the press doesn't.
- [ ] A hovered card is drawn over its neighbours, and the round buttons on it
      still answer by themselves.
- [ ] In an edit mode the card stands still on its resting shadow while its round
      buttons answer.
- [ ] A carousel's first and last cards and their shadows are drawn whole; its
      rows, arrows and headings are where they were; the added room takes no press
      from its neighbours.
- [ ] Every poster in view paints at once: no card has an entrance.
- [ ] Under reduced motion a card neither grows, zooms nor sinks; its shadow, edge
      and colours still change.

---

## Phase 4: The rows

**User stories**: 14, 15, and 45 for rows

### What to build

The **Row card**: the episode row and the playlist item row answer with shadow
and edge, and never move. Demo: run the pointer down a season; nothing jumps.

### Acceptance criteria

- [ ] Both rows deepen their shadow and draw the accent line over `durHover`,
      return to the resting shadow on press, and have no `transform` in any state.
- [ ] Both keep their keyboard outline, and the playlist's current row its mark.
- [ ] A row with its menu open still stands above the rows below it.
- [ ] `cardLift` and `heldDown` are gone, and the guard's 70ms clause with them.

---

## Phase 5: The screens

**User stories**: 28 to 32

### What to build

The **Screen fade**, drawn by the **Content frame** as a screen mounts. Demo:
open a movie, go Back, then go from one season to another.

### Acceptance criteria

- [ ] A new screen fades in over `durScreen`, opacity only, and no page or layout
      knows of it.
- [ ] The player has no fade.
- [ ] Between two **Seasons**, two **Genre pages** or two **Tabs** of one page
      nothing fades and nothing is remounted.
- [ ] Back restores the scroll position as before, and waits for nothing.
- [ ] Sticky headers and fixed corner buttons stay put during the fade, and once
      it ends it leaves no effect on what stacks above what.
- [ ] The home under the Welcome splash looks as it does today.
- [ ] `npm run e2e` passes whole.

---

## Phase 6: Dialogs leave

**User stories**: 17, 18, 21, 23, and 22, 25, 26 and 46 for dialogs

### What to build

`useExit`, used by the Modal on all it draws, so every dialog gets its **Exit** by
being one. The Clear, Delete title and Add titles dialogs gain `open`, their
parents holding their subject with the same hook. Demo: delete a title in
**Manage library**; the dialog fades with its words still on it.

### Acceptance criteria

- [ ] `useExit` holds the last value for `durFast`, drops it, takes a new value at
      once while leaving, holds nothing under reduced motion, and leaves no timer
      behind when unmounted.
- [ ] A closing dialog goes back the way it came on `easeIn`, its scrim with it,
      and holds its last frame until it is removed.
- [ ] While leaving it is `inert` and `aria-hidden`, a press lands on the page
      under it, and Escape and Tab are no longer its own.
- [ ] Focus is back where it was, and the caller told, the moment it closes.
- [ ] It keeps its words, size and face to the end: the **Export dialog** leaves
      as the face it had, and a dialog about a deleted title keeps the title.
- [ ] Opened again during its Exit it is fresh: the Add titles dialog opens on
      _Movies_ with nothing searched, and focus moves in.
- [ ] A dialog whose confirm leaves the page goes with the page.
- [ ] `npm run e2e` passes whole.

---

## Phase 7: Menus leave

**User stories**: 16, 19, and 22, 25, 26 and 46 for menus

### What to build

The Menu's own Exit, and the surroundings that stand above their neighbours for
an open menu staying there until its panel is gone. Demo: open and close a row's
⋯ over the rows below it.

### Acceptance criteria

- [ ] A closing panel folds back over `durFast` on `easeIn`, `inert` and
      `aria-hidden`, with its rows as they were.
- [ ] `aria-expanded`, `onOpenChange`, the returned focus and Escape all change
      the moment it closes, however it was closed.
- [ ] The press outside that closes a menu still reaches the page, or is swallowed
      by a menu that shields it, exactly as today.
- [ ] Opened again during its Exit, the menu stands on its marked row and the
      leaving panel is gone.
- [ ] The two rows and the player's bottom bar stay raised until the panel has
      gone, and no longer.
- [ ] The player's chrome goes **Idle** no later than it does today.
- [ ] Under reduced motion the panel is gone at once.
- [ ] `npm run e2e` passes whole.

---

## Phase 8: Messages leave

**User stories**: 20, 24, and 26 and 46 for snackbars

### What to build

The snackbar queue marks an entry as leaving and drops it after the same time.
Demo: remove a title from Continue Watching, press _Undo_ twice quickly; it acts
once and the message slides out.

### Acceptance criteria

- [ ] A message leaves the same way however it goes: its time up, its ✕, its
      action, or taken back by its caller.
- [ ] While leaving it is `inert` and `aria-hidden`, and its action can't run
      again.
- [ ] Dismissing a leaving message again changes nothing, its time included.
- [ ] The action runs at once on the press, not after the Exit.
- [ ] The messages above it keep their order, and one raised meanwhile arrives as
      usual.
- [ ] Under reduced motion it is gone at once, and unmounting leaves no timer.
- [ ] `npm run e2e` passes whole.

---

## Phase 9: The Moving backdrop settles

**User stories**: 36 to 43

### What to build

`useClipPlayback` plays the clip twice and pauses it unseen; the **Detail
backdrop** only draws what it answers. Demo: switch on, open Solo; its clip fades
in slowly, plays twice and fades back to the still.

### Acceptance criteria

- [ ] The clip is still asked for 1.5 seconds after the page, and is revealed over
      `durReveal` once it is playing. It has no `loop`.
- [ ] Its first end plays it again; its second fades it out over 1.6 seconds on
      `easeInOut`, after which nothing plays or decodes.
- [ ] It pauses while the window is hidden, or while less than 15% of the page's
      first screenful is in view, and goes on from the same frame once seen. A
      pause is no play.
- [ ] A clip that comes due unseen waits, paused and undrawn; its reveal starts
      when it is seen.
- [ ] Nothing starts a settled clip again but a new visit to the page.
- [ ] A refused `play()` raises nothing and leaves the still.
- [ ] The marker is drawn only with a clip, beside the pinned layer, and takes no
      space and no press.
- [ ] Another title's clip starts from nothing. Under reduced motion there is no
      clip, as today.
- [ ] No clip is cut again, and nothing under `server/` changes.
- [ ] The `movingBackdrop` spec expects two plays and then the still; it may seek
      near the clip's end rather than wait through both.

---

## Phase 10: The walk

**User stories**: none new; it proves the rest in the built app

### What to build

The built app held against the prototype by eye, with a pointer, a keyboard and
reduced motion, two measurements in the journal, and the full end-to-end run.

### Acceptance criteria

- [ ] Checked against the prototype and written down: a card's lower edge, a
      carousel's first and last cards, a row's menu over the rows below it, and
      each kind of dialog, menu and message arriving and leaving.
- [ ] The same walk with the PC asking for reduced motion: nothing travels, and
      nothing is held.
- [ ] The journal records 500 cards scrolled with the pointer over them, before
      and after this step, and how it was counted. If it stutters, the fix and the
      numbers after it are recorded too.
- [ ] The journal records the turn between the clip's two plays: whether a frame
      is held, and for how long.
- [ ] It names what was not checked, a touch screen and the parents' PC included.
- [ ] The measurements leave nothing in the repo's own library, and no measuring
      code is committed.
- [ ] `npm run e2e` passes whole.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's step
      75 entry describes what was built and stays 🚧.
