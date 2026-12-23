# Watched edit: handoff

> **Grilled in [design log 88](../../design-logs/88-watched-edit.md)
> (2026-12-23).** Where this proposal and the log differ, the log wins. The
> main differences: the menus are the existing `Menu`, not a new `ActionMenu`;
> one `watch-marks` route replaces the season and series ones, and a
> `watch-states` route is Undo; marking watched does stamp **Last watched at**;
> _up to here_ leaves the specials out; a press that costs a **Resume position**
> offers Undo, on the round button and on the Movie detail page's check; a new
> mark takes the last Undo off. Phase 1 carries the prototype as the log amends
> it.

Initiative `watched-edit`, proposed step 70. A **Claude Design** handoff, written
before the `grill-me`. It is a proposal: everything under _Open questions_ is the
grill's to settle, and the rules in the first sections are what the prototype does
until it rules.

## The problem

A series is marked watched in three places, and none of them is quick to read or to
undo:

- The **Episode row** ends in a 30px square box. A square reads as _select this row_,
  not _watched_. It cannot show an episode that is half watched, and its tooltip is
  the only word on it.
- The **Season page** has one text button whose label flips between _Mark season
  watched_ and _Mark season unwatched_, so what a press does depends on a state the
  person has to notice first.
- The **Series page** has a check icon beside Play with no word on it at all.

What the family cannot do: join a show at season 3 and say _everything before this is
watched_; clear the partial progress of one episode without marking it watched first;
reset a season or a whole show; or take back a mark that was a slip (log 22 Q39 made
the marks optimistic, with no way to undo them).

## What it is

- A round **Watched button** on every **Episode row**, 36px, three states: an empty
  ring (unwatched), a ring filling to the resume point (in progress), a filled accent
  disc with a check (watched). One press flips it. It is the Poster card's round
  Favorite and Watched shape.
- A **⋯ menu** on every Episode row: _Mark as watched_ (or _Mark as unwatched_ once it
  is), _Mark everything up to here as watched_, and, on an in-progress episode only,
  _Start over (clear progress)_.
- A **Watched ▾** menu on the **Season page** (_Mark season as watched_, _Reset season_)
  and the same menu on the **Series page**: the check button opens _Mark series as
  watched_ and _Reset all seasons_. Each item is always worded for what it does.
- Every bulk action answers with a snackbar that counts what changed and offers
  **Undo** for 7 seconds. There is no confirm dialog.
- On the **Season page**, _Other seasons_ shows the series page's **Season cards** (poster,
  numeral, watched count) in place of the name pills.

## Prototype

Open the design's **FamilyFlix** page. Series tab → a show → **Season 1**:

1. Press a round button: the episode flips, no snackbar (a single press is its own undo).
2. Open an episode's ⋯ → _Mark everything up to here as watched_ → the snackbar counts
   them → **Undo**.
3. Find an in-progress episode (a partly filled ring): ⋯ → _Start over_.
4. **Watched ▾** → _Reset season_ → **Undo**. Press it again on a season with nothing to
   reset: the snackbar says so.
5. Back to the series: the check button → _Mark series as watched_, _Reset all seasons_.
6. At the foot of a season: _Other seasons_ are cards; press one to move there.
7. Press an episode's row: it still plays. Press its button or ⋯: it does not.

| File                                                                          | Status      | What                                                                                                                                                                                            |
| ----------------------------------------------------------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mol.WatchedButton.dc.html`                                                   | **new**     | The round 36px state button: ring, progress ring, filled check. `aria-pressed` when watched                                                                                                     |
| `mol.ActionMenu.dc.html`                                                      | **new**     | The small list a button opens under itself, with a click-away layer. The series ⋯ menu's panel                                                                                                  |
| `mol.EpisodeRow.dc.html`                                                      | **changed** | The square box is gone: `WatchedButton`, then a ⋯ (`prim.IconButton` `more`) with its menu. `menuOpen`, `menuItems`, `onToggleMenu`, `onCloseMenu`. The hover lift stops while the menu is open |
| `page.SeasonPage.dc.html`                                                     | **changed** | The label-flipping button becomes **Watched ▾** and its menu; each row gets its menu props; _Other seasons_ draws Season cards, not pills                                                       |
| `mol.SeasonCard.dc.html`                                                      | unchanged   | The series page's card, imported by the season page too                                                                                                                                         |
| `page.SeriesPage.dc.html`                                                     | **changed** | The check button keeps its place and opens the Watched menu                                                                                                                                     |
| `FamilyFlix.dc.html`                                                          | **changed** | Router, prototype only: `watchMenu`, `setWatch` (one writer, with count and Undo), `episodeMenuItems`, `episodesUpTo`                                                                           |
| `prim.IconButton.dc.html`, `prim.ProgressBar.dc.html`, `mol.Snackbar.dc.html` | unchanged   | Copies of what the row and the router already use                                                                                                                                               |

No new icon: the ⋯ is `IconButton`'s `more`, the check is the series page's own inline
check, the ▾ is the glyph `FilterDropdown` already uses. No screenshots: this session
never rendered the prototype. Open it and look before the grill.

## The interaction

### Watched button

- 36px, round, on the row's right edge, 4px before the ⋯ (16px from the text).
  Target 36px, up from 30px.
- Unwatched: a 2px ring in `text-faint`; hover tints it `accent`. In progress: a ring
  filled clockwise to the resume percent in `accent` over `border`, 3px inside; hover
  as unwatched. Watched: `accent` disc, `#1a1109` check, hover brightens.
