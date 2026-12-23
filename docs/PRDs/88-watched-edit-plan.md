# Plan: Watched edit

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/821

Every **Episode row** ends in a round **Watched button** that shows how far the
episode was watched, and a ⋯ that marks it, marks everything up to it, or
starts it over. A _Watched_ menu marks or resets a season or a show. Whatever
costs a **Resume position** can be taken back with _Undo_ for 7 seconds, a
film's check included, and _Other seasons_ become poster cards. The spec is
design log 88 and the PRD; phase 1 amends the prototype first.

## Running the phases

**All seven phases are AFK and run under `issue-loop`, in order.** Log 88 and
the PRD settled every decision, so none is left open.

- The phases are the PRD's six, with its phase 2 split in two: the button
  (phase 2), then the ⋯ and _Undo_ (phase 3). From there each number is the
  PRD's plus one.
- **Phases 2 to 6 each start from their own RED test** (`tdd`). Phase 1 is
  proved by reading it against log 88. Phase 7's spec covers shipped behaviour
  and lands green as a `test:` commit.
- **Phase 3 opens with `useUndoNotice`**, lifted out of `useContinueRemoval`,
  which changes nothing on screen and is an issue of its own.
- **No release between phases 2 and 4.** Until phase 3 a press on a
  half-watched ring loses its place, as today; until phase 4 the old season
  button and the Series page's check write past the new rules and take no
  _Undo_ off.
- The glossary was written in the grill-me. The checklist's step 70 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**:
  - `POST /api/series/:id/watch-marks` (phase 3): `{ ids, as }`, answers
    `{ before }`, the changed episodes' earlier **Watch states**.
  - `POST /api/series/:id/watch-states` (phase 3): `{ states }`, sets each
    exactly and echoes them. This is _Undo_.
  - `POST /api/movies/:id/watch-state` (phase 6): one **Watch state**, echoed.
  - `POST /api/series/:id/watched` and `/seasons/:n/watched` go (phase 4).
  - `POST /api/episodes/:id/watched` stays, for the silent press and the
    player.
  - A wrong shape is a `400`; an unknown title, the other kind's id, or an id
    that isn't that series' episode a `404`, with nothing written. The
    router's JSON limit goes to `1mb`.
- **Schema**: no migration, no new Setting, no new dependency.
- **Key models**: `WatchState` (`watched`, `resumePositionSeconds`,
  `lastWatchedAt`), `EpisodeWatchState` (the same with an `id`) and
  `WatchMark` (`watched`, `unwatched`, `reset`), shared by both build targets.
- **What changes**: `watched` touches the episodes not Watched, `unwatched` the
  Watched ones, `reset` the Watched ones and any with a position. The rest
  keep even their stamp.
- **What it writes**: `watched` sets the flag, clears the position and stamps
  **Last watched at**; `unwatched` clears the flag alone; `reset` clears flag
  and position. Only `watched` stamps.
- **The write**: one transaction per press, wrapped as one change to the
  title, so the **Library sheet** is rewritten once.
- **One owner each**: `useWatchedEdit` holds the actions over the held series
  read, for both pages; `useUndoNotice` the 7 seconds and the notice's
  removal; `Menu` whether it is open. The feature decides a menu's items. The
  **Snackbar stack** gains no `duration`, and there is no `ActionMenu`.
- **The order**: the standing _Undo_ goes on every press; the mark shows at
  once; the notice rises once stored, with the server's count. A refusal puts
  the marks back and says nothing. A mark answered after a newer press, or
  with an empty `before`, raises nothing.
- **Words**: the menu copy and the notices are the PRD's table. Clearing a
  season or a show is a **Watched reset**, never a bare _reset_.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for 1 to 49

### What to build

The Watched button, the action menu, the Episode row, the Season and Series
pages and the router go from the handoff into `docs/handoff/`, with log 88's
seven amendments. `COMPONENT-SPEC.md` follows, mapping the action menu to
`Menu`.

### Acceptance criteria

- [ ] `mol.WatchedButton` and `mol.ActionMenu` are in `docs/handoff/`;
      `mol.EpisodeRow`, `page.SeasonPage`, `page.SeriesPage` and `FamilyFlix`
      carry the new marks, and nothing shipped since the handoff was drawn is
      lost from them.
- [ ] In `FamilyFlix.dc.html`: _Mark as unwatched_ keeps a position; _up to
      here_ leaves the specials out; an already watched episode isn't counted;
      a ring in progress raises the snackbar; a new mark, or leaving the page,
      takes it off; the film's check raises it over a position.
- [ ] `mol.WatchedButton`'s tooltips hold no em dash.
- [ ] `COMPONENT-SPEC.md` gains the Watched button and amends the Episode row,
      `Menu`, the circle toggle and the two pages.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: The Watched button

**User stories**: 1 to 10, and the button's half of 44, 47 and 48

### What to build

The square box becomes the round button: an empty ring, a ring filled as far
as the episode was watched, or a disc with a check. The row reads the
episode's `status` rather than working it out from the percent. A press flips
the mark through today's single-episode route, silently, and never opens the
player.

### Acceptance criteria

- [ ] `WatchedButton` draws its three faces from `status` and `percent`, is
      named _Watched · S02E04_ with `aria-pressed`, and its tooltip says the
      state and the press.
- [ ] `EpisodeRow` takes `status` in place of `watched`; an episode stopped at
      its very end is in progress, and its ring and _Resume_ line agree.
- [ ] An episode in progress of unknown length draws an empty ring and keeps
      its _Resume_ line.
- [ ] Neither a press nor Enter or Space on the button opens the player; the
      rest of the row still does.
- [ ] The button is a tab stop of its own; a refused save puts the mark back.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: The ⋯ and Undo, one episode

