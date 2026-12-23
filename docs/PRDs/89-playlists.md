> **Initiative:** `playlists`
> **Issue:** #835 (the PRD, step 71)
> **Design log:** `docs/design-logs/89-playlists.md`
> **Handoff:** `docs/handoff/handoff-playlists/README.md`; where it and the log differ, the log wins. Phase 1 carries its prototype into `docs/handoff/` first
> **Build order:** step 71, **Playlists**. Migration 20 (two tables), ten new routes, no new Setting (the **Start tab** gains a value), no new dependency.

## Problem Statement

An evening is often more than one title: two films, then the first season of a show. FamilyFlix can't line that up.

- My parents open each title in turn, and at the end of a film they are back on its page, looking for the next one.
- Nothing remembers where the evening stopped. The **Continue Watching row** knows the film they were in, not what was meant to come after it.
- A set of titles they come back to, the children's or the Christmas ones, has to be found again every time, and can't start over by itself.

## Solution

A **Playlist**: a named, ordered list of movies, whole series and single seasons, played top to bottom.

- A third **Library tab**, _Playlists_, shows each playlist as a card with its titles' posters. _New playlist_ makes one; the tab's _Edit_ deletes them.
- The **Playlist page** lists its titles in order, with _Play_ or _Resume · 3 of 9_, **Loop**, _Add titles_ and a ⋯ to move or remove each.
- A **Playlist button** on the **Movie detail page**, the **Series page** and the **Season page** puts that title in a playlist, or in a new one.
- In the player, _Previous_, _Next_ and the **Up next card** follow the playlist, and a chip says _Friday family night · 3 of 9_. With Loop on it starts again after the last title.
- A started playlist is the first card in Continue Watching on both tabs. One press picks the evening up where it stopped.
- Removing a title, adding one from a menu, and deleting a playlist can be taken back with _Undo_ for 7 seconds.

## User Stories

### The Playlists tab

1. As a parent, I want a _Playlists_ tab beside Movies and Series, so that I can find our playlists where I find everything else.
2. As a parent, I want each playlist drawn as a card with its first titles' posters, its name and _3 titles · 5h 10m_, so that I recognise it and know how long it is.
3. As a parent, I want a _PLAYLIST_ tag on the card, and a loop mark when it loops, so that I never take it for a film.
4. As a parent, I want playlists in the order I made them, so that they stay where I left them.
5. As a parent, I want to search my playlists by name, so that I can find one among many.
6. As a parent, I want a search that finds none to say so, so that I don't think they are gone.
7. As a parent with no playlists, I want the tab to say what a playlist is and offer _New playlist_, so that I know how to begin.
8. As a parent, I want no genre, rating or sort controls on this tab, so that nothing there does nothing.
9. As a parent, I want _Start on_ in Settings to offer Playlists, so that the app can open there.

### Making and naming

10. As a parent, I want to make a playlist by giving it a name, so that I can start one before choosing titles.
11. As a parent, I want to land on the new playlist's page, so that I can add titles at once.
12. As a parent, I want a missing name, or one I already use, explained under the field, so that I know what to change.
13. As a parent, I want Enter to accept the name and Escape to leave, so that naming is quick.
14. As a parent, I want to rename a playlist, changing only its capitals included, so that a slip isn't permanent.

### Adding from a title

15. As a parent, I want a playlist button on a movie's page, so that I can add the film I am looking at.
16. As a parent, I want the same on a series' page for the whole show, and on a season's page for that season, so that I can add as much of a show as I mean.
17. As a parent, I want its menu to tick the playlists the title is in, so that I don't add it twice.
18. As a parent, I want a press on a ticked playlist to take the title out, so that adding and removing are in one place.
19. As a parent, I want the button in the accent colour, saying _In 2 playlists_, when the title is in any, so that I can tell at a glance.
20. As a parent, I want _New playlist…_ in that menu, so that I can start one from the title I have found.
21. As a parent, I want _Open_ on the message after that, so that I can go to the new playlist, or stay.
22. As a parent, I want a series and one of its seasons both allowed in a playlist, so that I can watch a favourite season again after the show.

