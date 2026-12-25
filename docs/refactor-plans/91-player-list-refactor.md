# Refactor plan: Player list, the button moved beside Fullscreen, an open menu above the Up next card, one upward menu for the player's three, one way for a suite to wait on the picture, and the docs that close step 73

> Source initiative: `player-list`, issue 880 (step 73).
> Shipped by issues 881 (the prototype amended), 882 (a heading in the menu),
> 883 (a show's list), 884 (a playlist's list), 885 (500 episodes measured) and
> 886 (the walk), `64a7da8a` to `accd1e4e`.
> Design log: `docs/design-logs/91-player-list.md`.
> PRD: `docs/PRDs/91-player-list.md` (880). Plan:
> `docs/PRDs/91-player-list-plan.md`.
> This is the initiative's closing round: it ticks **Player list** and closes
> issue 880. Filed as issue 887.
> The maintainer asked for the button's new place. The rest was planned alone,
> on the standing instruction: _keep the codebase consistent with our naming and
> code conventions, patterns and architecture._ Every other recommendation was
> approved in advance.

## Problem Statement

`player-list` shipped every phase of its plan. At `accd1e4e` the journal records
16142 passing tests across 1195 files (one skipped), a clean `tsc -b --force` and
fourteen passing end-to-end tests.

Read against log 91, its siblings and the house's rules, the behaviour is what
was decided, and no defect was found. After using it, the maintainer wants the
button somewhere else, and the build left four things a later session would trip
over.

### 1. The button is on the wrong side

Log 91 Q14 put it after _Next episode_, in the left group. The maintainer wants
it on the right, directly left of _Fullscreen_, with the **Subtitle picker** and
the **Audio picker** following to its left. The player's three menus then stand
together, and the left group is only what moves through the film, or on to the
next one, plus the volume.

### 2. In its new place the Up next card covers it

The **Up next card** sits 28px from the right and 150px up, 440px wide, above the
bottom bar and everything in it. A list opened beside _Fullscreen_ spans 80px to
500px from that same edge. In a title's last 15 seconds the card would therefore
lie over the list at every window size. Log 91 accepted this only on windows
narrower than about 1180px, with the list on the left.

The two pickers already have the same fault where their menus reach that high,
and a subtitle line is drawn over any open menu too.

### 3. The upward menu is written three times

`AudioMenu` and `SubtitleMenu` have the same styles line for line. The **Player
list**'s repeat them, and change only the size. The 89 refactor settled the same
thing for the menus that hang downward.

### 4. The suites wait on the picture by hand

- Finding the picture on a stream is written out in eight player suites, and
  moving it to a second in five.
- `runningOn` is in three of them. Issue 883 fixed a race in it: it answered once
  the `<video>` ran, before the screen had heard, so a move made in between was
  not saved. `Player.test.tsx` still waits the old way.
- `seenPlayingThenPaused` is in two end-to-end specs, word for word but for what
  it looks for on screen.

### 5. The prose and the documents

- `moveToEpisode`'s docblock names two callers and has three.
- `RowSpacer`'s says it pushes the CC pill, `TransportRow`'s that its sliders
  _join it next_, and `PlayerControls`' that the list's button stands beside the
  skip pair.
- The glossary, `COMPONENT-SPEC.md`, both prototype files and the feature
  checklist's step 73 all give the button's old place.
- The journal has entries for 885 and 886 but none for the build, 881 to 884.
- The release checklist has no _Player list_ step, and the feature checklist's
  row and step 73 read 🚧.

The README and CLAUDE.md do not change. Log 91 and the PRD are snapshots and stay
as they are.

### Considered and kept

- **`hasEpisodeSkip` deciding both the pair and the list.** They now stand apart,
  but log 91 Q15's rule holds: one is drawn exactly when the other is. A second
  flag would always carry the same value.
- **Disabled, not absent, until the list lands.** At the right end this costs
  nothing: the list and _Fullscreen_ are the last two, so neither moves when the
  pickers arrive to their left.
- **Three menu flags in `Player`.** A menu shuts on Escape or a press outside, not
  when focus leaves it, so two can be open at once.
- **`usePlaylistQueue`'s ref to the latest move.** The rows must hold still
  between ticks while a move belongs to the visit it is made from.
- **`playerList` holding the shapes and `sectionsFromSeasons`**, as `neighbour`
  holds a shape and what draws it.
- **No `memo` on the menu.** Issue 885 measured it.
- **`ChromeIconButton` and `SubtitleButton` in `PlayerControls`' styles**, where
  the menus already take them from.
