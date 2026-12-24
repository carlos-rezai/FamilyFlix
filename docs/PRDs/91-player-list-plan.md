# Plan: Player list

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/880

One more button in the player, after _Next episode_, opens a list of what can be
played from there: _Episodes_ lists the show season by season, _Playlist_ the
**Playlist queue**. Choosing a row plays it in place by a **Sideways move**. The
spec is design log 91 and the PRD; phase 1 amends the prototype first.

## Running the phases

**All five phases are AFK and run under `issue-loop`, in order.** Log 91 and the
PRD settled every decision, so none is left open.

- The phases are the PRD's four, its last split in two: the measurement (4) may
  change `Menu`, which every menu in the app uses, so it stays apart from the
  walk (5), to be read and reverted alone.
- **What needs what:** 3 and 4 need 2; 5 needs 3, and comes last.
- **Phases 2 and 3 each start from their own RED test** (`tdd`). Phase 1 is
  proved by reading it against log 91. Phase 4 changes code only if the list
  stalls. Phase 5's spec covers shipped behaviour and lands green as a `test:`
  commit.
- **Between phases 2 and 3 the button is not drawn in a playlist**, so no
  button there is dead.
- **Every existing test stays green after every phase.** Only fixtures change:
  suites that build the controls' props or a playlist's queue by hand gain the
  new fields.
- The glossary was written in the grill-me. The checklist's step 73 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new, and no server change. A show's list is the existing
  `GET /api/series/:id`, through the shared `fetchSeriesDetail`.
- **Schema**: no migration. No new Setting, no new dependency.
- **Key models**, in the player feature:
  - `PlayerListRow`: `{ key; label; playing; play }`, `play` being the Sideways
    move onto it.
  - `PlayerListSection`: `{ heading: string | null; rows }`. A show has one per
    season; a playlist has one, its heading `null`.
- **One owner**: `usePlayerList({ episode, queue, navigate })` answers the
  sections, empty until the list lands or if its read is refused, and keeps its
  answer between playback ticks. The menu knows sections, not playlists.
- **Order**: a show in series order, Season 0 first, the order _Next_ walks. A
  playlist in playing order, whatever **Loop** says.
- **A row's words** are the title line's, from one pure `titleLine`, without the
  show's name in a show.
- **Choosing** is the move _Previous_ and _Next_ make: a `replace`, writing
  nothing about the title left. In a playlist the **Playlist cursor** is written
  first. The row playing only shuts the menu, and the menu decides that.
- **Drawn with the skip pair**, on the same `hasEpisodeSkip` (from phase 3 in a
  playlist); **disabled** until the list lands, if its read failed, and with
  fewer than two rows.
- **Built on `Menu`**, as both pickers are. Headings and rows are one flat list
  of its direct children, since it counts those. No key of its own.

The full suite and the typecheck (`--force`) are green at the end of every phase.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for 1 to 4, 8, 10, 11, 13, 15 and 17

### What to build

`feat.PlayerControls.dc.html` draws the button after _Next episode_ and before
the volume, with its menu open and shut. `FamilyFlix.dc.html` feeds it the show's
episodes or the playlist's queue, and choosing a row plays it as its skip buttons
do. `COMPONENT-SPEC.md` follows in its Icons, `Menu`, `PlayerControls` and Series
sections.

### Acceptance criteria

- [ ] The button is 44px with a 22px icon, three lines each led by a dot; it is
      named and tooltipped _Episodes_ in a show and _Playlist_ in a playlist, has
      a disabled face, and is absent for a movie by itself.
- [ ] The menu hangs from the button's left edge, opens upward, is 420px wide and
      up to `min(60vh, 480px)` tall, then scrolls; rows are one line, ellipsised.
- [ ] A show has a _Season N_ heading per season in the 12px uppercase **Group
      heading** face; a playlist has none. The title playing is marked.
- [ ] In `FamilyFlix.dc.html` choosing a row plays it and keeps the place of the
      title left; choosing the one playing only shuts the menu.
- [ ] `COMPONENT-SPEC.md` names the icon, the menu heading and the button;
      _no in-player episode list_ is gone and _no skip-intro_ stays.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: A show's list

**User stories**: 1, 3, 5, 7 to 14, 17 to 27, 30 to 37, 39, and the _Episodes_
half of 4

### What to build