### Adding from the Playlist page

23. As a parent, I want _Add titles_ to open one dialog over the page, so that I can add several without leaving.
24. As a parent, I want lists of all movies and all series, A to Z, that I can search, so that I can find a title by name.
25. As a parent, I want _Add_ to act at once and turn into _✓ Added_, so that there is nothing to save.
26. As a parent, I want a second press on _✓ Added_ to take it out, so that a slip costs one press.
27. As a parent, I want to press _Add_ on three titles quickly and have all three kept, so that I needn't wait between them.
28. As the maintainer, I want a _Folders_ tab with the **Library tree**, so that I can tick a whole folder and add its titles in one press.
29. As the maintainer, I want titles already in the playlist to read _In playlist_ there and not be tickable, so that the count on _Add 12 titles_ is true.
30. As the maintainer with thousands of titles, I want the lists to open short and offer _Show 50 more_, so that the dialog opens quickly.
31. As a parent, I want the dialog to say that a season is added from its own page, so that I know where to look.

### The Playlist page

32. As a parent, I want the titles in playing order, each with its picture, length and kind, so that I can see the evening.
33. As a parent, I want _Move up_ and _Move down_ on each, so that I can change the order without dragging.
34. As a parent, I want _Remove from playlist_ on each, so that I can take one out.
35. As a parent, I want a press on a row to open that title's page, and Back to return to the playlist, so that I can read about it first.
36. As a parent, I want the row we are on to say _Resume · S01E04_ or _Up next_, so that I see where we are.
37. As a parent, I want an empty playlist to say so and offer _Add titles_, so that I am not left with a dead _Play_.
38. As a parent, I want a new episode to join a series already in a playlist by itself, so that I needn't add it again.
39. As a parent, I want a title deleted from the library to leave its playlists, so that none holds a dead row.
40. As a parent, I want a link to a playlist that is gone to say so and take me back to the tab, so that I am not stuck.

### Playing

41. As a parent, I want _Play_ to run the playlist from the top, so that one press starts the evening.
42. As a parent, I want the next title to start by itself when one ends, so that nobody has to get up.
43. As a parent, I want a film near its end to show the Up next card with the next title, so that I can go now or cancel.
44. As a parent, I want _Cancel_ to leave the film at its end, so that we can stop there.
45. As a parent, I want _Previous_ and _Next_ to walk the playlist, in a film too, so that we can skip one we don't fancy.
46. As a parent, I want fullscreen, and the audio and subtitle languages I picked, kept from title to title, so that I set them once.
47. As a parent, I want a series to play its regular seasons first and its specials last, so that a show doesn't open on its extras.
48. As a parent, I want the player to name the playlist and the place, _3 of 9_, so that I know how much is left.
49. As a parent, I want a title whose file is missing to say so with _Next_ in reach, so that I can carry on.
50. As a parent, I want Back to return me to where I pressed Play, so that Back means what it always has.
51. As a parent, I want a message when the playlist finishes, and to be back where I started it, so that I know it's over.
52. As a parent, I want a title opened from its own page to play as it does today, so that playlists change nothing I know.

### Loop

53. As a parent, I want a Loop switch that starts the playlist again after its last title, so that the children's films can run on.
54. As a parent, I want the page to say in words what Loop does, so that I needn't try it.
55. As a parent, I want a looped playlist to resume in the middle of a film we have already seen, so that the second round keeps its place too.
56. As a parent, I want a playlist of one film on Loop to start that film again from its beginning, so that one title loops as well as ten.

### Coming back

