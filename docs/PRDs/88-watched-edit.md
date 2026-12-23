> **Initiative:** `watched-edit`
> **Issue:** #821 (the PRD, step 70)
> **Design log:** `docs/design-logs/88-watched-edit.md`
> **Handoff:** `docs/handoff/handoff-watched-edit/README.md`; where it and the log differ, the log wins. Phase 1 carries its prototype into `docs/handoff/` first
> **Build order:** step 70, **Watched edit**. No migration, three new routes, two removed, no new Setting, no new dependency.

## Problem Statement

A show is marked watched in three places, and none of them is quick to read or safe to press.

- Each episode ends in a small square box. A square says _select this row_, not _watched_, and it can't show an episode that is half watched.
- The **Season page** has one button whose label flips between _Mark season watched_ and _Mark season unwatched_, so what a press does depends on something my parents have to notice first. The **Series page** has a check with no word on it.
- A slip can't be taken back. One press on a half-watched episode, or on a half-watched film, throws its **Resume position** away for good.

And some things can't be done at all: joining a show at season 3 and saying _everything before this is watched_, clearing one episode's progress, or starting a season or a show from nothing.

## Solution

**Watched edit**: marks that read at a glance, cover more than one episode, and can be taken back.

- Every **Episode row** ends in a round **Watched button**: an empty ring, a ring filled as far as the episode was watched, or a filled disc with a check. One press flips it.
- Beside it a ⋯ opens the **Episode menu**: _Mark as watched_ or _Mark as unwatched_, _Mark everything up to here as watched_, and, on an episode in progress, _Start over (clear progress)_.
- The Season page gets **Watched ▾** and the Series page's check opens the same kind of menu: mark all of it as watched, or reset it.
- Every menu action says how many episodes it changed and offers _Undo_ for 7 seconds. So does the round button, and the **Movie detail page**'s check, whenever the press costs a Resume position.
- _Other seasons_, at the foot of the Season page, shows each season's poster card in place of a name pill.

## User Stories

### Reading an episode

1. As a parent, I want an unwatched episode to end in an empty ring, so that I can see I haven't seen it.
2. As a parent, I want an episode I stopped in the middle of to show a ring filled as far as I got, so that I can see where I am in a season.
3. As a parent, I want a watched episode to show a filled disc with a check, so that watched is unmistakable.
4. As a parent, I want an episode stopped near its very end still to look in progress, so that the ring and the _Resume_ line agree.

### Marking one episode

5. As a parent, I want one press on the round button to mark an episode watched, so that the common case stays one press.
6. As a parent, I want a press on a watched episode to mark it unwatched, so that I can correct it in the same place.
7. As a parent, I want the button and the ⋯ never to start the episode, so that marking doesn't open the player.
8. As a parent, I want a press on the rest of the row to play the episode as before, so that nothing I know changes.
9. As a parent, I want the button's tooltip to say what the state is and what a press does, so that I needn't guess.
10. As a parent, I want no message when a press costs nothing, so that ticking off a few episodes stays quiet.
11. As a parent, I want _Mark as watched_ or _Mark as unwatched_ in the ⋯ as well, in words, so that I can find it without knowing the ring.
12. As a parent, I want _Mark as unwatched_ to do exactly what the button does, so that the word means one thing.

### Marking many

13. As a parent, I want _Mark everything up to here as watched_ on any episode, so that joining a show at season 3 takes two presses.
14. As a parent, I want it to reach back across seasons and include the episode I opened it on, so that _up to here_ means what it says.
15. As a parent, I want the specials left out when I use it on a regular episode, so that nothing I haven't spoken for is marked.
16. As a parent, I want it on a special to cover the specials up to that one, so that it works there too.
17. As a parent, I want _Mark season as watched_ under **Watched ▾**, so that a season seen elsewhere is one choice.
18. As a parent, I want _Mark series as watched_ under the Series page's check, so that a whole show is one choice.
19. As a parent, I want each item to say what it does whatever the state is, so that a label never flips under me.
20. As a parent, I want an episode I'm watching a second time left alone by a bulk mark, so that I don't lose my place in it.

### Clearing

