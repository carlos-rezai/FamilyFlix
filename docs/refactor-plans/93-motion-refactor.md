# Refactor plan: Motion, one way to be on an Exit, whole fragments for the cards and the rows, a clip hook that takes its marker, the suites' shared doubles, and the docs that close step 75

> Source initiative: `motion`, issue 898 (step 75).
> Shipped by issues 899 (the prototype amended), 900 (the scale and the
> arrivals), 901 (the cards), 902 (the rows), 903 (the screens), 904 (dialogs
> leave), 905 (menus leave), 906 (messages leave), 907 (the clip settles) and 908
> (the walk), `d9ee0c06` to `359db4b1`.
> Design log: `docs/design-logs/93-motion.md`.
> PRD: `docs/PRDs/93-motion.md` (898). Plan: `docs/PRDs/93-motion-plan.md`.
> This is the initiative's closing round: it ticks **Motion** and closes issue 898. Filed as issue 909.
> Planned alone, every recommendation approved in advance, on the standing
> instruction: _keep the codebase consistent with our naming and code
> conventions, patterns and architecture._

## Problem Statement

`motion` shipped every phase of its plan. At `359db4b1` the journal records
16599 passing tests across 1231 files (one skipped), a clean `tsc -b --force`
and fifteen passing end-to-end tests.

Read against log 93, its siblings and the house's rules, the behaviour is what
was decided, and no defect was found. The build left five things a later session
would trip over. None of them is seen by a household.

### 1. What an Exit is, is written three times

Dialogs, menus and messages were built one after another, and each spells the
same contract for itself:

- **The hold.** `useExit` and `SnackbarProvider` each work out `durFast` in
  milliseconds. Changing how long an **Exit** is held means changing both, and
  the journal leaves exactly that question open.
- **The way out.** `Modal`, `Menu` and `Snackbar` each write the leaving
  animation: some keyframes, `durFast`, `easeIn`, the last frame held.
- **Only a picture.** The same `inert` and `aria-hidden` pair is on all three.
- **Letting go of focus.** All three blur whatever inside the leaving thing still
  has focus.
- **Still drawn.** `EpisodeRow`, `PlaylistItemRow` and `PlayerControls` each ask
  `useExit(menuOpen || null).shown !== null` to stay raised until a menu's panel
  has gone. It is right, and it takes a minute to read.

### 2. The Card fragments leave two pieces to their callers

- A card in an edit mode is written twice, in `ContinueCard` and `PlaylistCard`:
  the frame's rest and no pointer. The prototype has a name for it,
  `.ff-card--still`; the code doesn't.
- `cardRoot` carries the keyboard outline. `rowCard` tells its caller to add
  `cardFocus`, and both rows do.

### 3. `useClipPlayback` hands out a ref that its only caller has to fill

The marker lies outside the pinned layer that holds the video, so
`DetailBackdrop` already has the element when the hook runs. It gets it into the
hook's `markerRef` with `useImperativeHandle`, which is for something else.

### 4. The suites

- Fourteen suites work out the hold from the token, seven of them with the same
  one-line `wait`.
- A system that asks for reduced motion is stubbed by hand in six, three of them
  new.
- `animationOf` is written out in the `Modal`, `Menu` and `SnackbarProvider` exit
  suites.
- The four card suites repeat the raised shadow, and three of them the search for
  what zooms.

### 5. Comments and documents that no longer agree with the code

- `DetailBackdrop`'s art layer says its height is _both pages'_; four pages draw
  it. `durFast`'s comment leaves out every **Exit**. A docblock in the
  `SeasonCard` suite and one in `movingBackdrop.spec.ts` were added to without
  being rewrapped.
- The glossary's **Screen fade** doesn't say that the home the welcome opens has
  none: the **Home layer** fades it in.
- The release checklist has no _Motion_ step, and its _Moving backdrop_ step still
  looks for _no seam where the clip loops_. The feature checklist's step 74 says
  the clip loops. Its row for this step reads ⏳ and step 75 reads 🚧.

The README, CLAUDE.md and `COMPONENT-SPEC.md` do not change. Log 93 and the PRD
are snapshots and stay as they are.

### Considered and kept

- **`Modal` and `Menu` each count their openings.** One is told by a prop and the
  other by its own press, no other caller of `useExit` needs the count, and there
  are two of them, not three.
- **`SnackbarProvider` not on `useExit`.** The hook holds one value and the stack
  is a list, as log 93 Q14 decided. They share the hold, not the mechanism.
- **How long an Exit is held.** The walk saw its last frame or two lost, and
  nobody has judged whether that shows. Log 93 Q14 set `durFast` exactly. This
  round makes it one line to change, and leaves it the maintainer's to decide.
- **The four card roots.** A `div` or a `button` with different roles; log 93 Q5
  ruled out a `Card` component.