57. As a parent, I want a started playlist first in Continue Watching, on both tabs, so that last night's evening is one press away.
58. As a parent, I want its card to say _3 of 9 · Resume S01E04_, so that I know what a press will play.
59. As a parent, I want a press on it to play at once, so that it works like the other cards there.
60. As a parent, I want a film to have one place however I open it, so that watching the rest of it from its own page counts in the playlist.
61. As a parent, I want a playlist opened and left within seconds not to count as started, so that a wrong press leaves no card.
62. As a parent, I want leaving in the credits to count as finishing, so that we don't come back to the credits.
63. As a parent, I want to remove a playlist's card from Continue Watching, with _Undo_, and have it return when we next play it, so that it follows the row's rules.
64. As a parent, I want a search on the home to narrow those cards by name, so that _Nothing here_ stays true.
65. As a parent, I want a reload mid-film to keep the playlist and our place in the film, so that nothing is lost.

### Taking back

66. As a parent, I want a delete to ask first and say that the titles stay in the library, so that I am not afraid of it.
67. As a parent, I want _Undo_ after a delete, so that a playlist can still come back.
68. As a parent, I want _Undo_ after adding or removing a title from a menu, and after _Add 12 titles_, so that a slip costs one press.
69. As a parent, I want _Undo_ to bring back the order and our place too, so that nothing is lost.
70. As a parent, I want the _Undo_ gone once I change something else, so that it always means the last thing I did.
71. As a parent, I want a change that couldn't be saved put back on screen, so that the page never claims what isn't so.

### Keyboard and accessibility

72. As a parent with a keyboard, I want the cards, rows, menus and dialogs reachable and closable like the others, so that there is nothing new to learn.
73. As a parent with a keyboard, I want a stray Enter in the delete dialog to do nothing, so that I can't delete by accident.
74. As a parent with a keyboard, I want `n` and `p` to move through the playlist, so that they work as they do in a series.
75. As a screen-reader user, I want each menu row to say whether the title is in that playlist, and each ⋯ to name its title, so that I know what a press does.
76. As a screen-reader user, I want Loop to say whether it is on, and a wrong name announced, so that I hear what happened.

### The library behind it

77. As the maintainer, I want a **Factory reset** to erase playlists and its dialog to say so, so that I know before I press.
78. As the maintainer, I want playlists to touch no file and no **Library sheet**, so that they can't harm the library.
79. As the maintainer, I want every edit to a playlist written whole or not at all, so that none is left half changed.

## Implementation Decisions

### The rules

- **A Playlist item** is a movie, a whole series or a single season, in a playlist at most once; a series and one of its seasons may both be. It is named by its item key: `movie:<id>`, `series:<id>` or `season:<id>:<n>`.
- **The Playlist queue** is what plays, film by film and episode by episode. The server works it out on every read and never stores it. A series gives its regular seasons in order, then its specials.
- **The Playlist cursor** is an item key and, for a series or a season, an episode. It holds no seconds: those are the title's own **Resume position**. A playlist is started while its cursor is in the queue.
- **The cursor moves** on a title's first stored **Watch tick**, onto that title; on _Next_, _Previous_, _Play now_ and the end of a file, onto the target; on leaving past the **Finish threshold**, onto the next entry. A move decides the cursor, and the way out then says nothing about it.
- **At the end** without Loop the cursor clears and _Finished “Friday family night”._ is raised. With Loop it goes to the first entry.
- **In a playlist a title opens at its Resume position whether or not it is Watched.** Outside one the rule is unchanged.
- **Names** are trimmed, not blank, and unique whatever the case, checked in the write's own transaction, a playlist's own name excepted.
- **Playlists are the household's**, in no **Library sheet** and no **Export**.

### The server

- **Schema, migration 20.** `playlists`: id, name, loop, cursor item key, cursor episode id, last played at, continue removed at, created at. `playlist_items`: playlist, position, movie or series, season number, with checks that exactly one of movie and series is set and that a season has a series. Items cascade from their playlist and their title. The cursor has no foreign key. Both tables join the ones a Factory reset erases.
- **A playlists slice in the library domain** holds the reads and the mutators; one pure unit, `playlistQueue`, does the expansion. Nothing is wrapped as a change to a title.

