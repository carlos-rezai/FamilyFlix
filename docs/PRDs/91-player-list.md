> **Initiative:** `player-list`
> **Issue:** #880 (the PRD, step 73)
> **Design log:** `docs/design-logs/91-player-list.md`
> **Handoff:** none; phase 1 amends `feat.PlayerControls.dc.html`, `FamilyFlix.dc.html` and `COMPONENT-SPEC.md` first
> **Build order:** step 73, **Player list**. No migration, no new route, no server change, no new Setting, no new dependency.

## Problem Statement

While something plays, the only other titles in reach are the one before and the one after.

- **An episode five along takes five presses of _Next_**, each loading a player on the way. The other way is to leave the film for the Season page.
- **In a playlist nothing says what else is in it.** The chip reads _Friday family night · 3 of 9_, and the other eight can only be seen by leaving.

## Solution

One more button in the player, after _Next episode_. It opens a list of everything that can be played from there: _Episodes_ lists the whole show, season by season; _Playlist_ lists the playlist in playing order. The title playing is marked and in view.

Choosing a row plays it in place, just as _Previous_ and _Next_ do. Fullscreen, the audio, the subtitles and the volume carry over, the title resumes where it was left, and Back is still one step. A movie played by itself has no list, since there is nothing beside it.

## User Stories

### Opening the list

1. As a parent watching an episode, I want a button that lists the show's episodes, so that I can change episode without leaving the player.
2. As a parent in a playlist, I want the same button to list the playlist, so that I can see what is in it and what comes next.
3. As a parent, I want the button beside _Previous_ and _Next_, so that everything that changes title is in one place.
4. As a parent, I want it named _Episodes_ in a show and _Playlist_ in a playlist, so that I know what it will show me.
5. As a parent watching a movie by itself, I want no such button, so that I'm not offered a list of nothing.
6. As a parent playing a movie in a playlist, I want the button there, so that films and episodes work alike.
7. As a parent, I want the button in its place from the first moment, so that the others don't shift under my pointer.
8. As a parent, I want it disabled when there is nothing else to choose, so that I don't open an empty list.
9. As a parent, I want the film to start as fast as before, so that the list costs me no wait.

### Reading it

10. As a parent, I want the title playing marked and in view when the list opens, so that I know where I am.
11. As a parent, I want a show's episodes under a heading per season, so that I can find the one I mean.
12. As a parent, I want them in the order _Next_ plays them, so that the row under the marked one is what comes next.
13. As a parent, I want each row to say its season, number and title, so that I can tell episodes apart.
14. As a parent, I want an episode with no title listed by its number, so that it can still be chosen.
15. As a parent in a playlist, I want each row to say its film or its show, so that a mixed evening reads clearly.
16. As a parent, I want an episode that is in the playlist twice listed twice, with only the place I'm at marked, so that the list matches what will play.
17. As a parent, I want a long title cut short on one line, so that the list stays easy to scan.
18. As a parent with a long show, I want to scroll the list, so that every episode is in reach.
19. As a parent, I want the controls to stay on screen while the list is open, so that it doesn't vanish as I read.

### Choosing

20. As a parent, I want the title I choose to play at once in the same window, so that changing title is two presses.
21. As a parent in fullscreen, I want to stay in fullscreen, so that the evening isn't interrupted.
22. As a parent, I want the audio language, the subtitles and the volume I set to carry over, so that I set them once.
23. As a parent, I want the chosen title to resume where it was left, so that a half-watched episode isn't started again.
24. As a parent, I want the title I leave to keep its place, so that I can come back to it.
25. As a parent, I want the episodes I jump over left as they were, so that nothing is marked watched that we didn't watch.
26. As a parent, I want one Back to leave the player however many titles I chose, so that I get back to where I started.
27. As a parent, I want choosing the title already playing to shut the list and nothing else, so that a slip doesn't restart it.
28. As a parent in a playlist, I want the playlist to carry on from the title I chose, so that _Next_, the chip and tomorrow's _Continue_ all agree.
29. As a parent, I want the same episode chosen at its other place in the playlist to start from the beginning, so that it plays again as _Next_ would play it.
30. As a parent, I want to shut the list with Escape or a press outside it, so that I can look without choosing.