- A press on an unwatched or in-progress episode marks it watched (progress is
  cleared, as `markWatched` does); on a watched one it marks it unwatched. It stops
  propagation: the row opens the episode, the button only marks it.
- Name: _Watched · S02E04_ with `aria-pressed`; the tooltip says what a press does.

### Episode menu

- Opens under the ⋯, right-aligned, 300px wide. One menu at a time: opening another,
  pressing away, choosing an item, leaving the screen or playing closes it.
- _Mark as watched_ / _Mark as unwatched_ (by state). _Mark everything up to here as
  watched_: every episode up to and including this one, **across seasons**, in watching
  order. _Start over (clear progress)_: only when the episode is in progress; clears
  the resume position and leaves it unwatched.
- Items are never disabled (Restraint). An item with nothing to do closes the menu and
  says so in a snackbar: _Everything up to here is already watched._

### Season and series menu

- **Watched ▾**: a 38px pill, outline, on the count line's right edge, where the old
  button sat. The series page keeps its 58px round check button beside Play and the
  heart; it opens the menu under it, left-aligned.
- Season: _Mark season as watched_, _Reset season_. Series: _Mark series as watched_,
  _Reset all seasons_. **Reset** is the danger colour: it marks every episode unwatched
  **and clears every resume position**.
- The check button on the series page still shows the accent wash when every episode
  is watched.

### Undo

- Every multi-episode action, and Start over, pushes a snackbar for 7s: _Marked 4
  episodes watched._ / _Reset 8 episodes._ / _Cleared the progress of 1 episode._, with
  **Undo**. The count is the episodes that actually changed.
- Undo puts each changed episode back exactly as it was, **resume position included**.
  A single round-button press has no snackbar.
- No change, no write, an info snackbar (4s) with no Undo.

## Where it goes in the code

| Piece                    | Location                                                                                                | Notes                                                                                                    |
| ------------------------ | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `WatchedButton`          | `src/components/WatchedButton/`                                                                         | New. `state`, `percent`, `rowLabel`, `onToggle`                                                          |
| `ActionMenu`             | `src/components/ActionMenu/`                                                                            | New. `open`, `items`, `align`, `width`, `onClose`. The series ⋯ menu could become its first other caller |
| `EpisodeRow`             | `src/components/EpisodeRow/`                                                                            | The box goes; `WatchedButton`, `IconButton` and `ActionMenu` come in; menu state is the season feature's |
| Season page, Series page | `src/pages/`, `src/features/series/`                                                                    | The Watched menus; the page stays a thin composer                                                        |
| `useWatchedEdit` (hook)  | `src/features/series/`                                                                                  | Proposed: owns the open menu, the actions, the counts and Undo. The prototype's `setWatch` is its model  |
| Server                   | `server/src/routes/` (`/episodes/:id/watched`, `/series/:id/watched`, `/series/:id/seasons/:n/watched`) | See below                                                                                                |

### Server (to confirm)

The three routes exist, each `POST { value }`, optimistic on screen (log 22 Q39), and
all keep the movie's semantics: watched zeroes the resume position, **unwatched clears
`watched` only**. This handoff needs more:

- **Reset clears the resume position too.** `value: false` today leaves it. Either a
  second flag (`{ value: false, clearProgress: true }`) or a change to what unwatched
  means (open question 2).
