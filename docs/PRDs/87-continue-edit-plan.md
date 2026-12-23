# Plan: Continue edit

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/813

An _Edit_ pill beside the _Continue Watching_ heading turns every card's play
badge into _Remove_, on both tabs and in both **Row views**. A removed title
is **Removed from Continue** and nothing else, with _Undo_ for 7 seconds, and
comes back the next time it is watched. The spec is design log 87 and the
PRD; phase 1 amends the prototype first.

## Running the phases

**All five phases are AFK and run under `issue-loop`, in order.** Log 87 and
the PRD settled every decision, so none is left open.

- The phases are the PRD's own five, each building on the one before.
- **Phases 2 to 4 each start from their own RED test** (`tdd`). Phase 1 is
  proved by reading it against log 87. Phase 5's spec covers shipped
  behaviour and lands green as a `test:` commit.
- **Phase 2 opens with the cards' shared key handling** (`openOnKey` and the
  Continue card's new root), which changes nothing on screen and is an issue
  of its own.
- **No release between phases 2 and 3**: until _Undo_ lands, a wrong press is
  taken back only by watching the title.
- The glossary was written in the grill-me. The checklist's step 69 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: `POST /api/movies/:id/continue-removed` (phase 2) and
  `POST /api/series/:id/continue-removed` (phase 4), both **Single-signal
  writes**: body `{ value: boolean }`, answer `{ value }`; `true` stamps now,
  `false` clears. Not a boolean is a `400`; an unknown id, or the other
  kind's, a `404`. A title that isn't **In-progress** is accepted.
- **Schema**: migration 19 adds a nullable `continue_removed_at` to `movies`
  and to `series`, an ISO string (phase 2, both columns at once). No new
  Setting, no new dependency, no **Library sheet** column.
- **The rule**: a title is in the row when it is In-progress and has no
  stamp, or a **Last watched at** later than its stamp; for a series, the
  latest of any of its episodes. Nothing clears the stamp on a watch. The
  clause runs before the limit of 15 and belongs to the row, not to
  In-progress.
- **The write** moves one column: neither Last watched at nor `updated_at`,
  and it does not have the Library sheet rewritten.
- **Key models**: `MovieQuery.inProgressOnly` becomes `continueOnly`. No
  payload carries the state, since no screen draws it.
- **One owner each**: `ContinueRow` holds the edit mode, `CardCarousel` the
  focus after a removal, `useContinueRemoval` the removal, its notice and
  _Undo_. The **Snackbar stack** gains no `duration`.
- **Title ids, not card ids**: a series' card carries an episode's id, so the
  hook is told how a card's id becomes its title's.
- **Words**: the button says _Remove_, the state is **Removed from
  Continue**. **Take out** is never used here.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for 1 to 4, 11 and 18

### What to build

The Row edit button, the Continue card, the card carousel, the Library page,
the Icon and the router go from the handoff into `docs/handoff/`, with log
87's two changes: the router removes a show by its series, and leaving a tab
or Browse takes the removal snackbars off. `COMPONENT-SPEC.md` follows.

### Acceptance criteria

- [ ] `mol.RowEditButton` is in `docs/handoff/`; `mol.ContinueCard`,
      `feat.CardCarousel`, `page.LibraryPage`, `prim.Icon` and `FamilyFlix`
      carry the edit mode, and nothing shipped since the handoff was drawn is
      lost from them.
- [ ] In `FamilyFlix.dc.html` removing an episode's card removes its whole
      show, and leaving the tab or Browse dismisses the removal snackbars.
- [ ] The unused `check` path in the handoff's `prim.Icon` is not carried.
- [ ] `COMPONENT-SPEC.md` gains the pill and amends the icons, the Continue
      card, the carousel and the Library page.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: Remove a film, By genre

**User stories**: 1 to 5, 7 to 17, 25, 27 to 29, 32, 33, 36 to 38, and the
hint's half of 39, for Movies under _By genre_

### What to build

First, with nothing changed on screen: Enter and Space open a card through
one helper, `openOnKey`, and the Continue card's root becomes the Poster
card's, a `div` with the button role, so it can hold a button.

Then the removal, from the column to the card: the stamp and its route, the
row's own clause, the pill, the hint, the round _Remove_ and
`useContinueRemoval` with its refusal and its reload behind the **Skeleton
latch**. A `ContinueRow` given no `onRemove` draws no pill, so the other
three bodies are as they were.