21. As a parent, I want _Start over (clear progress)_ on an episode in progress, so that it begins at the beginning next time.
22. As a parent, I want _Start over_ to stay on the page and play nothing, so that clearing isn't watching.
23. As a parent, I want _Start over_ offered only when there is progress to clear, so that the menu stays short.
24. As a parent, I want _Reset season_ and _Reset all seasons_ to clear the marks and the progress, so that we can watch a show again from nothing.
25. As a parent, I want a reset drawn in the danger colour, so that I see it takes something away.
26. As a parent, I want the play button to offer the first regular episode after a reset, not a special, so that starting again starts in the right place.

### Undo

27. As a parent, I want a message counting the episodes a menu action changed, so that I know what happened.
28. As a parent, I want _Undo_ on that message for 7 seconds, so that a slip costs one more press.
29. As a parent, I want _Undo_ to bring back each episode exactly as it was, its place included, so that nothing is lost.
30. As a parent, I want _Undo_ when I press the ring of a half-watched episode, so that a slip there doesn't cost me my place.
31. As a parent, I want _Undo_ when I press the check on a half-watched film, for the same reason.
32. As a parent, I want no confirm dialog, a whole show included, so that marking stays quick.
33. As a parent, I want the message gone when I make another mark, so that _Undo_ always means the last thing I did.
34. As a parent, I want the message to stay when I move to another season, so that I can still take back what I did in this one.
35. As a parent, I want the message to go when I leave the page, so that it doesn't follow me into the player.
36. As a parent, I want a mark to stay when I close its message with ✕, so that closing isn't undoing.
37. As a parent, I want an action with nothing to do to say so, so that I know my press was heard.
38. As a parent, I want a mark that couldn't be saved put back on screen, so that the page never claims what isn't so.
39. As a parent, I want an undone mark not to move the show in the **Continue Watching row**, so that the row reads as before.

### Other seasons

40. As a parent, I want _Other seasons_ to show each season's poster and how much of it is watched, so that I can pick one by eye.
41. As a parent, I want a press on a season's card to open that season at its top, so that moving about is one press.
42. As a parent, I want Back to go to the series however many seasons I moved through, so that I never step back through each.
43. As a parent with a one-season show, I want no _Other seasons_ at all, so that there is no empty heading.

### Keyboard and accessibility

44. As a parent with a keyboard, I want the button and the ⋯ to be tab stops of their own, so that I can mark without a mouse.
45. As a parent with a keyboard, I want the focus to move into an open menu, the arrow keys to walk it and Escape to close it, so that these menus work like the others.
46. As a parent with a keyboard, I want the focus back on the button that opened the menu, so that I can go on from where I was.
47. As a screen-reader user, I want each button and ⋯ to name its episode, _Watched · S02E04_ and _More for S02E04_, so that I know which row I am on.
48. As a screen-reader user, I want the Watched button to say whether it is on, and the menu buttons to say they open a menu, so that I know what a press does.
49. As a screen-reader user, I want the count and the _nothing to do_ answer announced, so that I hear what happened.

### The library behind it

50. As the maintainer, I want a mark over many episodes written all or not at all, so that a show is never left half marked.
51. As the maintainer, I want one press to rewrite the **Library sheet** once, so that marking a show doesn't write it a hundred times.
52. As the maintainer, I want a long-running show of over a thousand episodes to be marked and undone, so that no show is too big.

## Implementation Decisions

### The rules

- **A Watch mark** is what a press asks for: `watched`, `unwatched` or `reset`. **A Watch state** is what is stored: **Watched**, **Resume position** and **Last watched at**. Both types are shared by the two build targets.
- **Which episodes change:** for `watched` those not Watched; for `unwatched` the Watched ones; for `reset` the Watched ones and any with a position. The rest aren't touched, not even their stamp.
- **What it writes:** `watched` sets the flag, clears the position and stamps Last watched at. `unwatched` clears the flag alone. `reset` clears the flag and the position. Neither of the last two stamps.
- **Up to here** is every regular episode up to and including one, across seasons, Season 0 left out; from a special, the specials up to it.
- **The client's Next episode takes the server's rule** for specials (log 61): regular episodes first. Without it a reset show would offer _Play S00E01_ until the page is read again.

### The server

- **The series watch slice** gains `markEpisodes(seriesId, ids, as)`, which answers the changed episodes' earlier Watch states, or `null` when the series doesn't hold every id; and `restoreEpisodes(seriesId, states)`, which sets each exactly and answers whether it did. Each is one transaction, so a foreign id writes nothing. An id named twice counts once.
- **The movie watch slice** gains `restoreWatchState(id, state)`.
- All three are wrapped as a change to the title, so one press tells the Library sheet's writer once.
- **`setSeasonWatched` and `setSeriesWatched` go**, with their routes and wire calls: nothing calls them any more. `setEpisodeWatched` stays for the silent press and the player.

