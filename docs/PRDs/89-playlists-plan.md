# Plan: Playlists

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/835

A **Playlist** is a named, ordered list of movies, whole series and single
seasons, played top to bottom, with **Loop** to start it again. It has a third
**Library tab**, a page of its own, a **Playlist button** on the title pages, a
place in the player and a card in Continue Watching. The spec is design log 89
and the PRD; phase 1 carries the prototype into `docs/handoff/` first.

## Running the phases

**All thirteen phases are AFK and run under `issue-loop`, in order.** Log 89
and the PRD settled every decision, so none is left open.

- The phases split the PRD's seven: its phase 2 becomes 2 and 3, its phase 3
  becomes 5 to 7, its phase 4 becomes 4, 8 and 9, its phase 5 becomes 10 and 11.
- Three moves from the PRD's order:
  - Series and seasons are added from their pages (phase 4) before anything
    plays, so the queue is built against real shows.
  - _Start on: Playlists_ arrives in phase 2, not in the walk: the Settings row
    and the tab bar draw from one list of **Library tabs**.
  - _Add titles_, the empty playlist's included, is drawn from phase 10. A
    control whose mechanism doesn't exist isn't drawn; the same holds for
    _Play_ until phase 5, Loop until phase 7 and each ⋯ until phases 8 and 9.
- **Phases 2 to 12 each start from their own RED test** (`tdd`). Phase 1 is
  proved by reading it against log 89's amendments. Phase 13's spec covers
  shipped behaviour and lands green as a `test:` commit; its reset line starts
  from a RED test.
- **Every existing suite stays green after every phase.** `useUndoNotice`'s
  stays unedited over `useActionNotice` (phase 3). Suites that name `Modal`'s
  `wide` (phase 2) or the player's episode-only neighbours (phase 5) change
  only where those props do.
- **No release between phases 2 and 13.** Until phase 13 the reset dialog
  doesn't name the playlists it erases.
- The glossary was written in the grill-me. The checklist's step 71 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes** (server), each in the phase that first needs it:
  - `GET /api/playlists`, `POST /api/playlists` `{ name, items }`,
    `GET /api/playlists/:id` (phase 2)
  - `PUT /api/playlists/:id/items` `{ items }`, answering
    `{ before, detail }` (phase 3)
  - `POST /api/playlists/:id/cursor` (phase 6), `/loop` (phase 7), `/name`
    (phase 9) and `/continue-removed` (phase 12), each `{ value }`, echoed
  - `PUT /api/playlists/:id`, a whole playlist: every _Undo_ (phase 8, a
    deleted one made again in phase 9)
  - `DELETE /api/playlists/:id`, answering `{ before }` (phase 9)
  - A wrong shape, a blank name, an item named twice or an id that isn't the
    route's is a `400`; an unknown playlist, movie or series a `404`; a name in
    use a `409`. A refusal writes nothing.
- **Routes** (client): `/playlist/:id` is the Playlist page and `/?tab=playlists`
  the tab. The player gains no route: a playlist plays on the title's own play
  route with `?playlist=<id>&item=<itemKey>`.
- **Schema**: migration 20, whole in phase 2. `playlists` (id, name, loop, cursor
  item key, cursor episode id, last played at, continue removed at, created at)
  and `playlist_items` (playlist, position, movie or series, season number),
  with checks that exactly one of movie and series is set and that a season has
  a series. Items cascade from their playlist and their title. The cursor has
  no foreign key. Both tables are erased by a **Factory reset**.
- **Key models** (shared types, both build targets): `PlaylistItemRef`,
  `PlaylistCursor` `{ itemKey, episodeId }`, `Playlist` (as stored, what _Undo_
  puts back), `PlaylistSummary`, `PlaylistItem`, `PlaylistDetail`, `QueueEntry`,
  `PlaylistContinueEntry`, shaped as in log 89.