**User stories**: 11, 12, 21 to 23, 27 to 30, 33 to 36, 38, 39, 45, 46, 49 to
52, and the ⋯ half of 7, 44, 47 and 48

### What to build

First, with nothing changed on screen: the 7 seconds and the notice's removal
move out of `useContinueRemoval` into `useUndoNotice`.

Then the **Episode menu** on the Season page: _Mark as watched_ or _Mark as
unwatched_, and _Start over (clear progress)_ on an episode in progress. Each
goes through the new marks route, says what it changed and offers _Undo_,
which posts the old states back. A press on a ring in progress takes the same
path; an empty ring or a filled disc stays silent.

### Acceptance criteria

- [ ] `useUndoNotice`: the notice goes after 7 seconds, on `retract` and on
      unmount, and none rises once unmounted; `useContinueRemoval`'s suite
      stays green and unedited over it.
- [ ] `markEpisodes`: the three marks write what they should, count only what
      changed, stamp only for `watched`, answer the earlier states, count an
      id named twice once, and write nothing for a foreign id.
- [ ] `restoreEpisodes` sets each state exactly, the stamp included, and
      writes nothing for a foreign id. Each press is one change to the title.
- [ ] Both routes answer their echo, `400` and `404`, a movie's id among the
      last, and take 1,500 states in one body.
- [ ] `Menu` gains `align`, right by default; its other callers are unchanged.
- [ ] `EpisodeRow` draws its `menuItems` under a ⋯ named _More for S02E04_;
      neither the ⋯ nor an item opens the player, by press or by key; while
      open, the row's lift is off and it stands above its neighbours; focus
      returns to the ⋯.
- [ ] _Start over_ is offered only in progress, and plays nothing.
- [ ] `useWatchedEdit`: marked at once, the notice only once stored; both
      refusals; a second press, a silent one included, takes the first _Undo_
      off; a first mark answered after a second raises none; an empty `before`
      raises none; an unmount with a save on its way raises none.
- [ ] _Undo_ brings back the position and the stamp; ✕ leaves the mark; the
      notice stays over a **Sideways move** and goes with the page.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Many episodes

**User stories**: 13 to 20, 24 to 26, 32, 37, and the stories of phase 3 for
marks over many episodes

### What to build

_Mark everything up to here as watched_ on every episode; **Watched ▾** on the
Season page in place of the old button; the Series page's check opening the
same kind of menu. Each marks all of it as watched, or resets it, through
phase 3's routes and with its _Undo_. An action with nothing to do says so and
sends nothing. After a reset the play button offers the first regular episode.
The two old bulk routes go, with their mutators and wire calls.

### Acceptance criteria

- [ ] `episodesUpTo`: across seasons and including its own episode, the
      specials left out from a regular episode, only the specials up to it
      from a special.
- [ ] A bulk mark leaves an already Watched episode alone, its second
      viewing's position included.
- [ ] The Season page's **Watched ▾** and the Series page's check each open
      two items whose labels never change; the reset is the **Danger row**; no
      dialog is asked.
- [ ] `CircleToggle` as a menu's trigger passes `ref`, `aria-haspopup` and
      `aria-expanded` through and drops `aria-pressed`; as a toggle it is
      unchanged. The accent wash still marks a fully watched show.
- [ ] With nothing to do, a plain notice in the PRD's words and no request; on
      a show with no episodes, neither.
- [ ] _Undo_ over a whole show brings back every position and stamp.
- [ ] The client's **Next episode** offers regular episodes before specials,
      as the server's does.
- [ ] The two old routes answer `404`, and nothing of `setSeasonWatched`,
      `setSeriesWatched` or their wire calls is left.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: Other seasons

**User stories**: 40 to 43

### What to build

At the foot of the Season page, each other season is a **Season card** with
its poster and how much of it is watched, in place of a name pill. Both pages
draw their cards from one shared model.

### Acceptance criteria

- [ ] _Other seasons_ draws a card for each season but the open one, as the
      Series page draws it, its count following a mark at once.
- [ ] A press opens that season at its top as a Sideways move, and Back goes
      to the series however many seasons were moved through.
- [ ] A one-season show has no _Other seasons_ heading.
- [ ] The Series page's cards are as they were, over the shared model.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 6: The film's Undo

**User stories**: 31, and 33, 35, 36 and 38 for a film

### What to build

On the **Movie detail page**, a press on the check that costs a Resume
position says _Marked “Heat” watched._ and offers _Undo_, which puts the film
back exactly as it was. Any other press stays silent, and the check looks as
it did.

### Acceptance criteria

- [ ] The movie watch slice restores a Watch state exactly, the stamp
      included, as one change to the title.
- [ ] The route answers the echo, `400` and `404`, a series' id among the
      last.
- [ ] Over a position the notice rises once stored; with none, and on
      unmarking, nothing rises; a refused mark puts the film back in silence.
- [ ] _Undo_ brings _Resume_ back at once; refused, the mark comes back.
- [ ] A second press takes the standing _Undo_ off; leaving the page does too.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 7: The walk

**User stories**: none new; it proves 13, 24, 28, 29, 40 and 41 in the real
window

### What to build

The `watchedEdit` end-to-end spec in its own **Spec sandbox**: a show with an
episode part-watched; _Mark everything up to here_, _Undo_, and it still says
_Resume_; then _Reset season_, and an Other season's card. The checklist's
step 70 entry is read against what shipped.

### Acceptance criteria

- [ ] `watchedEdit` passes under `npm run e2e`: the position survives _Undo_,
      the reset season has no mark or _Resume_ left, and the card opens its
      season.
- [ ] It finds things by role, label and text; the earlier specs still pass.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's
      step 70 entry describes what shipped and stays 🚧.
- [ ] The full suite and the typecheck (`--force`) are green.