- **`SETTLE` in `DetailBackdrop`, and 600ms in `cardArt`.** Each is spelled once,
  where it is used, on purpose.
- **`fadesScreen` in the welcome's context.** The **Content frame** has no other
  way to know that the splash fades this home in.
- **The two rows' own `Root`s.** They differ in padding and in the current edge.

## Solution

One round in five groups, each leaving the suite green and the typecheck clean:

1. **The Exit**: one hold, one way out, one picture, one letting go, one name for
   _still drawn_.
2. **The fragments**: a card that stands still, and a row that is whole.
3. **The clip**: the hook takes its marker.
4. **The suites**: four shared helpers.
5. **Comments and documents** that close step 75.

No pixel, timing, route, setting, dependency or component prop changes.

## Commits

Every commit is titled `<type>: [motion] issue #909 <description>`. Each
runs the suites of the units it touches; each group ends on the full suite and
`tsc -b --force`. There is no RED: nothing here changes what the app does.

### Group 1: the Exit

1. **`refactor:` one hold for every Exit.** `useExit` exports the hold it already
   works out, as `EXIT_MS`, and `SnackbarProvider` imports it in place of its own.
   The `useExit` and `SnackbarProvider` suites pass unedited.
2. **`refactor:` one way out.** `styles/` gains `exitAnimation(keyframes)`, in its
   own folder with its own test, beside `interactionStates`: the named keyframes
   over `durFast` on `easeIn`, the last frame held. It takes only the four exit
   keyframes `GlobalStyle` defines. The Modal's scrim and card, the Menu's panel
   and the Snackbar's card use it, and the Modal's own `leave` goes.
3. **`refactor:` one picture.** `utils/` gains `pictureProps(leaving)`, with its
   test: `inert` and `aria-hidden` while leaving, and neither otherwise. The three
   spread it on the element that carries the pair today.
4. **`refactor:` one letting go of focus.** `utils/` gains `releaseFocus(element)`,
   with its test: if the focus is inside the element it falls to the page, and
   otherwise, or with no element, nothing happens. `Modal` and `Menu` call it where
   they blur now, after focus has been handed back. The snackbar stack calls it for
   each entry that is leaving, in the layout effect it has.
5. **`refactor:` a name for still drawn.** `hooks/` gains `useStillDrawn(open)`, in
   its own folder with its own test: true while something is open and until its
   **Exit** is over, by way of `useExit`. The two rows and the player's controls
   call it, and their `$raised` reads as what it is.

### Group 2: the fragments

6. **`refactor:` a card that stands still.** `interactionStates` gains `cardStill`,
   named after the prototype's `.ff-card--still`: the frame's rest, and no pointer.
   `ContinueCard` and `PlaylistCard` drop their `inert`. `cardFrameRest` is then
   used only inside the module and is no longer exported. The reason the hover is
   left out, and not only starved of the pointer, moves to the fragment.
7. **`refactor:` a Row card carries its outline.** `rowCard` includes `cardFocus`,
   as `cardRoot` does, and the two rows compose one fragment. `cardFocus` stays
   exported for its own suite. The row suites pass unedited; the fragment's suite
   gains one claim, the outline.

### Group 3: the clip

8. **`refactor:` the clip hook takes its marker.** `useClipPlayback(marker)` is
   given the element it watches, and `markerRef` leaves its answer. `DetailBackdrop`
   passes the marker straight in, and the `useImperativeHandle` goes. The hook's
   suite changes the small page it mounts and none of its claims; the
   `DetailBackdrop` clip suite passes unedited, and so does `movingBackdrop.spec.ts`.

### Group 4: the suites

9. **`test:` the suites read the hold from the hook.** The thirteen suites other
   than `useExit`'s import `EXIT_MS`. `useExit`'s keeps its own reading of
   `durFast`: it is the one that says how long the hold is. `src/test-support/`
   gains `tickClock(ms)`, with its test, the synchronous sibling of `advanceClock`, for
   the seven that wrote it as `wait` and for `SnackbarProvider`'s own copy.
10. **`test:` one stub for reduced motion.** `src/test-support/` gains
    `stubReducedMotion()`, with its test: a `matchMedia` that says yes to
    `REDUCED_MOTION_QUERY` and no to everything else, called inside the test that
    needs it. The `useExit`, `Menu` and `SnackbarProvider` exit suites,
    `useBackdropClip`'s and the welcome's two use it. `prefersReducedMotion`'s own
    suite keeps its double, because it tests that very query.
11. **`test:` one reading of an animation.** `src/test-support/` gains
    `animationOf(element)`, with its test, for the three exit suites.
12. **`test:` the cards read one way.** `src/test-support/` gains `cardPicture`,
    after `playerPicture`, with its test: the raised shadow, and what inside a frame
    zooms while its card is in a given state. The four card suites use it and keep
    every claim. The fragments' suite keeps its own numbers, since it is where they
    are held.