- **An item key** names an item: `movie:<id>`, `series:<id>` or
  `season:<id>:<n>`, from one util both build targets use. An item is in a
  playlist once; a series and one of its seasons may both be.
- **The Playlist queue** is worked out by the server on every read, in one pure
  unit, and never stored. A series gives its regular seasons, then its specials.
- **The cursor holds no seconds**: those are the title's own **Resume
  position**. A playlist is started while its cursor is in the queue.
- **Placement**: a playlists slice in the server's `library/` domain; a
  playlists feature in the client with four organisms (the grid, the detail, the
  Add titles dialog, `AddToPlaylist`). Reading one playlist is a shared wire
  call; the cursor's write is the player's, the Continue removal the library's.
  Nothing is wrapped as a change to a title, and no file or **Library sheet** is
  touched.
- **`TitleTab`** (movies, series) splits from **Library tab**, which gains
  `playlists`.
- **Item saves go out one at a time, in order**, each sending the whole list.
  They show at once and are put back, in silence, when refused.
- **A hidden season is kept**: an edit works on the stored list, so a season
  with no episodes left is neither drawn nor lost, and is no `404`.
- **No new dependency, no new Setting.**

In every phase that draws a control, its keyboard reach and spoken name are part
of the phase (stories 72 and 75), and the full suite and the typecheck
(`--force`) are green at its end.

---

## Phase 1: The prototype

**User stories**: none; the spec the rest are built from

### What to build

The eight new prototype files and the changed ones carried into `docs/handoff/`,
amended by log 89's table on the way: the cursor that names its item and moves on
from the credits, the narrowed Continue cards, _5h 10m_, the movie wording, a
missing playlist, the three-title collage, the app's two Buttons, the bin's path,
_Show 50 more_, the tree's collapsed start and the reset dialog's _Every
playlist_. `COMPONENT-SPEC.md` follows. Identical copies are not carried.

### Acceptance criteria

- [ ] Every row of log 89's amendment table is in `docs/handoff/`.
- [ ] Changes made to the shared prototype files since the handoff was drawn are
      kept, not overwritten.
- [ ] `COMPONENT-SPEC.md` names the new units and the changed props.
- [ ] No unchanged copy is carried.

---

## Phase 2: The Playlists tab

**User stories**: 1, 2 (its name and count), 4 to 13, 40, 72, 78

### What to build

Migration 20, and create, list and read through the playlists slice and its
routes. `POST` stores items of all three kinds from here; the screens draw them
from phase 3. `TitleTab` splits from **Library tab**, and a third pill opens the
Playlists tab: a grid of cards in the order made, a search over names, the empty
state and the no-match state, with no genre, rating or sort control.
_New playlist_ opens the name dialog on `Modal`, whose `wide` becomes `size` and
which gains `initialFocus`. A made playlist opens its page: its name, the empty
words, or _That playlist isn’t here_ with _Back to playlists_. _Start on_ in
Settings offers Playlists.

### Acceptance criteria

- [ ] Migration 20 makes both tables with their checks and cascades; the reset's
      guard takes both, and a Factory reset empties them.
- [ ] The three routes answer as decided, `400`, `404` and `409` included, with
      nothing written on a refusal.
- [ ] A name is trimmed, not blank and unique whatever the case, beyond ASCII too;
      the two sentences show under the field and are announced.
- [ ] The name field has focus on open; Enter accepts, Escape leaves.
- [ ] The tab draws the cards as made, narrows them by name, and has its empty and
      no-match states. No filter is drawn there.
- [ ] On the Genre page `?tab=playlists` reads as Movies.
- [ ] _Start on: Playlists_ is stored and opens the app on the tab, with no
      playlist made too.
- [ ] A playlist that isn't there says so and leads back to the tab.

---

## Phase 3: Add a movie from its page

**User stories**: 2, 3 (its tag), 15, 17 to 21, 32, 35, 39, 71, 72, 75, 79

### What to build