- **The button's icon, names, size and rows, and the 420px panel.**

## Solution

One round in five groups, each leaving the suite green and the typecheck clean:

1. **The button beside _Fullscreen_**, prototype first.
2. **An open menu above the Up next card.**
3. **One upward menu**, and comments that agree with the code.
4. **The suites**: one way to wait on the picture.
5. **The documents** that close step 73.

Groups 1 and 2 are the only ones a household sees. The transport row becomes:

| Left group                                                          | Right group                                         |
| ------------------------------------------------------------------- | --------------------------------------------------- |
| Play, Back 10s, Forward 10s, Previous episode, Next episode, volume | Audio, CC, **Episodes** or **Playlist**, Fullscreen |

## Commits

Every commit is titled `<type>: [player-list] issue #887 <description>`.
Each runs the suites of the units it touches; each group ends on the full suite
and `tsc -b --force`. A RED suite is written only when its GREEN is the next
commit.

### Group 1: the button beside Fullscreen

1. **`docs:` the prototype amended.** In `feat.PlayerControls` the list's button
   and menu move out of the skip pair's block to directly before _Fullscreen_,
   under a condition of their own on the same flag. The menu hangs from the
   button's right edge, and the comments give the new place. The bottom bar
   stands above the **Up next card** while any of its three menus is open, fed by
   `FamilyFlix`. `COMPONENT-SPEC.md` follows in the `PlayerControls` row and the
   Series section's Player row. Driven in a browser: a show, a playlist, a movie
   by itself.
2. **`test:` RED, the new place.** In the `PlayerControls` suite the two claims
   _after Next, before the volume_ become: after the volume, after the Audio
   picker and the CC pill, directly before _Fullscreen_, under both names. A new
   case has neither picker, and the list still comes directly before
   _Fullscreen_. `PlayerListMenu`'s suite expects the panel on the right edge.
   The first-frame cases in `Player.playerList` and `Player.playlist` check the
   place against _Fullscreen_ rather than _Next_, which would pass either way.
3. **`feat:` GREEN, the list beside Fullscreen.** `PlayerControls` draws it there,
   and `PlayerListMenu` drops its left alignment for `Menu`'s default. The two
   docblocks that give its place are corrected here. Looked at in the app at
   1024 by 640: the whole panel is on screen.

### Group 2: an open menu above the Up next card

4. **`test:` RED, an open menu is on top.** `PlayerControls`' suite: told that a
   menu is open, the bottom bar's layer is above the card's and the subtitle
   line's; told that none is, it is where it was, under both. `Player.playerList`:
   in the last 15 seconds with the list open, card and list are both drawn, with
   the list's bar above; once the list shuts, the card is on top again and its
   _Cancel_ works; a file that ends with the list open still plays the next title.
5. **`fix:` GREEN, the bar is raised while a menu is open.** `PlayerControls`
   gains a required `menuOpen`, which `Player` already works out to hold the
   **Chrome** up. The pickers gain the same. The bar must stay shorter than the
   card's 150px, so that raising it covers nothing by itself: check its height in
   the app, about 142px by the styles.

### Group 3: one upward menu

6. **`refactor:` one menu over the bottom bar.** A `ChromeMenu` in
   `PlayerControls`' styles, beside the two button faces the menus already take
   from there: `Menu` opened upward, 54px up. `AudioMenu` and `SubtitleMenu`
   share a `PickerMenu` over it, at least 220px wide, and lose their own styles
   files. `PlayerListMenu` keeps its styles for its size and its row's label. The
   three suites pass unchanged.
7. **`refactor:` comments that agree with the code.** `moveToEpisode` names its
   third caller; `RowSpacer` parts the two groups; `TransportRow` says what it
   holds. No code moves.

### Group 4: the suites

8. **`test:` one way to wait on the picture.** `test-support/` gains
   `playerPicture`, in its own folder with its own test: `pictureOn` (the picture
   once it points at a stream), `runningOn` (once it runs and the screen has heard
   it), `moveTo` and `settle`. `Player.playerList`, `Player.episodeSkip` and
   `Player.playlist` use it.
9. **`test:` the other player suites use it.** `Player.upNext`, `Player.episode`
   and the `PlayerScreen` suites drop their copies. `PlayerScreen.subtitleChoice`
   keeps its own wait for _Back_ on top.
10. **`test:` `Player.test.tsx` waits for the screen.** Its waits for a running
    picture go through the same helper wherever a move or a press follows. A test
    that only claims the film started keeps its claim as written.
