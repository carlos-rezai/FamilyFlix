# Motion: handoff

Initiative `motion`, proposed step 75. A **Claude Design** handoff, written before the `grill-me`. It changes how everything moves, and it changes the **Moving backdrop** (step 74). It is a proposal: the _Open questions_ at the end are the grill's to settle. The prototype was linted and syntax-checked but not rendered, so expect small visual fixes.

## The problem

- The card hover lifts the poster 4 px, deepens its shadow and snaps the border to orange, all at once. It is the element that moves that is also the hover target, so the pointer can fall off the bottom edge and the card flickers. The art inside never reacts. The shadow is animated, a repaint on every frame.
- Hover styles are one-offs: about 30 different fills and borders, durations of 70, 120, 140, 180, 200, 260 ms, and CSS `ease` next to the token curve.
- Only entrances animate. A dialog pops, a menu pops, a snackbar slides, a screen simply appears.
- The Backdrop clip loops for as long as the page is open, behind the text, and its fade (280 ms after 1.5 s) reads as a pop.

## What changes

**Tokens** (`tokens.css`, `tokens/motion.ts`):

| Token           | Value                       | For                                     |
| --------------- | --------------------------- | --------------------------------------- |
| `--ease-out`    | `cubic-bezier(.22,1,.36,1)` | everything that arrives or moves        |
| `--ease-in`     | `cubic-bezier(.5,0,.75,0)`  | exits                                   |
| `--ease-in-out` | `cubic-bezier(.65,0,.35,1)` | what leaves and returns                 |
| `--dur-instant` | 80ms                        | a press                                 |
| `--dur-fast`    | 140ms                       | a colour, a small control, a menu       |
| `--dur-base`    | 200ms                       | a scrim, a fade                         |
| `--dur-hover`   | 260ms                       | a card's hover                          |
| `--dur-slow`    | 320ms                       | a dialog, a snackbar, the player chrome |
| `--dur-screen`  | 240ms                       | a screen arriving (opacity only)        |
| `--dur-reveal`  | 900ms                       | the Backdrop clip over its still        |

**Card hover** (`.ff-card`, `.ff-card-frame`, `.ff-card-img` in `tokens.css`; used by Poster, Continue, Season and Playlist cards). No lift:

1. The frame grows to `scale(1.035)` over `--dur-hover`. A scale only enlarges the hit area, so the pointer cannot fall off an edge.
2. The art inside zooms to `scale(1.07)` over 600 ms, slower than the frame, so it reads as depth (the Season card has no separate art layer and skips this).
3. A top sheen fades in (`::after`, a white 9% to 0% gradient over the top 45%).
4. A deeper shadow and a 1 px accent ring settle in. They are the frame's own `box-shadow`, which is in the frame because the frame clips its children.
5. Pressed: `scale(.985)` in `--dur-instant`.
6. Keyboard focus draws the same as hover. Only `@media (hover: hover)` gets the scale; a touch screen gets the press.
7. In an edit mode (Continue edit, Playlists edit) the card stands still, class `ff-card--still`; its round buttons answer.
8. The hovered card takes `z-index: 2` so it overlaps its neighbours cleanly.

**Everything else:**

- Dialogs (`ffPop`): rise 12 px and grow from `.97`, `--dur-slow`. Scrims (`ffFade`): `--dur-base`. Menus (`ffMenu`): `--dur-fast`, from `-6px` and `.97`. Snackbars (`ffSnackIn`): rise 14 px, `--dur-slow`. All use `--ease-out` and are defined once, in `tokens.css`.
- Screens: `ffScreen`, a fade of `--dur-screen`, on the router's screen imports (not the Player). Opacity only: a transform would break the sticky headers.
- Chip no longer rises 1 px; Fab no longer rises 2 px (it still swells to `1.05`). IconButton keeps `1.06`.
- The Toggle, the player chrome, the progress bar and the playing-bar shift use the tokens instead of `ease` and ad-hoc milliseconds.
- Reduced motion: a global rule makes every animation and transition about 0 ms and takes the card scale and zoom away. Colours still change.
- The app adds **exits** at `--dur-fast` with `--ease-in` (dialog, menu, snackbar, screen). The prototype draws what mounts.

## Moving backdrop, changed (amends log 92)

1. **A slower reveal.** The clip fades in over `--dur-reveal` (900 ms), not 280 ms, still after the page has drawn for 1.5 s.
2. **It plays twice, then settles to the still.** `<video muted autoPlay playsInline>` without `loop`; `onEnded` counts, and after the second play the clip fades out over 1.6 s (`opacity` on the element, `--ease-in-out`) and is paused. The page keeps its still. About 22 s of motion per visit, and nothing decoding after.
3. **Pause when it is not seen**: on `visibilitychange` (window hidden) and when an `IntersectionObserver` says less than 15% of the page's top (the backdrop) is in view; it resumes in view if it has not finished.
4. **The file is simpler.** Without a loop there is no loop point, so `clipArgs` drops the `xfade` (log 92 Q7) and the 11 s read becomes 10. The clip is cut from the Frame point for 10 s with no fade; the page fades it. An **Uploaded component** without `xfade` no longer matters, only `libx264`.
5. The Settings row text is unchanged.

The prototype stands in for the video with a drifting light, `ffClipPlay` (22 s) and `ffClipDrift` (4 alternations), so you can see the reveal, the hold and the settle.

## Prototype steps

1. Hover a poster in the grid, then the Continue row, an Episode's Season card and a Playlist card. Press one.
2. Open Settings, switch Moving backdrop on, open a movie: still, then the clip fades in slowly, plays about 20 s, and fades back out.
3. Open and close a dialog (New playlist), a menu (⋯ on a row), a snackbar (add to a playlist); move between screens.
4. In the browser's reduced-motion setting: nothing travels.

## Files

Changed: `tokens.css`; the cards `mol.PosterCard`, `mol.ContinueCard`, `mol.SeasonCard`, `mol.PlaylistCard`; `prim.Chip`, `mol.Fab`, `mol.Snackbar`, `prim.Toggle`, `mol.EpisodeRow`, `feat.PlayerControls`; every file that defined `ffPop` or `ffFade` locally (the dialogs and menus); `page.MoviePage`, `page.SeriesPage` (the clip); `FamilyFlix.dc.html` (screens); `COMPONENT-SPEC.md` section 2a and the Backdrop clip.

## Where it goes in the code

`src/tokens/motion.ts` and the global stylesheet carry the tokens and the card classes; a `Card` class or CSS module shared by the four cards (not four copies). `DetailBackdrop` + `useBackdropClip`: the play count, the two pause conditions and the fade out. `server/src/playback/clipArgs`: drop `xfade`. The exits are a shared hook, `useExit`, that keeps a dialog, menu or snackbar mounted for `--dur-fast` after it closes.

## Open questions

1. Card zoom: `1.035` frame and `1.07` art are my numbers. Calmer (`1.02`/`1.04`) or bolder?
2. Play count: twice (as drawn), once, or three times? Should it play again after the page has been open for a while, or on a mouse move over the backdrop?
3. Pause threshold: 15% in view; or pause as soon as the first row of content covers the title?
4. Screen fade for every screen, or only Browse, detail and Settings? A slide for forward navigation and a fade for Back?
5. Stagger: should a grid's cards fade in one after another on first load (about 24 ms apart, the first 12 only)?
6. The Backdrop clip's file: 10 s with no fade (as drawn here) or still 11 s with the fade for a Series?
7. Exit animations: do all dialogs get them, or only the dismissible ones?
8. Brightest-of-three sampling for the clip (my earlier suggestion, not drawn): worth the extra seconds in the sweep?