First `useActionNotice(label)` comes out of `useUndoNotice`, changing nothing on
screen. Then the round Playlist button on the **Movie detail page**: a menu that
ticks the playlists holding the movie, a press that adds it or takes it out, and
_New playlist…_, whose notice offers _Open_. `MenuItem` gains `checked`. The items
route writes the whole list and answers `before`. The Playlist page lists its
movies in order with picture, length and kind, over the first title's backdrop,
and a row opens its title. The card gains its **Poster collage**, the **Playlist
tag** and _3 titles · 5h 10m_; the runtime label moves to the shared utils.

### Acceptance criteria

- [ ] `useActionNotice` keeps the 7 seconds, retract and unmount;
      `useUndoNotice`'s suite is green and unedited.
- [ ] A press adds or removes at once, one save at a time; a refused save is put
      back in silence.
- [ ] The button is in the accent colour and says _In 2 playlists_ when the movie
      is in two. Until its read lands, or when refused, it is drawn as in none,
      its menu holding _New playlist…_ alone.
- [ ] A ticked row is a `menuitemcheckbox` that says it is checked.
- [ ] _New playlist…_ makes one holding the movie, stays on the page, and _Open_
      goes to it.
- [ ] The items route writes whole or not at all, and answers `before` and the
      detail; an item named twice is a `400`.
- [ ] The collage draws one to four titles; a title without a poster draws its
      gradient. An unknown runtime is left out of the sum, and the part is left
      off when none is known.
- [ ] Back from a row's title returns to the playlist; a movie deleted from the
      library is gone from its playlists.

---

## Phase 4: Add a series or a season

**User stories**: 16, 22, 38, 72, 75

### What to build

The same button on the **Series page**, for the whole show, and as the pill on the
**Season page**, for that season. The reads draw both kinds: a series' row with
its seasons and episodes, a season's row with its number and **Season poster**,
each length the sum of its known episode runtimes. Items are live, so a new
episode joins by itself.

### Acceptance criteria

- [ ] A series and one of its seasons can both be in a playlist; each button ticks
      its own item only.
- [ ] A season's art is its Season poster, else its series'.
- [ ] A new episode changes the row and the total on the next read, with nothing
      added.
- [ ] A season with no episodes left is hidden and uncounted, survives an edit of
      the other titles, and is back when an episode is.
- [ ] A series with no episodes keeps its row.
- [ ] A deleted series takes its item and its seasons' items with it.

---

## Phase 5: Play it through

**User stories**: 41 to 52, 74

### What to build

The Playlist queue joins the detail read, and _Play_ on the page runs it from the
top on the titles' own play routes. The player screen reads the queue once per
sitting, apart from the opening reads. One pair of **Neighbours**, the queue's in a
playlist and the episode's otherwise, feeds the skip buttons, `n` and `p`, and the
**Up next card**, for a movie too. The chip says _Friday family night · 3 of 9_.
After the last title _Finished “Friday family night”._ is raised and the player
goes back by the **Back rule**, its **Landing** the Playlist page.

### Acceptance criteria

- [ ] `playlistQueue`: the three kinds in order, specials last, an episode twice
      (in its series and in its season), a series with none.
- [ ] _Play_ is drawn only when the queue has an entry.
- [ ] A title's end starts the next by itself; the card shows near the end;
      _Play now_ marks the title left Watched, a movie too; _Cancel_ leaves the
      film at its end.
- [ ] _Previous in playlist_ and _Next in playlist_ walk the queue and are
      disabled at its ends, and until the queue lands. An end of file waits for
      the read.
- [ ] Fullscreen and the audio and subtitle languages are kept from title to
      title.
- [ ] A move onto the same title is a fresh player that opens at its beginning
      (`fromStart`); a reload ignores that state.
- [ ] A missing file shows its notice with _Next_ in reach.
- [ ] A playlist or item that is gone, or a refused read, plays the title as if
      opened by itself, with no chip.
- [ ] Outside a playlist, the `useUpNext` and `useEpisodeSkip` behaviour is
      unchanged.