| Route                                      | Body                                | Answers                                                |
| ------------------------------------------ | ----------------------------------- | ------------------------------------------------------ |
| `GET /api/playlists`                       |                                     | the summaries, as made                                 |
| `POST /api/playlists`                      | `{ name, items }`                   | `201` the playlist, `400`, `404`, `409`                |
| `GET /api/playlists/:id`                   |                                     | the detail: summary, items and queue; `404`            |
| `PUT /api/playlists/:id`                   | a whole playlist                    | the same; Undo, a deleted one made again; `400`, `409` |
| `DELETE /api/playlists/:id`                |                                     | `{ before }`, `404`                                    |
| `PUT /api/playlists/:id/items`             | `{ items }`                         | `{ before, detail }`, `400`, `404`                     |
| `POST /api/playlists/:id/name`             | `{ value: string }`                 | `{ value }`, `400`, `404`, `409`                       |
| `POST /api/playlists/:id/loop`             | `{ value: boolean }`                | `{ value }`, `400`, `404`                              |
| `POST /api/playlists/:id/cursor`           | `{ value: PlaylistCursor \| null }` | `{ value }`, `400`, `404`                              |
| `POST /api/playlists/:id/continue-removed` | `{ value: boolean }`                | `{ value }`, `400`, `404`                              |

- **Refusals.** A wrong shape, a blank name, an item named twice, or a playlist whose id isn't the route's is a `400`. An unknown playlist, movie or series is a `404`, with nothing written. A name in use is a `409`.
- **`before`** is the whole playlist as it was. The `PUT` that restores it leaves out a title deleted meanwhile.
- **The four browse payloads** gain `continuePlaylists`: started, not **Removed from Continue**, last played first, on top of the row's 15. A search narrows them by name; a **Rating band** leaves them out. Every cursor write stamps last played at.

### The player

- **Its address** is the title's own play route with the playlist and the item in the query, built by one helper. No route is added.
- **`usePlaylistQueue`** (new, the deep module here), held by the player screen and read once per sitting, takes the playable and the query and answers the chip's label, the previous and next **Neighbour**, and what to do when the title is first watched and when it is finished. Behind it: finding the entry, the wrap, the cursor's writes and the finish.
- **One pair of Neighbours**, the queue's in a playlist and the episode's otherwise, feeds **Up next** and **Episode skip**. _Play now_ marks the title left Watched, a movie too. The labels are _Previous in playlist_ and _Next in playlist_; without Loop they are disabled at the ends.
- **The player is keyed on the history entry too**, so a move onto the same title is a fresh player.
- **Back** is the one **Back rule**; the **Landing** is the Playlist page.
- **A playlist or item that is gone** leaves the title playing as if opened by itself, with no chip.

### The library and the title pages

- **`TitleTab`** (movies, series) splits from **Library tab**, which gains `playlists`, wherever the tab means a kind of title. On the Genre page `?tab=playlists` reads as Movies.
- **A playlists feature** holds four organisms: the grid, the detail, the Add titles dialog, and `AddToPlaylist`, which the three title pages place. Reading one playlist is a shared wire call, since the player reads it too.
- **Item saves go out one at a time, in order**, each sending the whole list. They show at once and are put back, in silence, when refused.
- **Undo** follows a menu's add or remove, _Remove from playlist_, _Add N titles_ and a delete. The _Add_ toggles, a move, a rename and Loop have none: each is its own undo. Any newer edit takes a standing Undo off.
- **A delete from the Playlist page** replaces it with the Playlists tab, which raises the Undo notice from the location state and clears it.
- **The Add titles dialog** reads the existing movie and series lists, 25 rows and then _Show 50 more_. The Library tree gains a fourth **Tree mode**, `playlist`: its host holds the **Pick**, titles already in can't be ticked, a title's press ticks it, and its folders start collapsed.