The icon, the menu heading, the title line's words, the sections, the hook that
reads the show and the menu that draws them. From S01E01, _Episodes_ opens on the
marked row, and choosing S02E03 plays it, still in fullscreen, with the **Audio
choice**, the **Subtitle choice** and the volume carried over. The show is read
once the episode's read has landed, apart from the opening reads, so the film
starts as fast as before.

### Acceptance criteria

- [ ] `Menu`: the arrows, Home and End walk past a heading, one that comes first
      included; a heading is a named `separator`; the other menus are unchanged.
- [ ] The title line reads as before in the top bar; its words cover a film, an
      episode, an untitled one, and one without its show.
- [ ] A show's seasons become headed sections in order, Season 0 first, with
      exactly one row playing.
- [ ] The show is read once per episode, only after the episode's read lands; a
      refused read leaves the button disabled and the film playing; an answer
      that lands after its player has gone is dropped.
- [ ] The button sits after _Next episode_ from the first frame for an episode by
      itself, disabled until the list lands and with fewer than two rows; it is
      absent for a movie by itself and, until phase 3, in a playlist.
- [ ] Focus opens on the marked row; choosing it moves nowhere; choosing another
      is a `replace` to its play path, and marks nothing watched itself.
- [ ] An open list holds the **Chrome** up. Escape or a press outside shuts it
      without leaving the player.
- [ ] The list works from the missing-file, unreachable and cannot-play notices;
      a title that ends with the list open plays the next as usual.
- [ ] The **Fullscreen surface** is the same element after a choice.

---

## Phase 3: A playlist's list

**User stories**: 2, 6, 15, 16, 28, 29, 38, the _Playlist_ half of 4, and the
playlist's half of the stories shared with phase 2

### What to build

The playlist's queue answers its rows, whole, each sharing the one move a
**Neighbour** makes, and the button is drawn in a playlist as _Playlist_, for a
film and an episode alike. From a film, choosing an episode plays it, with the
chip, _Next_ and the cursor following. A playlist that turns out gone gives an
episode its show's list instead, under its own name.

### Acceptance criteria

- [ ] The rows are the queue in playing order, in one section with no heading,
      the same with Loop on; they are empty until the playlist's read lands.
- [ ] A film's row reads its title, an episode's its show, tag and title.
- [ ] An episode held twice is listed twice, with only the place playing marked.
- [ ] Choosing a row writes the cursor onto it, then makes the `replace`; the
      chip reads its place.
- [ ] The same title chosen at its other place opens from its beginning.
- [ ] No show is read in a playlist. With the playlist gone, an episode reads its
      show and the button says _Episodes_; a film loses the button with the pair.
- [ ] A playlist of one title is disabled, Loop on included, though its pair is
      enabled.
- [ ] _Previous_, _Next_ and the **Up next card** in a playlist are unchanged.

---

## Phase 4: 500 episodes, measured

**User stories**: none new; it proves 18, and that an open list doesn't disturb
the film

### What to build

A measurement: a show of 500 episodes in a throwaway library, one of them
playing, its list open and walked. The numbers go in the journal. Only if it
stalls is code changed: a `memo` on the menu for the redraw at every tick, or
`Menu`'s search for each row's place, whose work grows with the square of the
rows.

### Acceptance criteria

- [ ] The journal records the time to open the list, the cost of a playback tick
      with it open and shut, and the time an arrow key takes, with how each was
      measured.
- [ ] No tick or arrow key with the list open is a long task (over 50ms), and the
      picture drops no more frames than with it shut; if not so at first, the fix
      and the numbers after it are recorded too.
- [ ] If nothing stalled, no shipping code changed.
- [ ] The measurement leaves nothing in the repo's own library, and no
      measuring code is committed.

---

## Phase 5: The walk

**User stories**: none new; it proves 1, 2, 20, 26 and 28 in the built app

### What to build

The `playerList` end-to-end spec, two tests, each in its own **Spec sandbox**,
with playable clips written over the stubs and each title paused once seen
playing, so that **Up next** can't do the list's work. The checklist's step 73
entry is read against what was built, and the journal records the walk.

### Acceptance criteria

- [ ] From Tidewater's S01E01, _Episodes_, S01E02: it plays, and one Back lands on
      the Season page.
- [ ] In a playlist of Die Hard and Tidewater, _Playlist_ from the film, the last
      episode: it plays, and the chip reads _3 of 3_.
- [ ] The spec finds things by role, label and text; `npm run e2e` passes whole,
      the earlier specs unedited.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's step
      73 entry describes what was built and stays 🚧.