### Acceptance criteria

- [ ] `openOnKey`: Enter and Space open and don't scroll; the Poster card's
      suite stays green unchanged over it; the Continue card opens by press
      and by key and is named by its title.
- [ ] Migration 19: both columns exist and existing rows hold `NULL`.
- [ ] The movie watch slice stamps and clears, leaving Last watched at,
      `updated_at` and the **Resume position** as they were.
- [ ] `continueOnly` replaces `inProgressOnly`: out when stamped, back after a
      **Watch tick**, out with a `null` Last watched at, the 16th film coming
      in; the film still In-progress elsewhere.
- [ ] The movie route answers the echo, `400` and `404`, a series' id among
      the last.
- [ ] `RowEditButton` draws _Edit_ and _Done_ at one width, with
      `aria-pressed` and a name that says what a press does.
- [ ] While editing, the Continue card is inert but for _Remove_, named
      _Remove “…” from Continue Watching_; the hint is a `status`.
- [ ] `ContinueRow` draws nothing when emptied but stays mounted, still in
      edit mode; a row without `onRemove` draws no pill; `RowSection` without
      `beside` keeps its markup.
- [ ] `useContinueRemoval`: the card leaves at once, the save goes out, then
      the body reads again; a refusal puts the card back; two removals with a
      stale read between them flash nothing back.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Undo and focus

**User stories**: 18 to 24, 34, 35, and the announcement's half of 39

### What to build

Once a removal is stored, a snackbar names the title and offers _Undo_. The
hook takes its own notice off after 7 seconds, and all of them when the body
unmounts. _Undo_ saves `false` and reads again, so the server decides the
place. After a removal the focus goes to the next card's _Remove_, or to the
previous one's when the last card went, and a held Enter removes one title.

### Acceptance criteria

- [ ] The snackbar rises only after the save is stored, one per title, each
      with its own _Undo_; a refused removal raises none.
- [ ] _Undo_ puts the title back where it was; on the row's last title the
      row returns still in edit mode; a refused _Undo_ leaves the title out
      and raises nothing.
- [ ] The notice goes by itself after 7 seconds; ✕ closes it and the title
      stays removed.
- [ ] On unmount the notices and timers go; a save still on its way finishes,
      raises no notice and reads nothing.
- [ ] `CardCarousel` moves the focus after a removal in the middle and at the
      end, and does nothing on an emptied row.
- [ ] A repeated Enter on _Remove_ is ignored.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: Everywhere

**User stories**: 6, 26, 30, 31, and the stories of phases 2 and 3 for the
other three bodies

### What to build

Movies under _All_, then the Series tab in both Row views: the series
mutator, its clause and its route. Removing a show's card removes the show,
and any of its episodes brings it back. `onRemove` becomes required.

### Acceptance criteria

- [ ] The series watch slice stamps and clears, leaves the episodes'
      positions and watched states alone, and answers `false` for an unknown
      series.
- [ ] The series' continue query: out when stamped, no other episode of the
      show taking its place, back by any episode watched later, out while
      every Last watched at is `null`, the 16th show coming in.
- [ ] The series route answers the echo, `400` and `404`, a movie's id among
      the last.
- [ ] `useContinueRemoval` over an episode's card saves its series' id, and
      the snackbar carries the card's own title.
- [ ] `MovieGrid`, `SeriesRows` and `SeriesGrid` each send a removal to the
      right route.
- [ ] `onRemove` is required on `ContinueRow`.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: The walk

**User stories**: none new; it proves 1, 5, 12, 18, 19 and 27 in the real
window

### What to build

The `continueEdit` end-to-end spec in its own **Spec sandbox**: three films
_In progress_ by their sheet; _Edit_, remove two, _Undo_ one, _Done_; then
the other is played from its page past a Watch tick. The checklist's step 69
entry is read against what shipped.

### Acceptance criteria

- [ ] `continueEdit` passes under `npm run e2e`: two removed, one back in its
      place by _Undo_, and the other at the front of the row once watched.
- [ ] It finds things by role, label and text; the earlier specs still pass.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's
      step 69 entry describes what shipped and stays 🚧.
- [ ] The full suite and the typecheck (`--force`) are green.