### By keyboard

31. As a keyboard user, I want to reach the button with Tab and open it with Enter, so that I don't need a mouse.
32. As a keyboard user, I want the arrows, Home and End to walk the titles and pass over the season headings, so that every stop is something I can play.
33. As a keyboard user, I want Escape to shut the list without leaving the player, so that I don't lose the film.
34. As a screen reader user, I want the season headings, and the title playing, announced, so that the list makes sense unseen.

### When something is wrong

35. As a parent on a title whose file is missing or whose drive is out of reach, I want the list to work from its **Player notice**, so that I can go straight to one that plays.
36. As a parent, I want a title whose file is missing listed like any other, so that the list and _Next_ never disagree.
37. As a parent, I want the film to play on if the list can't be read, so that a small fault stays small.
38. As a parent whose playlist was deleted meanwhile, I want an episode to list its show instead, so that the button still does something.
39. As a parent with the list open as a title ends, I want the next one to play as usual, so that a forgotten list doesn't stop the evening.

## Implementation Decisions

### The list

- **One button, one menu, and the hook that fills it.** It is built on `Menu`, as the **Audio picker** and the **Subtitle picker** are, so opening, dismissal and the keyboard walk are already there.
- **It is drawn exactly when Episode skip's pair is**, on the same `hasEpisodeSkip`. It is disabled until the list has landed, for good if its read failed, and when it holds a single title.
- **A show** is listed in series order, Season 0 first, under _Season N_ headings. **A playlist** is its **Playlist queue** in one section with no heading; **Loop** changes nothing.
- **A row says what the Title line will say** once it plays, without the show's name in a show.
- **No Watched marks, progress or Stills.** Those are the Season page's.
- **No key of its own.** `a` and `c` act on the film; nothing else in the player opens a menu by letter.

### Modules

- **`usePlayerList`** (new, the deep module here): the episode's read, the playlist's queue or `null`, and the router's navigate in; sections of rows out, each row with its label, whether it is the one playing, and its own `play`. Empty until the list lands or if it is refused. Behind it: which source applies, when to read, and the **Sideways move**. It keeps its answer between playback ticks.
- **`playerList`** (new, pure): the shapes of a row and a section, and a show's seasons turned into sections.
- **`titleLine`** (new, pure): the words the player's top bar uses, taken out of `Player` and widened to films and to an episode without its show.
- **`usePlaylistQueue`** gains `rows`, the whole queue. A row and a **Neighbour** share one move, which writes the **Playlist cursor** first.
- **`PlayerListMenu`** (new): the button and its `Menu`. It knows sections, not playlists; the name is handed to it.
- **`MenuHeading`** (new part of `Menu`): a named `separator` in the 12px uppercase **Group heading** face, which the roving focus walks past as it does `MenuDivider`.
- **`ListIcon`** (new primitive): three lines, each led by a dot.
- **`PlayerControls`** places the button after _Next episode_, before the volume. **`Player`** calls the hook and holds a third menu flag, so an open list holds the **Chrome** up.

### Reads and moves

- **A show's list comes from the series read the Series pages already use**, made once the episode's read has landed and apart from the opening reads. It is made again per episode, and skipped in a playlist unless the playlist turns out gone.
- **Choosing is the Sideways move _Previous_ and _Next_ make**: a `replace`, so what becomes of the title left is decided on the way out by the **Finish threshold**, as today.
- **The marked row does nothing but shut the menu.** The menu decides that, so neither source has to.

### Drawing

- The button is 44px with a 22px icon. The menu is 420px wide and up to `min(60vh, 480px)` tall, then scrolls. It hangs from the button's left edge and opens upward. Rows are one line, ellipsised.
- The pickers keep their own size.

### Settled here