### Group 5: comments and documents

13. **`refactor:` comments match the code.** The art layer's docblock, `durFast`'s
    comment, the `SeasonCard` suite's docblock and the spec's. No code moves.
14. **`docs:` the glossary and the release checklist.**
    - **Screen fade** (updated): never the home the welcome opens, which the **Home
      layer** fades in. **Exit** (updated): its length is `EXIT_MS`, `durFast`, for
      all three. **Card** (updated): in an edit mode it stands still, `cardStill`.
      **Row card** (updated): `rowCard` carries the outline.
    - The release checklist's _Moving backdrop_ step now says that the clip fades
      in, plays twice with no seam between the plays, and settles to the still.
    - Its _Play_ section gains _Motion_, on the installed app, made of what the walk
      could not check. On the parents' PC: a long Genre page scrolled with the
      pointer over it, and dialogs, menus and messages closing without a visible
      jump. In the player: the notices, and the _Audio_ and _CC_ menus. The Busy
      overlay, the Dialog loader and an error message. A real film's clip at the
      turn between its two plays. A touch screen, if there is one.
15. **`docs:` step 75 is done.** The feature checklist's row and step 75 read ✅, and
    step 74 no longer says the clip loops. The journal gains this round's entry:
    counts before and after, what each commit changed, what was kept, and the
    question about the hold, still open. The commit's body closes 898 and this
    plan's issue.

## Decision Document

- **The hold lives in the hook that owns the Exit**, not in the tokens. A token is
  a CSS value; `EXIT_MS` is that value as a timer needs it. If it is ever held a
  frame longer than the animation, only this line and `useExit`'s suite change: the
  last frame is held already, so nothing would jump.
- **The way out is a fragment in `styles/`**, where the house keeps what several
  units draw alike. It is not in `interactionStates`: an Exit is not a hover, a
  press or a focus.
- **`pictureProps` and `releaseFocus` are utils.** `swallowNextClick` and
  `stopHeldKey` are the precedent for small helpers that touch the DOM.
- **`useStillDrawn` is a hook of its own** because three units in two layers ask
  it. `useExit` keeps its shape: `shown` and `leaving`.
- **`ClipPlayback` loses `markerRef`**, which log 93's sketch drew. The decision it
  served, to watch a marker that scrolls away, stands. The marker is an element,
  never `null`: the clip is drawn only once there is one.
- **No component's props change**, nor what `SnackbarProvider` offers its callers.
- **Log 93 stands whole**: no answer of it is replaced.

## Testing Decisions

- A good test checks what is seen from outside: what is drawn and for how long,
  what can be pressed, where focus is, whether the video plays. It does not check
  which helper did it.
- **Groups 1 and 2 change no claim in any suite.** The exit suites of `Modal`,
  `Menu`, `SnackbarProvider`, `ExportModal`, `LibraryTree` and `PlaylistPage`, and
  the _while its menu leaves_ blocks of both rows and the player's controls, are the
  net, and they pass unedited until group 4.
- **Group 4 changes how suites are set up and read, never what they claim.** The
  unit count, measured against 16599, grows only by the new units' own tests and
  `rowCard`'s one claim.
- The structural guards over the shipping tree must stay as they are: no duration
  or curve outside the tokens, 60ms and 600ms once each.
- After commit 8 the `movingBackdrop` spec is run alone; after commit 13,
  `npm run e2e` whole, on a quiet PC.
- Prior art: `interactionStates` for a fragment with its suite; `prefersReducedMotion`
  and `swallowNextClick` for the utils; `useSettledText` for a small hook;
  `advanceClock` and `stubResizeObserver` for helpers that replaced copies.
- A lone failure under load in a suite the journal names is rerun alone before it is
  believed. `LibraryTree.find` is the latest of them.

## Out of Scope

- **Holding an Exit longer than `durFast`**, which is the maintainer's to judge by
  eye.
- **Exits for screens, the Up next card and the player's notices**, refused or
  accepted by log 93.
- **A focused Continue card covering the sides of its outline**, and **a hovered
  poster's shadow over its title**: both are the prototype's numbers.
- **Measuring on the parents' PC**, which is a release step here, not a commit.
- **The Welcome splash's own times**, and the loops'.
- **The older em dashes** in files this initiative only touched.

## Further Notes

- **Commit 4 carries the only risk.** The order matters: focus is handed back first,
  and only what is left inside is let go. The exit suites hold it. If one needs an
  edit to pass, stop and report rather than edit the claim.
- In commit 2 the exit must still come after the arrival in each unit's styles, or
  the arrival wins. The three exit suites read the cascade, so they would say so.
- If a helper of group 4 makes a suite longer or harder to read, that suite keeps its
  own, and the journal says which and why.
- This plan files nothing else.