### Molecules and shared pieces

- **New:** `PlaylistCard`, `PlaylistItemRow`, `PlaylistButton`, `PlaylistNameModal`, `ConfirmDialog`, `PosterCollage`, `PlaylistTag`; the playlist and repeat icons.
- **`MenuItem`** gains `checked`: given, the row is a `menuitemcheckbox` with a trailing check. There is no `ActionMenu`.
- **`Modal`**'s `wide` becomes `size` (440, 520, 600 and the 680 by 620px picker), and it gains `role` and `initialFocus`. The delete dialog's focus stays on the card.
- **`ContinueCard`** gains the collage face with the **Playlist tag**.
- **`useActionNotice(label)`** (new shared hook) takes over `useUndoNotice`'s timing, which then calls it with _Undo_. It also serves _Open_.
- **The runtime label** moves out of the movie detail's view into the shared utils. Known runtimes are added up; with none known the part is left off.

### Settled here

Cases the log doesn't rule on:

- **`fromStart` counts only for a move made in this sitting.** The log carries it in the location state, which the browser keeps over a reload, so a reload an hour into a looped film would open it at 0. The state a player screen first mounts with is ignored, and the title opens at its Resume position.
- **`fromStart` goes with a move onto the same title**, not only the same route: a series ending on the episode its next item opens on is that case too.
- **On the way out the cursor is written beside the watch write, not after its answer**, and with `keepalive`. Otherwise the page returned to reads the playlist first and says _Play_ where it should say _Resume_. During play it still follows the first stored tick.
- **After _Cancel_, the end of the file still moves the cursor on**, or clears it, though the film stays on screen: it is finished, and the next evening starts on the next title.
- **Leaving the last title in its credits clears the cursor in silence.** _Finished_ is raised only when the file ends.
- **Until the queue's read settles there are no Neighbours**, and an end of file waits for it. A refused read plays the title as if opened by itself.
- **A season with no episodes left is hidden, not lost.** An edit works on the stored list, so moving or adding another title keeps the hidden item. Moving steps past it, and saving a list that holds it is no `404`.
- **A series with no episodes keeps its row** and plays nothing. _Play_ is drawn only when the queue has an entry, and a playlist not started says _Up next_ on the first row that has one.
- **Until its read lands, or when it is refused, the Playlist button** is drawn as in none, its menu holding _New playlist…_ alone.
- **Making a playlist counts as an edit**, so it takes a standing Undo off, and a deleted playlist's name can't be taken while its Undo is up. A `409` on Undo is left to a second window, and says nothing.

### The words

| Where                            | Says                                                                                                                          |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| the name's refusals              | _Give the playlist a name._ / _You already have a playlist called that._                                                      |
| the notices with _Undo_          | _Added “Heat” to “Friday”._ / _Removed “Heat” from “Friday”._ / _Added 12 titles to “Friday”._ / _Deleted “Friday”._          |
| the notice with _Open_           | _Added “Heat” to “Friday”._                                                                                                   |
| a season in a notice             | _Harbor & Vine · Season 2_                                                                                                    |
| the delete dialog                | _Delete “Friday”?_ / _The playlist is deleted. The titles in it stay in your library and keep their watch history._           |
| under the items, Loop off and on | _It plays top to bottom and stops after the last title._ / _Loop is on: after the last title it starts again from the first._ |
| the current row                  | _Resume · S01E04_, _Up next · S01E04_; for a movie _Resume_, _Up next_                                                        |
| the Continue card                | _3 of 9 · Resume S01E04_; for a movie _2 of 3 · Resume Comet Season_; with no position, _Up next_ for _Resume_                |
| a playlist that isn't there      | _That playlist isn’t here_, with _Back to playlists_                                                                          |
| the reset dialog's **What goes** | _Every playlist_                                                                                                              |

### Phases