| Route                                     | Body                              | Answers                                         |
| ----------------------------------------- | --------------------------------- | ----------------------------------------------- |
| `POST /api/series/:id/watch-marks` new    | `{ ids: string[], as }`           | `{ before: EpisodeWatchState[] }`, `400`, `404` |
| `POST /api/series/:id/watch-states` new   | `{ states: EpisodeWatchState[] }` | `{ states }`, `400`, `404`                      |
| `POST /api/movies/:id/watch-state` new    | `WatchState`                      | the same, `400`, `404`                          |
| `POST /api/series/:id/watched`            |                                   | removed                                         |
| `POST /api/series/:id/seasons/:n/watched` |                                   | removed                                         |

- A body of the wrong shape is a `400`: an empty list, an unknown mark, seconds that aren't whole or are below 0, a stamp that is neither an ISO string nor `null`. An unknown title, the other kind's id, or an id that isn't that series' episode is a `404`.
- **The router's JSON limit goes to `1mb`.** The default holds about 800 Watch states.

### Molecules

- **`WatchedButton`** (new) takes `status`, `percent`, `rowLabel` and `onToggle`: a round 36px `IconButton` to the prototype's numbers, named _Watched · S02E04_ with `aria-pressed`, its tooltip saying the state and the press.
- **`EpisodeRow`** loses the box and gains `menuItems`, a list of `{ label, onSelect }`. Its episode carries `status` in place of `watched`, and the row no longer works _in progress_ out from the percent. One wrapper stops the click and the activation keys of everything in it. While its menu is open the row's hover lift is off and it stands above its neighbours.
- **`Menu`** gains `align`, right by default. There is no `ActionMenu`: `Menu` already is that panel, keyboard included, and it owns whether it is open.
- **`CircleToggle`** passes a menu trigger's `ref`, `aria-haspopup` and `aria-expanded` through, and drops `aria-pressed` when it opens a menu.

### The Undo

**`useUndoNotice`** (new shared hook, a deep module) answers `raise(message, onUndo)` and `retract()`. Behind them: the 7 seconds, taking its own notices off on demand and on unmount, and raising nothing once unmounted. It is lifted out of `useContinueRemoval`, which moves onto it and behaves as before. The **Snackbar stack** still gains no `duration`.

### The actions

**`useWatchedEdit`** (new, in the series feature, the deep module here) works over the held series read. It answers `toggleEpisode`, `menuItemsFor`, `markAll` and `resetAll`; the last two take a season, or none for the show. Both pages' hooks use it. Behind that interface:

- **In order:** the standing Undo is taken off; the changed episodes are worked out from the held read; with none, a plain notice says so and nothing is sent; otherwise they are marked at once, the request goes out, and once it is stored the snackbar rises with the server's count.
- **The standing Undo goes on every press**, a silent one and one with nothing to do included.
- **Undo** puts the old states back at once and posts them. Nothing is read again. Refused, the marks come back.
- **A refused mark** puts the episodes back and says nothing, as today.
- **The round button** on an episode in progress takes the menu's _Mark as watched_ path, so it offers Undo. On an empty ring or a filled disc it uses the single-episode route and stays silent.

Three cases the log doesn't rule on, settled here:

- **A mark answered after a newer press raises no Undo.** Its old states no longer describe the screen, which is the log's own reason for taking a standing Undo off. Only the latest press on the page may raise one.
- **An empty `before` raises nothing.** The library already held what was asked, so there is nothing to count or to undo.
- **A show with no episodes:** both items do nothing and say nothing, as its check does today. _Every episode is already watched_ would be untrue.

### The words

| Action                                | Changed                              | Nothing to do                               |
| ------------------------------------- | ------------------------------------ | ------------------------------------------- |
| _Mark as watched_, a ring in progress | _Marked 1 episode watched._          |                                             |
| _Mark as unwatched_                   | _Marked 1 episode unwatched._        |                                             |
| _Mark everything up to here …_        | _Marked 4 episodes watched._         | _Everything up to here is already watched._ |
| _Start over (clear progress)_         | _Cleared the progress of 1 episode._ |                                             |
| _Mark season_ / _series as watched_   | _Marked 8 episodes watched._         | _Every episode is already watched._         |
| _Reset season_ / _Reset all seasons_  | _Reset 8 episodes._                  | _Nothing to reset._                         |
| a film's check, over a position       | _Marked “Heat” watched._             |                                             |