11. **`test:` one pause for the end-to-end specs.** `seenPlayingThenPaused` moves
    to `e2e/test-support/`, taking the **Title line** to look for, and both specs
    use it. `npm run e2e` green.

### Group 5: the documents

12. **`docs:` the glossary, the release checklist and the build's entry.**
    - **Player list** gives the new place. **Up next card** (updated): an open
      menu of the player's is drawn over it. **Audio picker** needs no change: it
      is still before CC.
    - The release checklist's _Play_ section gains _Player list_, on a show of
      two seasons and a playlist with a film in it. In fullscreen, with audio and
      subtitles chosen by hand, _Episodes_ is directly left of _Fullscreen_ and
      opens on the episode playing. An episode of the other season plays in its
      place, still in fullscreen, with both choices, and one Back reaches the
      Season page. In the last 15 seconds the open list is over the card, and
      shutting it shows the card. In the playlist the button reads _Playlist_,
      and the chip follows the choice. A movie by itself has no button.
    - The journal gains _Player list, the build (issues 881 to 884)_: what each
      slice shipped, and the judgement calls a later session needs. Those are:
      Season 0 first, because it is the order _Next_ walks; the title playing only
      shuts the menu; no watch marks; the show read apart from the opening reads,
      again for each episode.
13. **`docs:` step 73 is done.** The feature checklist's row and step 73 read ✅,
    with the step's _after Next episode_ now _beside Fullscreen_. The journal gains
    this round's entry: counts before and after, what each commit changed, what
    was kept, and the two answers of log 91 this round replaces (below).
    `npm run e2e` green. The commit's body closes 880 and this plan's issue.

## Decision Document

- **The order, right to left: _Fullscreen_, the Player list, CC, Audio.** CC and
  Audio keep the order they have between themselves.
- **This replaces log 91 Q14**, which kept the list out of the right group as
  being about how the film is shown. The right group is now the player's menus
  and _Fullscreen_. The log is not edited; the journal records it.
- **It also replaces that log's accepted trade-off** about the card covering the
  list on a narrow window. The rule is now: a menu opened by hand is drawn over
  what appears by itself.
- **Log 91 Q20 stands.** The card is still drawn under an open list and its
  seconds still run; at the end of the file the next title plays and the list
  goes with its player.
- **The bar is raised only while a menu is open.** Raised always, it would cover
  the subtitle line, which is drawn over the **Chrome** on purpose.
- **`PlayerControls` is told `menuOpen`; it doesn't work it out.** `Player` holds
  the three flags already, and the component decides nothing.
- **`Menu` itself doesn't change.** Opening upward is the player's alone.
- **`PlayerListMenu` keeps no alignment prop.** It has one caller and one place.
- **No route, wire shape, schema, setting, key or dependency changes.**

## Testing Decisions

- A good test checks what is seen from outside: the order of the buttons, which
  of two things is on top, what a press does. It does not check which styled
  component did it.
- Commits 2 and 4 are the only REDs. Commits 6 and 7 pass every suite unchanged.
- **Three claims change, all about place**: the button's place in the row, once
  for each name, and the panel's edge. No other claim is removed or weakened. The
  count is measured against 16142.
- The end-to-end specs find the button by name, so they pass before and after the
  move.
- jsdom lays nothing out, so commits 3 and 5 are also looked at in the real
  window, at 1024 by 640 and maximised.
- Prior art: the Audio picker's order cases in the `PlayerControls` suite;
  `Player.upNext` for the last 15 seconds; `makeEpisodeRead` for a test helper
  with its own test; the 89 refactor's `hungMenu` for commit 6.
- A lone failure under load in a suite the journal names is rerun alone before it
  is believed.

## Out of Scope

- **Moving the Up next card**, or shutting an open menu when it appears.
- **Watch marks, Stills or a search in the list; a key for it; skip-intro** (log
  91's _Out of scope_).
- **The `settle` copies outside the player's suites**, and the `decode()` race in
  the `.warm` suites.
- **The Folder picker importing a show as a film**, in the journal since 879 and
  not filed.
- **The older em dashes** in the touched files.

## Further Notes

- **Commit 5 carries the risk**: it changes what is on top for all three menus. If
  the bar proves taller than 150px in the app, stop and report rather than move
  the card.
- Commit 10 may show that a test passed only because of the race. If so, stop and
  report rather than edit the claim.
- Commits 6 to 11 change nothing a household sees.
- This plan files nothing else.