---

## Phase 6: Keep the place

**User stories**: 36, 60 to 62, 65

### What to build

The **Playlist cursor**, written by the player: on a title's first stored **Watch
tick**, onto that title; on _Next_, _Previous_, _Play now_ and the end of a file,
onto the target; on leaving past the **Finish threshold**, onto the next entry.
Each write stamps last played at. The page's button reads _Resume · 3 of 9_ and
plays from there, and the row it is on says _Resume · S01E04_ or _Up next_. In a
playlist a title opens at its Resume position whether or not it is Watched.

### Acceptance criteria

- [ ] Each of the cursor's moves is proved, and a move leaves the way out nothing
      to say about it.
- [ ] Opening a playlist and leaving within 5 seconds starts nothing.
- [ ] Leaving in the credits resumes at the next title; in the last title's it
      clears the cursor in silence.
- [ ] After _Cancel_, the end of the file still moves the cursor on, or clears it.
- [ ] Back onto the page says _Resume_ at once: the way out's cursor is written
      beside the watch write, with `keepalive`.
- [ ] A cursor that isn't in the queue reads as not started; _Up next_ is then on
      the first row that has something to play.
- [ ] A film watched on from its own page resumes there in the playlist; outside a
      playlist a Watched title still opens at its beginning.
- [ ] A reload mid-film keeps the playlist and the place in the film.

---

## Phase 7: Loop

**User stories**: 3 (its loop mark), 53 to 56, 76

### What to build

The Loop switch on the Playlist page, with the sentence under the items that says
what it does, and the loop mark on the card. With it on, the Neighbours wrap, the
Up next card offers the first title after the last, and the end moves the cursor to
the first entry instead of finishing.

### Acceptance criteria

- [ ] The switch shows at once, is put back when refused, and says whether it is
      on; the two sentences are the PRD's.
- [ ] With Loop on, neither skip button is disabled at an end, and nothing is
      _Finished_.
- [ ] A playlist of one film starts it again from its beginning.
- [ ] Leaving a second round mid-film resumes there, though the film is Watched.
- [ ] Leaving the last title in its credits puts the cursor on the first entry.

---

## Phase 8: Move, remove and Undo

**User stories**: 33, 34, 68 to 70, 72, 75

### What to build

A ⋯ on each row with _Move up_, _Move down_ and _Remove from playlist_. The restore
route puts back a whole playlist, its order and cursor included. Undo notices
follow _Remove from playlist_ and the button menu's add and remove on all three
title pages, and any newer edit takes a standing one off.

### Acceptance criteria

- [ ] Each ⋯ names its title; _Move up_ is disabled on the first row and
      _Move down_ on the last; moving steps past a hidden season.
- [ ] _Undo_ brings back the order and the place, and leaves out a title deleted
      meanwhile.
- [ ] Every later edit (an add, a remove, a move, Loop, a playlist made) takes the
      standing Undo off. A move and Loop raise none.
- [ ] A season is named _Harbor & Vine · Season 2_ in its notices.
- [ ] Taking out the title the playlist is on makes it not started; _Undo_ starts
      it again where it was.
- [ ] The restore route answers `400` for an id that isn't its own and `409` for a
      name taken since.

---

## Phase 9: Rename and delete

**User stories**: 14, 66, 67, 72, 73

### What to build

The Playlist page's ⋯ with _Rename_, on the name dialog, and _Delete playlist_; the
tab's _Edit_, which puts a Delete on every card. Both deletes ask in a new
`ConfirmDialog`, on `Modal` with its new `role`, and both offer _Undo_. A delete
from the page replaces it with the tab, which raises the notice from the location
state and clears it.

### Acceptance criteria

- [ ] A rename keeps the PRD's two refusals, allows a change of capitals alone, and
      takes a standing Undo off.
- [ ] The dialog is an `alertdialog` that says the titles stay; its focus is on the
      card, so a stray Enter does nothing.