- **Up to here** spans seasons: no route marks an arbitrary run. Either one request
  per season plus the episode's own, or `POST /api/series/:id/watched-through
{ episodeId }`.
- **Undo of a reset** has to restore resume positions, which `{ value }` cannot.
  Either the client re-posts each episode's old state, or a restore route takes
  `[{ episodeId, watched, resumeSeconds }]` (open question 5).
- Marking a whole series watched or reset must not stamp **Last watched at** for the
  episodes it touches: marking is not watching (the Continue edit rule, log 87).
  To confirm.

## Open questions

1. **Reset and progress.** Reset clears the resume position as well as the watched
   mark (drawn). Or only the mark, leaving a half-watched episode half watched?
2. **What unwatched means.** Today unwatched keeps the resume position (log 22 Q39).
   Keep that for the single press and use Reset only for the clear (drawn), or make
   every unwatched clear it?
3. **Up to here: scope.** Across seasons (drawn) or within the season shown? Does it
   include the episode it was opened on (drawn: yes)?
4. **Up to here: an episode in progress before it.** Marked watched (drawn), or left?
5. **Undo of a reset.** Restore resume positions exactly (drawn) at the cost of a
   restore route, or restore only the watched flags?
6. **Undo time and stacking.** 7s and one at a time, as Continue edit, or longer for
   a whole series? What does a second action do to the first one's Undo?
7. **Confirm for a whole series.** Undo only (drawn), or a dialog for _Reset all
   seasons_ because it is the largest action?
8. **The ⋯ on every row.** Drawn, or a long press, or a right-click menu as well? A
   row of eight is eight ⋯.
9. **The round button on a partly watched episode.** A press marks it watched (drawn).
   Should it clear the progress instead, or ask?
10. **The Series page button.** An icon with a menu (drawn), or the same **Watched ▾**
    pill as the season page, which costs the row's width?
11. **Season cards.** A quick mark on the series page's season cards (not drawn)?
12. **Movies.** The Movie detail page's round watched button and the poster card's
    toggle: should they take the same three-state ring and a _Start over_?
13. **Keyboard.** The menu is not drawn with focus moved into it, arrow keys or Escape;
    where focus goes after an action and after Undo is proposed here, not drawn.
14. **Other seasons.** Cards (drawn, 160–200px wide, left-aligned) or the old pills? Cards show progress at a glance but cost height on a season with many siblings; a single row that scrolls sideways is the alternative.
15. **Naming.** The trigger is called _Watched_ (drawn; it matches the round button's name, and "Mark" alone does not say what it marks). _Reset_, _Start over_, _Mark everything up to here_: the family's words?

## Glossary candidates

| Term               | Definition                                                                                                           |
| ------------------ | -------------------------------------------------------------------------------------------------------------------- |
| **Watched button** | The round control on an **Episode row** with three states (unwatched, in progress, watched); one press flips watched |
| **Episode menu**   | The ⋯ list on an **Episode row**: mark, mark up to here, start over                                                  |
| **Watched menu**   | The list on the **Season page** and the **Series page** with _Mark … as watched_ and _Reset …_                       |
| **Reset**          | Marks every episode in scope unwatched **and** clears each **Resume position**                                       |
| **Start over**     | Clears one in-progress episode's **Resume position**; it stays unwatched                                             |
| **Up to here**     | Every episode up to and including one, across seasons, in watching order                                             |

## COMPONENT-SPEC entries (for Phase 1)

### WatchedButton: `mol.WatchedButton.dc.html` (new)

Target: `components/WatchedButton/` · the round state button. Props: `state`
(`'unwatched' | 'progress' | 'watched'`), `percent` (0–100, the ring's fill when
`progress`), `rowLabel` (`S02E04`), `onToggle(e)`. 36px, `border-radius: 50%`, `button`
with `aria-pressed` (true when watched) and the name _Watched · {rowLabel}_. In progress
it draws a `conic-gradient` ring and a `surface` disc 3px inside; watched, an accent disc
and a `CheckIcon` (§3a, 18px, stroke 2.6). The caller stops the click.

### ActionMenu: `mol.ActionMenu.dc.html` (new)

Target: `components/ActionMenu/` · a list under a button. Props: `open`, `items`
(`{ label, tone?: 'danger', onSelect }[]`), `align` (`'left' | 'right'`), `width`,
`onClose`. The caller wraps the trigger in `position: relative` and owns `open`. Draws a
fixed click-away layer (z 40) and the panel (z 45): `surface-2`, 1px `border`,
`radius-md`, 6px padding, `0 18px 50px rgba(0,0,0,.5)`, `ffPop .14s`. Items are 15px,
10px 12px, `radius 8`, hover `surface-3`, `role="menuitem"`, `tabindex="0"`. Items are
never disabled.

### EpisodeRow: `mol.EpisodeRow.dc.html` (amended)

The trailing 30px square checkbox is replaced by `WatchedButton`, a 36px ⋯
(`IconButton` `more`, `ghost`) and `ActionMenu`, in one wrapper that stops the click so
neither opens the player. New props: `menuOpen`, `menuItems`, `onToggleMenu`,
`onCloseMenu`. While the menu is open the row's hover lift is off (a transform would
carry the fixed click-away layer with it) and the row sits above its neighbours
(`z-index: 20`).

### Season page and Series page (amended)

Season: _Other seasons_ is a grid of `SeasonCard` (`repeat(auto-fill, minmax(160px, 200px))`, `--space-5` gap), each item `{ card, open }` with the card model the series page builds; the pills are gone. The count line ends in a **Watched ▾** pill (38px, outline, accent on hover and
focus ring) with `aria-haspopup="menu"`, and its `ActionMenu` (right-aligned, 240px).
Series: the 58px round check button keeps its place and opens an `ActionMenu` (left-
aligned, 240px) with `aria-haspopup="menu"`; its accent wash still marks a fully watched
show.