Cases the log doesn't rule on:

- **The menu's children are one flat list**, headings and rows together. `Menu` counts its direct children, so rows wrapped per season would be walked as one.
- **A playlist of one title with Loop on** has its pair enabled and its list disabled: _Next_ plays it again, but there is nothing to choose.
- **A film whose playlist turns out gone** loses the button together with the pair, as the pair does today.
- **If the opening reads fail outright**, a show's list stays disabled, since the show isn't known. A missing file or an unreachable drive is not that case: the episode is still read, and the list works. In a playlist it works either way.
- **A list that lands after its player has gone** is dropped.
- **Choosing the marked row after the file has ended** still does nothing; Play starts it again, as today.

### Phases

1. **Prototype.** The button and menu in the two prototype files; `COMPONENT-SPEC.md`'s Icons, `Menu`, `PlayerControls` and Series sections, where _no in-player episode list_ goes.
2. **A show's list.** `ListIcon`, `MenuHeading`, `titleLine`, `playerList`, `usePlayerList`, `PlayerListMenu`. Demo: from S01E01, _Episodes_, S02E03 plays, still in fullscreen.
3. **A playlist's list.** `rows`, and the _Playlist_ name. Demo: from a film to an episode, the chip and the cursor following.
4. **The walk.** The end-to-end spec, the 500-episode measurement, the documents.

### Documents

The glossary and the checklist's entry were written in the grill-me. CLAUDE.md and the README don't change. Step 73 is ticked only after the refactor.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what is on screen, which row is marked, which address the player moves to, what is written to the cursor. No test asserts on which helper was called or on a hook's inner state.
- **`Menu`** (prior art: its own suite, `MenuDivider`'s cases): the arrows, Home and End walk past a heading, a heading first in the list included.
- **`titleLine`**, pure: a film, an episode, one untitled, one without its show.
- **`playerList`**, pure: seasons to headed sections in order, Season 0 first, exactly one row playing.
- **`usePlayerList`** (prior art: `useEpisodeSkip`): the show read once the episode lands, not in a playlist, and when the playlist is gone; a refused read is an empty list; a `replace` onto the chosen episode.
- **`usePlaylistQueue`** (prior art: its own suite): `rows` in playing order, an episode twice with one marked, the cursor written onto a chosen entry, the same title at another place opened from its beginning.
- **`PlayerListMenu`** (prior art: `AudioMenu`): the headings, the marked row focused on opening, choosing it does nothing, disabled with fewer than two rows.
- **`PlayerControls`**: absent for a movie by itself; its two names.
- **`Player`** (prior art: its audio picker and episode skip suites): the Chrome held up while the list is open; the list usable from a notice.
- **`PlayerScreen`**: the **Fullscreen surface** is the same element after a choice.
- **End to end**, a new `playerList.spec.ts` (prior art: `episodeSkip.spec.ts`):
  - from Tidewater's S01E01 choose S01E02, then one Back to the Season page;
  - in a playlist of Die Hard and Tidewater, choose the last episode from the film, the chip reading _3 of 3_.
- **Measured, not tested:** an open list of 500 episodes while the film plays. A `memo` on the menu is added only if it stalls.

## Out of Scope

- Watched marks, progress or Stills in the list.
- A search in the list.
- Adding, moving or removing a playlist's titles from the player.
- A list for a movie by itself, such as similar films.
- A key that opens the list.
- Skip-intro.

## Further Notes

- **This reverses two decisions.** Logs 22 and 86 kept an in-player list out; using **Episode skip** changed that. Skip-intro stays out.
- **One more read per episode**, of the whole show, whether or not the list is opened.
- **On a window narrower than about 1180px** the **Up next card** covers part of an open list in a title's last 15 seconds.
- **A title added to a playlist while it plays** is listed from the next sitting: the playlist is read once.
- **For the 500-episode measurement:** `Menu` finds each row's place by searching the list, so its work grows with the square of the rows. If the list stalls, look there as well as at the redraw on every tick.