- [ ] _Undo_ makes the deleted playlist again with its id, order, Loop and place,
      in its old spot on the tab.
- [ ] After a delete from the page, Back never reaches the deleted playlist, and a
      reload raises no second notice.
- [ ] _Edit_ leaves with its last card, and focus goes somewhere sensible after
      each delete.

---

## Phase 10: Add titles: Movies and Series

**User stories**: 23 to 27, 30, 31, 37, 72, 75

### What to build

_Add titles_ on the Playlist page, the empty playlist's included, opens the 680 by
620px picker with _Movies_ and _Series_: the existing reads A to Z, searched by
title in the browser, 25 rows and then _Show 50 more_. _Add_ acts at once, turns
into _✓ Added_, and takes the title out on a second press. The dialog says that a
season is added from its own page.

### Acceptance criteria

- [ ] An empty playlist offers _Add titles_ and no _Play_.
- [ ] Three quick presses leave all three titles in, in the order pressed; a
      refused one is put back and costs the others nothing.
- [ ] The toggles raise no Undo notice, and take a standing one off.
- [ ] The dialog keeps its size between tabs and searches; the page behind shows
      the titles when it closes.
- [ ] Each toggle names its title and says whether it is added.

---

## Phase 11: Add titles: Folders

**User stories**: 28, 29, 68, 72

### What to build

The dialog's third tab, _Folders_: the **Library tree** in a fourth **Tree mode**,
`playlist`, whose host holds the **Pick**. A title's press ticks it, a folder's tick
takes its titles not yet in, and titles already in read _In playlist_. _Add 12
titles_ adds them in one write, with one _Undo_.

### Acceptance criteria

- [ ] In `playlist` mode the folders start collapsed, a title doesn't open, and no
      row has a menu; the other three modes are unchanged.
- [ ] A title already in can't be ticked, by its folder's tick either, and the
      button's count is what is added.
- [ ] _Added 12 titles to “Friday”._ offers _Undo_, which takes all twelve out.
- [ ] The tree's own search and filters work as on Manage library.

---

## Phase 12: Continue Watching

**User stories**: 57 to 59, 63, 64, 72

### What to build

The four browse payloads gain the started playlists, last played first, on top of
the row's 15. Their cards come first on both tabs, on the Continue card's collage
face with the Playlist tag: _3 of 9 · Resume S01E04_. A press plays at once. The
row's _Edit_ removes one, with _Undo_, until the playlist is next played.

### Acceptance criteria

- [ ] A started playlist is in all four payloads; one not started, finished or
      **Removed from Continue** is in none.
- [ ] A search narrows them by name, so _Nothing here_ stays true; a **Rating
      band** leaves them out.
- [ ] The card's words are the PRD's for an episode, a movie and a title with no
      position; its bar is the playlist's progress.
- [ ] A press plays the title it names, in the playlist, and Back returns to the
      home.
- [ ] A removal and its _Undo_ work on both tabs in both **Row views**; playing the
      playlist again brings the card back.
- [ ] A film being watched through a playlist keeps its own card.

---

## Phase 13: The walk

**User stories**: 77, and every other one walked

### What to build

The reset dialog's _Every playlist_ under **What goes**. The `playlists` end-to-end
spec, in its own **Spec sandbox**. The header read at 1024, 1366 and 1440px with
its third pill. The checklist's step 71 entry and the journal describe what was
built; the step stays 🚧 until its refactor.

### Acceptance criteria

- [ ] The reset dialog says _Every playlist_.
- [ ] The spec passes under `npm run e2e`, with the earlier specs: from a movie's
      page, _New playlist…_; a season added from its page; _Play_, _Next_, and Back
      onto a page saying _Resume_; Loop past the last title; the Continue card; a
      delete, and its _Undo_.
- [ ] At the three widths nothing in the header overlaps or is cut off, on all
      three tabs.
- [ ] Every changed unit's docblock describes its behaviour.
- [ ] The journal records the walk, and anything it found is fixed or filed.