1. **Prototype.** The eight new files and the changed ones go into `docs/handoff/` with the log's amendments; `COMPONENT-SPEC.md` follows.
2. **Make one.** The migration, create, list and read; the third tab, the grid, the name dialog, the Playlist page; the button on the Movie detail page.
3. **Play it.** The queue, the player's address, the cursor, the Neighbours, the chip, Loop and the finish.
4. **Shape it.** Series and seasons from their pages; move, remove, rename, delete and Undo; the grid's edit mode.
5. **Add titles.** The dialog, its lists and the tree's `playlist` mode.
6. **Continue Watching.** The four payloads, the card's collage face, its removal.
7. **The walk.** _Start on_, the reset dialog's line, the end-to-end spec, the header at 1024, 1366 and 1440px, and the documents.

No release between phases 2 and 7: until phase 4 a title added to a playlist can't be taken out, and until phase 7 the reset dialog doesn't name what it erases.

### Documents

The glossary was written in the grill-me. The checklist's step 71 is ticked only after the refactor. CLAUDE.md and the README are untouched.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a slice leaves in a real in-memory database, what a route answers over HTTP, what a hook hands back and calls, what a component draws and emits. No test asserts on SQL text or CSS.
- **The migration** (prior art: the continue-removed migration's suite): the two tables and their checks. The reset's guard takes both.
- **The playlists slice**: names, items, `before`, restore, the cascades, a cursor out of the queue, the Continue entries in and out, a hidden season kept through an edit.
- **`playlistQueue`**: the three kinds, specials last, an episode twice, a series with none.
- **The routes**, one new suite (prior art: the watch-marks routes): every route, `400`, `404`, `409`, nothing written on a refusal. The four browse payloads: a search, a rating band.
- **`usePlaylistQueue`**: the Neighbours, the wrap, one title on Loop, the cursor's moves, _Cancel_, the finish, a playlist gone, a refused read, a remount that ignores `fromStart`.
- **`useUpNext`, `useEpisodeSkip` and `useWatchReporter`**: their suites stay green, with a movie's Neighbours and the reporter's two new calls added.
- **`useActionNotice`**: the label, the 7 seconds, retract, unmount. `useUndoNotice`'s suite stays green and unedited over it.
- **The components**: a suite per new molecule; `Menu`'s `checked`; `Modal`'s `size`, `role` and `initialFocus`; `ContinueCard`'s collage face.
- **The organisms**: the grid, the detail, the dialog with three quick presses, `AddToPlaylist`, the Library tree's `playlist` mode; both sorts of Continue row removing a playlist.
- **Each new or moved util**, as every util has.
- **End to end**, `playlists.spec.ts` (prior art: `continueEdit`, `episodeSkip`): from a movie's page, _New playlist…_; a season added from its page; _Play_, _Next_, and Back onto a page saying _Resume_; Loop past the last title; the Continue card; a delete, and its Undo.

## Out of Scope

- Shuffle, and Loop on a single item.
- Single episodes in a playlist, and a season picker in the Add titles dialog.
- Dragging to reorder.
- Adding from a **Poster card**.
- A folder that stays linked: ticking one adds the titles it holds now.
- Playlists per person, and playlists in the Library sheet or an Export.
- Skipping a title whose file is missing.
- Suggested or automatic playlists of any kind.

## Further Notes

- **Two cards for one film.** A film being watched through a playlist keeps its own Continue card beside the playlist's.
- **Two ways to count.** A card and the page count titles, _3 titles_; the player, the play button and the Continue card count films and episodes, _3 of 9_.
- **A missing file stops an unattended playlist** on its notice. Skipping it would hide that it is gone.
- **The header** takes its second line below about 1450px on the Movies and Series tabs, where it did below 1347px: the third pill needs the room.
- **Lost in a Factory reset.** Playlists live only in the database, so scanning the folders again doesn't bring them back.
- **Words.** _Remove_ takes an item out of a playlist; _Delete_ deletes the playlist. Neither touches a title or a file.
