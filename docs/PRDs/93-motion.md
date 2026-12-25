> **Initiative:** `motion`
> **Issue:** #898 (the PRD, step 75)
> **Design log:** `docs/design-logs/93-motion.md`
> **Handoff:** `docs/handoff/handoff-motion/`; phase 1 moves its prototype into `docs/handoff/`, corrected as the log's Q1 lists
> **Build order:** step 75, **Motion**. Client only: no migration, no route, no Setting, no server work, no new dependency.

## Problem Statement

FamilyFlix moves in ways that feel unfinished. Point at the lower edge of a poster and it lifts off the pointer, drops back and lifts again, flickering. The picture inside never reacts.

Dialogs, menus and messages arrive each at their own pace and then vanish in one frame. Screens just appear.

The **Moving backdrop** pops in behind the text and never stops, so something is always moving while my parents try to read.

## Solution

One feel for everything that moves. A card grows a little under the pointer and its picture slowly zooms, with no flicker. Dialogs, menus and messages arrive smoothly and leave the way they came. Every screen but the player fades in.

The Moving backdrop fades in slowly, plays twice, then settles back to its picture. It pauses while nobody can see it.

Nothing takes longer to use: whatever is closing is already closed, and only its picture is still fading. A PC that asks for reduced motion gets none of the travel.

## User Stories

### Cards

1. As a parent, I want a poster to stay under my pointer wherever I point at it, so that it never flickers.
2. As a parent, I want the card I point at to grow a little and stand out, so that I see which one I'm about to open.
3. As a parent, I want its picture to zoom slowly inside the frame, so that the library feels alive.
4. As a parent, I want movies, series, seasons, playlists and Continue Watching to answer in the same way, so that a card is always a card.
5. As a parent, I want pointing at a card's title to light up the card too, so that the whole of it reads as one thing to press.
6. As a parent, I want a card to sink at once when I press it, so that I know the press landed.
7. As a parent using the keyboard, I want the focused card to look as it does under the pointer, with its outline, so that I can see where I am.
8. As a parent on a touch screen, I want the press and no stuck hover, so that a card doesn't stay swollen after I tap it.
9. As a parent, I want a grown card to overlap its neighbours cleanly, so that nothing cuts across it.
10. As a parent, I want the first and last cards of a row, and their shadows, drawn whole, so that no edge is cut off.
11. As a parent, I want rows, arrows and headings to stay where they are, so that the home looks the same at rest.
12. As a parent editing Continue Watching or my playlists, I want the cards to stand still while their round buttons answer, so that I press the right thing.
13. As a parent, I want every poster in view painted at once, with no card-by-card entrance, so that opening a big library stays instant.

### Episode and playlist rows

14. As a parent, I want an episode row to deepen its shadow and light its edge without moving, so that a wide row doesn't jump about.
15. As a parent, I want a title's row in a playlist to do the same, so that both lists feel alike.
16. As a parent opening a row's ⋯ menu, I want the menu above the rows below it until it has faded, so that it never slips behind them.

### Dialogs, menus and messages

17. As a parent, I want every dialog to rise in and fade away in the same way, so that none of them startles me.
18. As a parent, I want the dimmed page behind a dialog to fade in and out with it, so that the light doesn't jump.
19. As a parent, I want every menu to drop open and fold back quickly, so that it feels light.
20. As a parent, I want a message in the corner to slide in and slide out, so that I notice it without a jolt.
21. As a parent, I want a closing dialog to keep its words while it fades, so that I never see an empty card.
22. As a parent, I want to press what's under a closing dialog or menu at once, so that the fade never makes me wait.
23. As a parent who opens a dialog again straight after closing it, I want it fresh, so that nothing typed or searched before is left in it.
24. As a parent who presses _Undo_ on a message, I want it to act once however fast I press, so that a fading message can't act twice.
25. As a parent using the keyboard, I want focus back where it was the moment a dialog or menu closes, so that I can carry on.
26. As a screen reader user, I want a closed dialog, menu or message gone at once, so that I'm not read something that has left.
27. As the maintainer waiting on a long delete or reset, I want its loader to fade in as the dialogs do, so that it belongs to the same app.

### Screens

28. As a parent, I want a new screen to fade in briefly, so that going from one to the next is gentle.
29. As a parent, I want going Back to work as fast as before and land where I was, so that the fade costs me nothing.
30. As a parent going from one season to another, I want only the content to change, so that the page doesn't blink.
31. As a parent pressing _Play_, I want the player to appear at once, so that the film starts without ceremony.
32. As a parent, I want sticky headers and corner buttons to stay put while a screen fades in, so that nothing slides.

### In the player

33. As a parent watching a film, I want the controls to fade in and out evenly, so that they don't distract from it.
34. As a parent reading subtitles, I want them to glide up when the controls appear, so that I don't lose the line.
35. As a parent, I want the **Up next card** and the player's notices to arrive as the dialogs do, so that the player feels like the same app.