### The pages

- **Season page:** the 38px **Watched ▾** pill where the old button sat, its menu right-aligned. _Other seasons_ are **Season cards**, off the card model the Series page draws, now in one shared helper. A press is still a **Sideways move**.
- **Series page:** the check keeps its place and its accent wash, is named _Watched_, and opens its menu left-aligned.
- **Movie detail page:** the check looks as it did. Over a Resume position its press offers Undo through `useUndoNotice`, and Undo posts the film's old Watch state from the held record. A second press on the check takes a standing Undo off.

### Prototype (phase 1)

The Watched button, the action menu, the Episode row, the Season and Series pages and the router go into `docs/handoff/`, with the log's seven amendments: unwatched keeps a position; _up to here_ leaves the specials out; an already watched episode isn't counted; the ring in progress raises the snackbar; a new mark or leaving takes it off; the film's check raises it over a position; the tooltips lose their em dashes. `COMPONENT-SPEC.md` follows, mapping the action menu to `Menu`.

### Phases

1. **Prototype.**
2. **One episode, read and marked.** The button, the row, the ⋯ with _Mark as …_ and _Start over_; the two series routes and the limit; `useUndoNotice`, `useWatchedEdit` and Undo, on the Season page.
3. **Many episodes.** _Up to here_, **Watched ▾**, the Series page's check, the specials rule. The two old routes and all under them go.
4. **Other seasons.** The cards for the pills.
5. **The movie's Undo.**
6. **The walk.** The end-to-end spec and the documents.

No release between phases 2 and 3: until then the old season button writes past the new rules and takes no Undo off.

### Documents

The glossary was written in the grill-me. The checklist's step 70 is ticked only after the refactor. The README is untouched.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a slice leaves in a real in-memory database, what a route answers over HTTP, what a hook hands back and calls, what a component draws and emits. No test asserts on SQL text or CSS.
- **The series watch slice**, in its suite: the three marks, which episodes count as changed, the stamp, `before`, an exact restore, a foreign id writing nothing. The movie's suite: its restore. The changes suite: one change per press.
- **The two body readers and the routes**, in one new suite (prior art: the continue-removed routes): the three routes, `400`, `404`, 1,500 states in one body, the two old routes gone.
- **The components**: `WatchedButton`'s three faces, name and tooltip; `EpisodeRow` with neither control nor a menu item opening the player, by press and by key; `Menu`'s `align`; `CircleToggle` as a menu's trigger.
- **`useUndoNotice`**: the 7 seconds, retract, unmount. `useContinueRemoval`'s suite stays green and unedited over it.
- **`episodesUpTo`**: across seasons, and both sides of Season 0.
- **`useWatchedEdit`** (prior art: `useContinueRemoval`'s suite): the order of events, both refusals, nothing to do, a second mark taking the first Undo off, a first mark answered after a second raising none, an empty `before`, unmount with a save on its way.
- **The Season and Series organisms, the season view, the episode marks and the movie detail hook**, for what changes in them: the menus, the cards, the specials rule, the film's Undo and its silent presses.
- **End to end**, `watchedEdit.spec.ts` (prior art: `continueEdit`): a show with an episode part-watched; _Mark everything up to here_, Undo, and it still says _Resume_; _Reset season_; an Other season's card.

## Out of Scope

- Marking from a Season card or a **Poster card**.
- A progress ring or a _Start over_ on the Movie detail page. **Continue edit** already takes a film out of the row.
- A history of marks, or undoing more than the last one.
- A confirm dialog, a right-click menu, and a long press.
- A `duration` on the Snackbar stack.

## Further Notes

- **Marking stamps.** The handoff says marking is not watching; log 87 says the opposite, and that rule stands. Marking episodes of a show **Removed from Continue** can therefore bring it back, if another of its episodes is part-watched. Undo restores the stamps, so it takes that back too.
- **Unwatched can show a ring.** An episode being watched a second time is Watched with a position. Marked unwatched, it shows how far that second viewing got. _Start over_ clears it.
- **An episode of unknown length** in progress has no percent to draw, so its ring is empty inside; its _Resume_ line still says where it stopped.
- **Words.** The state is a **Watch state**, the press a **Watch mark**, and clearing a season or a show a **Watched reset**, never a bare _reset_: a **Factory reset** erases the library.
