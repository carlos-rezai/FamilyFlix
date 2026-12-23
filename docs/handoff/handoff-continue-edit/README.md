# Continue edit: handoff

> **Grilled in [design log 87](../../design-logs/87-continue-edit.md)
> (2026-12-23).** Where this proposal and the log differ, the log wins. The
> main differences: the state is **Removed from Continue**
> (`continue_removed_at`), not "taken out"; the wire is one `POST { value }`
> per kind, not `POST` / `DELETE`; a series card removes the whole series;
> `ContinueRow` owns the edit mode; the snackbar goes when its screen does.
> Phase 1 carries the prototype as the log amends it.

Initiative `continue-edit`, proposed step 69. A **Claude Design** handoff, written
before the `grill-me`. It is a proposal: everything under _Open questions_ is the
grill's to settle, and the rules in the first sections are what the prototype does
until it rules.

## The problem

The **Continue Watching row** holds every **In-progress** title, newest watched first,
and a title leaves it only by being finished. A family with three shows going who no
longer wants to watch one of them has no way to say so. Today they open the show's
page, press the watched tick twice (so every episode is marked watched, then
unwatched), and the show leaves the row. That costs the show's whole **Resume
position** and every episode's watched state with it.

Design log 09 Q17 chose _no remove control_ ("the existing exit is the detail page's
watched tick … adding one is a prototype amendment"). This handoff is that
amendment.

## What it is

An **Edit** pill (pencil and the word) right after the row's heading. Pressed, it becomes a filled **Done**, and every card
in the row swaps its play badge for a round **Remove** button. Removing a card takes
the title out of the row and offers **Undo** in a snackbar. Nothing watched is lost:
the title keeps its **Resume position**, its page still says _Resume_, and it comes
back to the row by itself the next time it is watched.

It applies to both rows that carry **Continue cards**: the Movies tab's **Continue
Watching row** and the Series tab's row of **Episode continue cards**. It is not on
the **Favorites row**, a **Genre row** or the **Library grid**.

## Prototype

Open the design's **FamilyFlix** page. On Browse, **Movies** tab: _Continue Watching_
→ **Edit** → press ✕ on a card → **Undo** in the snackbar, or **Done**. The same on the
**Series** tab. Press a card (outside Edit) and it plays as before; play it again after
removing it and it returns to the row.

| File                                          | Status      | What                                                                                                                                                          |
| --------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `mol.ContinueCard.dc.html`                    | **changed** | `editing` and `onRemove`. Editing: the play badge gives way to the Remove button in its place and size; the card no longer opens or lifts                     |
| `feat.CardCarousel.dc.html`                   | **changed** | `editing`, passed to the Continue variant only, and each item's `remove`                                                                                      |
| `page.LibraryPage.dc.html`                    | **changed** | Both Continue headings become a row: the heading, then the **Edit** / **Done** pill right after it, and in edit mode a one-line hint                          |
| `FamilyFlix.dc.html`                          | **changed** | The router, prototype only: `continueEditing`, the hidden set, Remove, Undo, and the return on play                                                           |
| `mol.RowEditButton.dc.html`                   | **new**     | The 36px pill toggle: pencil and _Edit_ on a hairline outline; in edit mode _Done_ alone, filled `accent`. `aria-pressed`, a name that says what a press does |
| `prim.Icon.dc.html`                           | **changed** | One name added: `pencil` (new `PencilIcon`). A `check` path is also kept for the grill, unused (see question on Done)                                         |
| `prim.Button.dc.html`, `mol.Snackbar.dc.html` | unchanged   | Copies of what the router already uses                                                                                                                        |

No screenshots: this session never rendered the prototype. Open it and look before
the grill.

## The interaction

### Edit / Done

- A `mol.RowEditButton`: a 36px pill, 12px (`--space-3`) after the 24px serif heading
  and centred on it. Off: a pencil (16px) and **Edit** on a hairline outline, `text-dim`;
  hover tints border and text `accent`. On: **Done** alone (no icon), filled `accent`: the
  one filled control in view, since it is the way out. A toggle (`aria-pressed`); the
  accessible name says what a press does (_Edit Continue Watching_ / _Done editing
  Continue Watching_).
- Both states share one width (`min-width` 92px, enough for the pencil and _Edit_; _Done_
  is centred in it), so the pill does not jump when pressed and the hint never shifts.
- Words, not icons, for both states. A round pencil beside a heading is easy to miss for
  a household, and a check reads as "save", but nothing is saved: each Remove has already
  happened. (Tried first: a round pencil / check, replaced after review.)
- In edit mode a hint sits after the button: _Remove titles from this row. Your progress
  is kept._ (`role="status"`, `text-dim`, 14px). It states the safety of the action once,
  so the cards need no label.
- Always there while the row is (a row of one card has it too).
- It is the row's own: one row is edited at a time. Leaving the tab, or Browse,
  turns edit mode off.
- The row hides entirely when the last card goes (the rule it already has), which
  ends edit mode with it. **Undo** brings the row back _in edit mode_, so a mis-press
  on the last card is recoverable in place.

### Remove

- In edit mode each card's 40px play badge (top-right, 12px in) is replaced by a 40px
  round button: `rgba(18,14,10,.72)` fill, 1px `rgba(255,255,255,.28)` ring, blur 4px,
  a 18px ✕ (2.4px stroke, round caps) in white. Hover: `danger` fill and ring, glyph
  `#1a1109`. Press: scale .94 over 60ms. Focus-visible: the 3px `--color-focus-ring`.
- The card itself is inert while editing: it neither opens nor lifts nor takes a hover
  (the poster takes no pointer), the cursor is the default, and the title, the
  **Resume label** and the progress track are drawn as they are.
- `aria-label`: _Remove “Comet Season” from Continue Watching_; an Episode continue
  card's carries its _Harbor & Vine · S02E04_. `title`: _Remove from Continue
  Watching_.
- A press removes at once. No dialog: it takes nothing away that is not given back
  (below), and **Undo** is one press.
- The row closes up (the carousel re-measures its arrows), and the **row cap** of 15
  refills from the title that was 16th.
- **Focus** (proposed; the prototype does not move it): the next card's Remove, or
  the previous one's if the removed card was last, or **Done** if the row is now
  empty. A screen reader hears the snackbar's text (see below).

### Undo

- The app's `mol.Snackbar`, `info`: _Removed “Comet Season” from Continue Watching._
  with **Undo**, dismissible, 7s. One snackbar per removal; they stack as the app's
  already do.
- **Undo** puts the title back where its last-watched stamp puts it, not at the front.

### What Remove does to the title (the rule)

A title is in the row when it is **In-progress** and not **Taken out of Continue**.
**Taken out** is a stamp (`continue_hidden_at`). A title leaves the row when it is
stamped, and comes back when **Last watched at** is later than the stamp, which any
**Watch tick** causes (the first tick of the player is the earliest it can happen,
log 09). **Undo** clears the stamp. Nothing else changes: the **Resume position**, the
episode positions and the watched states stay, the title's page still offers _Resume_,
and the **Next episode** is the same.

Why a stamp and not clearing the position (what the workaround does): you can leave a
show alone and still pick it up later from its page, or from where you stopped.
(Open question 1.)

## Where it goes in the code

| Piece                                          | Location                             | Notes                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `ContinueCard`                                 | `src/components/ContinueCard/`       | `editing`, `onRemove`; the Remove button is the card's own                                                                                |
| `CardCarousel`                                 | `src/features/library/CardCarousel/` | `editing`; each `CarouselItem` of the continue variant carries `onRemove`                                                                 |
| `ContinueRow` and the Series tab's episode row | `src/features/library/`              | The heading row with `RowEditButton`; the edit state, one boolean per row, reset on tab change and unmount                                |
| Library page                                   | `src/pages/`                         | Stays a thin composer                                                                                                                     |
| Server                                         | `src/server/` (`watch`, `home`)      | `continue_hidden_at` on the movie, and for a series' episode card on the series. The Home sections' continue builders read it (see below) |

### Server (to confirm)

- `POST /api/movies/:id/continue-hidden` stamps `continue_hidden_at = now`;
  `DELETE` clears it (Undo). The same pair on `/api/series/:id/continue-hidden`.
  `204`; `404` for an unknown id. A movie that is not **In-progress** is refused
  (`409`): there is nothing to take out.
- The **Home payload**'s `continueWatching` and the Series tab's continue list keep a
  title when `hidden_at` is null or `last_watched_at > hidden_at`.
- `setResumePosition` and `markWatched` stay the only writers of **Last watched at**;
  nothing new writes it, so a rating or a favourite still cannot bring a title back.
- Not in the **Sheet** (the columns stay 22): a re-import forgets which titles were
  taken out. (Open question 9.)
- The e2e walk: Edit, remove two, Undo one, play the other, find it back.

## Open questions

1. **Stamp or clear?** Remove keeps the position and brings the title back on the
   next watch (drawn), or it clears the **Resume position** (what the workaround
   does today), or it only hides until Undo and never comes back by itself?
2. **The return rule.** A later **Watch tick** brings it back (drawn). Or only
   starting it from its page, or never until the family restores it?
3. **A series' card.** The spec says one Episode continue card per **Series**; the
   prototype's data has one per part-watched episode. Does Remove take the whole
   series out (the stamp on the series, drawn for code) or one episode?
4. **The entry.** An Edit pill beside the heading (drawn), a ⋯ on every card, a ✕
   on hover, or a long press? Edit costs a press to start and keeps the cards clean;
   a hover ✕ is quicker and invisible on a touch screen.
5. **Staying in edit mode** after each removal (drawn), so three can go in a row, or
   leaving it after one?
6. **No confirmation, Undo for 7s.** Right? Several removals stack several snackbars;
   one _Removed 3 titles · Undo_ instead?
7. **Seeing what is taken out.** Is there a place for it (a _Taken out of Continue_
   list in Settings, or a count on the row), or does a taken-out title simply wait for
   its next watch?
8. **A title with a tiny position.** The **Sheet resume point** (a 1-second
   position) puts a title in the row; Remove should take it out the same way. Fine?
9. **The Sheet.** The 22 columns stay (log 78 Q9, amended): the stamp is not exported
   and a re-import forgets it. Acceptable, or a column?
10. **Name.** _Remove_ (the button's word, log 09's), or _Take out_ (the Missing
    check's), or _Hide_? What does the glossary call the state, **Taken out of
    Continue**?
11. **The other shelves.** Should the **Favorites row** and a **Genre row** be
    editable the same way? Proposed no: a favourite is already a deliberate yes.
12. **Where else does a taken-out title show as in-progress?** The poster card's
    progress track and the title's page keep showing it: right?
13. **Edit while a filter narrows the row.** The row is narrowed by the Library query
    like everything else; a removal outside the narrowed view is not possible. Fine?

## Glossary candidates

| Term                      | Definition                                                                                                                                                                                            |
| ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Continue edit**         | The **Continue Watching row**'s edit mode: the **Edit** pill beside its heading turns every **Continue card**'s play badge into **Remove**, and **Done** ends it. One boolean, per row; not persisted |
| **Taken out of Continue** | A title with `continue_hidden_at` set and no **Watch tick** since. It stays **In-progress** and keeps its **Resume position**; only the row leaves it out                                             |
| **Remove**                | The ✕ on a **Continue card** in **Continue edit**; stamps the title, offers Undo                                                                                                                      |

## COMPONENT-SPEC entries (for Phase 1)

### ContinueCard: `mol.ContinueCard.dc.html` (amended)

New props: `editing` (boolean, default `false`) and `onRemove` (`() => void`). While
`editing`, the play badge is not drawn; a 40px round `<button>` sits in its place, with
the `aria-label` _Remove “{title}” from Continue Watching_, and the card stops opening
(`onOpen` is not called), lifting and taking hover. Press stops propagation. Its
`ContinueCardMovie` view model is unchanged.

### CardCarousel: `feat.CardCarousel.dc.html` (amended)

New prop `editing` (boolean), read by the `continue` variant only and passed to each
`ContinueCard`. A `CarouselItem` of that variant gains `remove: () => void`.

### Library page: `page.LibraryPage.dc.html` (amended)

The Continue Watching heading (movies, and the Series tab's) becomes a row: the
24px serif heading and, right after it, a `mol.RowEditButton` (_Edit_ / _Done_) and, in edit mode, the one-line hint. The page owns one boolean, reset on tab change and on leaving.

### New atoms and molecule (COMPONENT-SPEC)

- `PencilIcon`, new, through `IconBase` (§3a): path `M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z` plus the stroke `M14.5 7.5l3 3`, stroke 1.8, `currentColor`. (`CheckIcon` is already inventoried; the prototype keeps a path for it but no longer uses it.)
- `RowEditButton` (molecule, `src/components/`): props `editing`, `rowName`, `onClick`. A 36px pill; the accessible name is built from `rowName`, the visible text is _Edit_ / _Done_. Reusable for the other shelves if question 9 widens edit.