### The Moving backdrop

36. As a parent, I want the clip to fade in slowly over the picture, so that it doesn't pop in as I start reading.
37. As a parent, I want it to play twice and then fade back to the picture, so that the page comes to rest.
38. As a parent, I want no visible cut between the two plays, so that my eye isn't drawn from the text.
39. As a parent who has scrolled down to the cast, I want the clip paused, so that nothing moves behind what I'm reading.
40. As a parent scrolling back up, I want it to go on from where it stopped, so that I don't miss the rest.
41. As a parent who switches to another window, I want the clip paused, so that the PC isn't working for nobody.
42. As a parent who opens the page again later, I want the clip to play again, so that each visit is the same.
43. As the maintainer, I want the clips already made to stay good, so that nothing is cut again.

### Reduced motion

44. As a parent whose PC asks for reduced motion, I want cards that neither grow nor zoom, so that nothing travels.
45. As that parent, I want the shadow, edge and colours to still change, so that I can see what I'm pointing at.
46. As that parent, I want dialogs, menus and messages to come and go at once, with no delay left over, so that the app stays prompt.

### Keeping it that way

47. As the maintainer, I want every timing written in one place, so that the next feature moves like the rest.
48. As the maintainer, I want a test that refuses a timing written anywhere else, so that the feel can't drift.

## Implementation Decisions

### The scale

- **The Motion tokens become**: `durInstant` 80ms, `durFast` 140ms, `durBase` 200ms, `durHover` 260ms, `durSlow` 320ms, `durScreen` 240ms and `durReveal` 900ms; `easeOut` to arrive, `easeIn` to leave, `easeInOut` for both. The **Welcome splash** keeps its own three curves and every time in its timeline.
- **Every shared arrival and exit is defined once**, with the global styles.
- **A Control's press stays 60ms.** `durInstant` is a **Card**'s press.

### Cards and rows

- **Three style fragments replace the lift**: one for the card's root, one for its frame, one for its art. The hover belongs to the root, so the title under a poster grows it too.
- **The numbers are the handoff's**: the frame to `1.035`, the art to `1.07` over 600ms, a sheen, a deeper shadow, a 1px accent ring, and `.985` when pressed. The scale, sheen and ring need a pointer that can hover; the press doesn't. A **Season card** has no zoom.
- **A Row card has its own fragment**: a deeper shadow and the accent line, and no travel. The code that held the lift off under an open menu goes.
- **The carousel makes room** for a grown card and its shadow, and gives the space back so that nothing around it moves.

### Arrivals

- A scrim, the **Busy overlay** and the **Dialog loader** take `durBase`; a dialog and a snackbar `durSlow`; a menu `durFast`. The player's chrome, notices, Up next card and subtitle shift take `durSlow`. The Toggle and the progress bar take `durBase`.
- The Chip and the Fab no longer rise. The Fab still swells to `1.05`.
- **The Screen fade is the Content frame's**, on whatever screen its outlet renders: opacity only, run as the screen mounts. No page knows of it, and a new screen gets it by default.

### Exits

- **`useExit`** (new hook, a deep module): a value or `null` in; what to draw, and whether it is leaving, out. It holds the last value for `durFast` after it goes, and holds nothing under reduced motion.
- **A thing on its way out is only a picture**: inert, hidden from assistive technology, its focus already returned and its caller already told.
- **The Modal and the Menu use it on what they draw themselves**, so every dialog and menu gets its **Exit** by being one. The Clear, Delete title and Add titles dialogs, mounted as they open today, gain an `open` prop, and their parents hold their subject with the same hook.
- **The snackbar queue marks an entry as leaving** and drops it after the same time.
- **Screens have no exit**, nor do the Up next card and the player's notices.

### The Moving backdrop

- **`useClipPlayback`** (new hook, a deep module): it plays the clip twice, pauses it while the window is hidden or less than 15% of the page's first screenful is in view, and answers whether the clip waits, shows or has settled. A pause is no play. `useBackdropClip` still answers which clip and when.
- **What is watched is a marker** one viewport tall at the top of the page, since the backdrop itself is sticky and never leaves the view.
- **`DetailBackdrop` only draws what the hook answers**: no `loop`, revealed over `durReveal`, settled over 1.6 s on `easeInOut`.
- **The clip's file is unchanged.** Its built-in fade is what makes the second play follow the first unseen.

### Settled here

Cases the log doesn't rule on, or that the code makes awkward:

- **The Modal holds everything it draws**: words, size and face, not its children alone. The **Export dialog** changes its face by props, and would otherwise fade out as the wrong one.
- **Opening again during an Exit is a new opening.** The leaving picture goes and the content starts afresh. Today a closed dialog's content is unmounted, and the **Add titles dialog** counts on that to open on _Movies_ with nothing searched.
- **Whatever stands above its surroundings for an open menu stays there until the panel is gone.** The menu tells its caller the moment it closes, so the two rows hold their place with `useExit` themselves. So does the player's bottom bar, which would otherwise drop the fading panel behind the Up next card or the subtitles.
- **The time an Exit is held is read from the `durFast` token**, not written a second time as a number. The exit animations hold their last frame, so nothing flashes back before it is removed.
- **A snackbar already leaving ignores a second dismissal**, and its action can't be pressed.
- **Under reduced motion a pressed card doesn't sink either**; its shadow still answers.
- **A clip that comes due while out of sight waits**, paused and unseen, until it is seen; its reveal starts then. A settled clip is never started again by a return to the window or the top of the page.
- **A refused `play()` is not an error.** A pause can interrupt it, so it is caught, and the still stays under the clip either way.
- **The marker is drawn only with a clip**, beside the pinned layer and never inside it, and takes no space and no press.
- **The carousel's added room takes no press** from the heading above it or the row below it.
- **The home's own Screen fade runs unseen under the Welcome splash**, which goes on fading the home in as it does now.

### Phases

1. **Prototype.** The handoff's files into `docs/handoff/` with the log's corrections, and `COMPONENT-SPEC.md`.
2. **Tokens and arrivals.** The scale, the shared arrivals, the guard, reduced motion, and every unit that only changes its timing.
3. **Cards and rows.** The Poster card first, then the other three, the two rows and the carousel.
4. **Screens.** The Screen fade.
5. **Exits.** `useExit` through the Modal, then the Menu, the three dialogs mounted as they open, and the snackbars.
6. **The Moving backdrop.** `useClipPlayback`, `DetailBackdrop` and its end-to-end spec.
7. **The walk.** The checks by eye, reduced motion, the full end-to-end run.

### Documents

The glossary and the checklist's entry were written in the grill-me. CLAUDE.md and the README don't change. Step 75 is ticked only after the refactor.

## Testing Decisions

- **What a good test proves.** What is drawn, what can be pressed, where focus is and what is announced, through a unit's public interface. A style is asserted as the cascade resolves it, never by reading a fragment's source. No test asserts on a hook's inner state.
- **The scale** (prior art: the theme suite), and **the structural guard** over its new values (prior art: the interaction states suite), whose 70ms clause goes.
- **The style-reading test helper learns two things**: rules under `(hover: hover)`, and a state on an ancestor. It leaves both out today, so a frame that answers its root's hover would pass unread. The log names only the first.
- **The fragments, the four cards and the two rows** (prior art: their own suites): rest, hover, keyboard focus, press, edit mode, reduced motion. The rows have no `transform`.
- **`useExit`**: held, dropped, opened again while leaving, reduced motion, unmounted while leaving.
- **The Modal, the Menu and the snackbar queue** (prior art: their own suites):
  - inert and hidden while leaving, then gone;
  - focus back and the caller told at once;
  - the content kept, and fresh on a new opening;
  - Escape and a press outside no longer theirs;
  - an action that runs once.
- **Rows and the player's bottom bar** stay raised until the menu's panel is gone.
- **The Content frame** (prior art: its own suite): the fade on a new screen, none between two seasons, none on the player.
- **`useClipPlayback`**, over a stubbed `IntersectionObserver`: two plays, both pauses, a pause that is no play, a clip due while unseen, nothing after it has settled, a refused play.
- **`DetailBackdrop`** (prior art: its clip suite): no `loop`, no marker without a clip, the reveal, the settle.
- **Units whose timing alone changes** keep their suites, with the new values.
- **End to end** (prior art: the Moving backdrop spec): it expects a loop today, and will expect two plays, then the still. It may seek near the clip's end instead of waiting through both plays. The whole run must pass, since every spec closes dialogs and menus.
- **By eye, against the prototype:** a card's lower edge, a carousel's first and last card, 500 cards scrolled, and the turn between the clip's two plays.

## Out of Scope

- Exits for screens, and slides of any kind.
- Cards that enter one after another.
- A Setting for less motion: the PC's own is honoured.
- Choosing a better scene for a clip, or any change to how clips are cut.
- The Welcome splash's timeline.
- Exits for the Up next card and the player's notices.

## Further Notes

- **A closed dialog stays in the page 140ms longer.** Suites that look for its text after closing must wait; those that ask by role see it gone at once.
- **The turn between the two plays may hold a frame** while the video goes back to its start.
- **Not measured:** 500 cards scrolling with the new hover, and that turn. Phases 3 and 6 measure them.
- **The initiative's name is reused.** Log 21's work was committed under `motion` too; where the two logs differ, log 93 holds.
