# 87: Continue edit

> **Initiative:** `continue-edit`
> **PRD:** not yet written; step 69 of the build order
> **Handoff:** `docs/handoff/handoff-continue-edit/README.md`; phase 1 carries
> its prototype into `docs/handoff/`, amended by this log, and
> `COMPONENT-SPEC.md` to it

This log is the `grill-me` session for **Continue edit** (step 69), held
against the code as it stood on 2026-12-23 (`55ec7ee3`). It is an immutable
snapshot of that moment. The session ran alone, and the maintainer approved
every recommendation in advance, asking that the prototype be translated 1:1
while the codebase stays consistent with its naming, code conventions, patterns
and architecture. Log 09 left _Remove from Continue Watching_ out as "a
prototype amendment"; the handoff is that amendment.

## Background

What exists, read off the code:

- **One row, four bodies.** `ContinueRow` draws the **Continue Watching row**
  for `MovieRows`, `MovieGrid`, `SeriesRows` and `SeriesGrid`, over
  `RowSection` and `CardCarousel`. It returns nothing when it has no card.
- **What puts a title there.** A **Movie** that is **In-progress**
  (`IN_PROGRESS` in `library/browse`), by **Last watched at**, at most 15. On
  the Series tab, one **Episode continue card** per **Series**, for its
  earliest part-watched **Episode** (log 22 Q29). The card's id is the
  episode's.
- **Last watched at** is written by a **Watch tick** and by marking watched,
  and by nothing else. The **Sheet resume point** writes a position and leaves
  it `null`. A series has none of its own; its episodes do.
- **`ContinueCard` is one `<button>`**, on the stated ground that it holds
  nothing else interactive. `PosterCard`, which holds the heart, is a `div`
  with a button role.
- **Two loads.** The **By genre** bodies load through `useRowsLoad`, the
  **All** bodies through `useBrowseLoad`; both answer a `retry` that reads
  again behind the **Skeleton latch**.
- **The Snackbar stack** has one timing rule: a notice with an action stays
  until it is pressed or dismissed, any other goes after 5 seconds. Log 18 Q24
  refused a `duration`. A caller may take its own notice off with
  `dismiss(id)`.

Where the handoff and the code differ:

| The handoff says                                | The code holds                                                                       |
| ----------------------------------------------- | ------------------------------------------------------------------------------------ |
| `POST` and `DELETE`, `204`, `409`               | **Single-signal writes**: `POST { value }`, the echo, `400` and `404`                |
| one card per part-watched episode               | one per series                                                                       |
| the snackbar goes after 7s                      | an **Actionable snackbar** persists; no per-notice duration                          |
| focus goes to _Done_ when the row is empty      | the row, _Done_ with it, isn't drawn when empty                                      |
| _Taken out of Continue_                         | **Take out** already deletes a missing title from the library (log 66)               |
| the page owns the edit state (or `ContinueRow`) | pages are composition only                                                           |
| `src/server/`                                   | `server/src/library/`                                                                |
| an inline ✕ svg                                 | every drawn svg is an Icon atom; `CloseIcon` is inventoried in the spec, never built |

## Problem

1. A title leaves the row only by being finished. The workaround, ticking
   watched and unticking, destroys the **Resume position** and, for a show,
   every episode's watched state.
2. Translate the handoff's edit mode 1:1 without a second wire convention, a
   second snackbar rule or a second meaning for "take out", and settle its 13
   open questions.

## Questions and Answers

### The rule

1. **Stamp, or clear the position?** (handoff Q1) ✅ **A stamp**,
   `continue_removed_at`. The Resume position, the episode positions and the
   watched states stay, and the title's page still says _Resume_. ❌ Clearing
   the position: that is the workaround, and it makes the hint _Your progress
   is kept_ false.

2. **When does it come back?** (Q2) ✅ **When Last watched at is later than the
   stamp.** Nothing clears the stamp on a watch; the comparison does the work,
   so the hot resume write stays the two-column write it is. Opening the
   player and leaving within the **Tick threshold** writes nothing, so it
   brings nothing back. ❌ Clearing it in every watch writer: four statements
   to keep in step. ❌ Never by itself: a family watching a film again expects
   it in the row.

3. **And a title with no Last watched at?** (Q8) ✅ **It stays out** until its
   first Watch tick. In SQL `NULL > stamp` is not true, so the one comparison
   covers the Sheet resume point.

4. **What does a series card remove?** (Q3) ✅ **The whole series**: the stamp
   is on `series`. The row draws one card per series, so stamping the episode
   would put the show's next part-watched episode in its place. ❌ The
   episode.

5. **When does a series come back?** ✅ **When any of its episodes has a Last
   watched at later than the stamp**, whichever episode was played. The card is
   then its earliest part-watched episode, log 22's rule untouched. Marking an
   episode watched on the Season page writes that stamp too, so it also brings
   back a show with another episode part-watched: finishing is watching, the
   glossary's own rule. ❌ A second notion of "watched by playing only".

6. **Is a removed title still In-progress?** (Q12) ✅ **Yes, everywhere but the
   row.** The **Poster card**'s progress track, the detail page, the **Next
   episode**, _Unwatched first_ and the sheet's Status read as before. So the
   clause belongs to the row, not to `IN_PROGRESS`.

7. **The Library sheet?** (Q9) ✅ **Not in it.** The **Sheet columns** stay 22.
   A Factory reset, or an Export imported elsewhere, gives a removed title back
   as In progress, in the row; one more press removes it. Importing into a
   library that holds the title changes nothing. ❌ A 23rd column for a passing
   mood.

8. **A place that lists what was removed?** (Q7) ✅ **No.** The title is in the
   library with its progress drawn, and playing it brings it back.

9. **The other shelves?** (Q11) ✅ **No.** The heart already empties the
   **Favorites row**, and a **Genre row** is the title's genres.

### Names

10. **What is it called?** (Q10) ✅ **Remove**, the button's word, and one word
    all the way down: the state is **Removed from Continue**, the column
    `continue_removed_at`, the mutators `setContinueRemoved` and
    `setSeriesContinueRemoved`, the route `/continue-removed`. The mode is
    **Continue edit**. ❌ _Taken out_: **Take out** deletes from the library.
    ❌ _Hidden_: a second word for what the button calls Remove. ❌
    _Dismissed_: a **Problem** and a snackbar are.

### The wire

11. **Which route?** ✅ `POST /api/movies/:id/continue-removed` and
    `POST /api/series/:id/continue-removed`, body `{ value: boolean }`, echo
    `{ value }`: `true` stamps now, `false` clears, which is Undo. Not a
    boolean is a `400`, an unknown id a `404`, a movie's id under `/series`
    among them. ❌ The handoff's pair: every one-field write here is a
    Single-signal write, and `postValue` holds that contract.

12. **A `409` for a title that isn't In-progress?** ✅ **No.** The stamp is
    inert then, and the next Watch tick outdates it.

13. **Does the payload say it?** ✅ **No.** No screen draws the state, so
    `Movie`, `Series` and the payloads are unchanged.

14. **Where do the mutators live?** ✅ In `library/watch/` and
    `library/series/watch/`, which already own what drives the row. They write
    one column: not **Last watched at**, not `updated_at`. In
    `createSqliteStorage` they are **not** wrapped in `onTitle`: that wrapper
    has the **Library sheet** rewritten, and the sheet doesn't hold this.

15. **The query flag?** ✅ `MovieQuery.inProgressOnly` becomes
    **`continueOnly`**: In-progress and not removed. The Home's Continue
    section is its only shipping caller, so keeping both would leave one dead.
    The row refills to 15 because the clause runs before the `LIMIT`.

### The row

16. **The entry?** (Q4) ✅ **The pill beside the heading**, as drawn. ❌ A hover
    ✕: invisible until found, and one slip from the card's own press.

17. **Who owns edit mode?** ✅ **`ContinueRow`**, one boolean. Each tab and
    each **Row view** has its own body, so changing either, or leaving Browse,
    unmounts the row and ends the mode with no reset to write. The row stays
    mounted while it draws nothing, so Undo on the last card brings it back
    still in edit mode, as the prototype does. ❌ `LibraryPage`: composition
    only.

18. **Does it stay on after a removal?** (Q5) ✅ **Yes**, until _Done_. No
    Escape: none is drawn.

19. **A search or filter?** (Q13) ✅ **It narrows the row as today**, and the
    mode stays on while the row's body is drawn.

20. **Where does the pill sit?** ✅ `RowSection` gains **`beside`**, a slot
    right after the heading, 12px (`space.s3`) away and centred on it. The
    existing `action` is right-aligned on the baseline and stays the Genre
    row's. A row with nothing beside its heading keeps its markup and pixels.

21. **`RowEditButton`?** ✅ **A new molecule**, `src/components/RowEditButton/`,
    to the prototype's numbers: 36px, `min-width` 92px, 14px/600, _Edit_ with
    `PencilIcon` 16 on a hairline, _Done_ alone on `accent` in `#1a1109`. The
    transition and ring are `controlStates`, press `scale(.96)`. `Button`'s
    smallest is 40px on the small radius, so no face of it fits.
    `aria-pressed` with a name that says what a press does, as `CircleToggle`
    does.

22. **The hint?** ✅ _Remove titles from this row. Your progress is kept._,
    `role="status"`, 14px `textDim`, after the pill in edit mode only, drawn by
    `ContinueRow`.

### The card

23. **A button inside a button?** ✅ **`ContinueCard`'s root becomes
    `PosterCard`'s**: a `div` with the button role, a tab stop, the title as its
    name and the activation keys. In edit mode it drops all four and Remove is
    the only control. ❌ Swapping `<button>` for `<div>` on the press: React
    would remount the tile and every poster in the row could blink. ❌ Leaving
    the nested button: invalid markup.

24. **The key handling, now in two cards?** ✅ **One helper**,
    `src/utils/openOnKey/`: Enter and Space open and don't scroll. `PosterCard`
    moves to it.

25. **The Remove button?** ✅ **`styled(IconButton)`** at 40px in the play
    badge's place, as the heart is: `rgba(18, 14, 10, .72)`, the hairline, the
    blur; hover `danger` fill and ring with `#1a1109` ink, and `transform:
none`, since the prototype draws no growth. The primitive's press is already
    `scale(.94)` in 60ms and its ring the 3px one. The glyph is **`CloseIcon`**
    at 18, new, stroke 2.4. ❌ The `RemoveButton` atom: a 32px faint ✕ for a
    form row.

26. **The rest of the card while editing?** ✅ **Inert, as drawn**: no pointer,
    no lift, default cursor; title, Resume label and track unchanged.

27. **The names?** ✅ `aria-label` _Remove “Comet Season” from Continue
    Watching_, `title` _Remove from Continue Watching_. An Episode continue
    card's carries its own title, _Harbor & Vine · S02E04_, in the button and
    the snackbar alike: the words on the card that was pressed.

### A press

28. **What happens, in order?** ✅ **An Optimistic save with a reload after
    it.** The card leaves at once; the route answers; the snackbar rises and
    the body reads again behind the Skeleton latch, which brings in the 16th. A
    refused save puts the card back in its place and raises nothing, as a
    refused heart does. ❌ The snackbar before the answer: it could offer to
    undo what never happened.

29. **Three quick presses?** ✅ **The hook keeps the ids removed in this
    sitting and filters every answer by them**, so a reload that read before
    the second save landed can't flash its card back.

30. **Who owns that?** ✅ **`useContinueRemoval`**, at `features/library/`'s
    shared rung beside `useOptimisticSave`, used by all four bodies. It takes
    the cards, the save, the reload and how a card's id becomes a title's id
    (an episode's to its series', read off the held payload). ❌ Growing
    `useRowsLoad`: only half the bodies load through it. ❌ A series id on
    `ContinueCardMovie`: the card has no use for it.

31. **Undo?** (Q6) ✅ **Saves `false`, then reads again**, so the server puts
    the title back by its Last watched at and not at the front. No confirm
    dialog: nothing is lost.

32. **7 seconds, against the persist rule?** ✅ **The hook takes its own notice
    off after 7s with `dismiss(id)`.** The queue keeps its one rule and gains
    no knob; retracting a notice is what `dismiss` is for. ❌ `duration` on the
    notice: log 18 Q24 refused it. ❌ Letting it persist: three removals would
    leave three cards over the posters until pressed.

33. **One snackbar per removal, or one that counts?** (Q6) ✅ **One each**, as
    drawn. A stack is never coalesced, and each Undo is its own title's.

34. **And on leaving?** ✅ **Leaving the body takes its notices with it**: the
    other tab, the other Row view, another screen. Its Undo reloads the body it
    came from; with that gone, a press would change the library and leave a row
    on screen that doesn't show it. It also keeps the card off the player. This
    departs from the prototype on purpose: there the
    snackbar outlives the screen for what is left of its 7s. ❌ An app-wide
    "Continue changed" signal, for a few seconds of one notice.

35. **Focus?** ✅ **The next card's Remove, or the previous one's when the last
    card went.** `CardCarousel` owns it, since it holds the cards: it remembers
    the pressed index and focuses the Remove now there. After a mouse press no
    ring shows. When the row empties there is nothing in it to focus, _Done_
    included; the snackbar, a `status`, says what happened.

### Proof and documents

36. **What proves it?** ✅
    - `db.continueRemoved.test.ts`: migration 19, existing rows `NULL`.
    - `watch.test.ts` and `series/watch/watch.test.ts`: the stamp, its clear,
      Last watched at and `updated_at` untouched.
    - `home.test.ts`, `movieGrid.test.ts`, `series/browse/browse.test.ts` and
      `seriesRows.test.ts`: out when stamped, back after a tick, out with a
      `null` Last watched at, the 16th refilling, a show back by any episode,
      still In-progress.
    - `routes.continueRemoved.test.ts`: both routes, `400`, `404`, the echo.
    - `RowEditButton`, `ContinueCard`, `RowSection`, `CardCarousel` (focus),
      `ContinueRow`, `openOnKey`, `CloseIcon` and `PencilIcon` suites.
    - `useContinueRemoval.test.tsx`: the order of Q28, a refusal, two at once,
      Undo, 7s, unmount. One case per body that it is wired.
    - `e2e/specs/continueEdit.spec.ts`: three films _In progress_ by their
      sheet; Edit, remove two, Undo one, _Done_; play the other from its page
      past a Watch tick, and it is back at the front of the row.

37. **Which documents change?** ✅ This log, the handoff's note, the
    checklist's step 69 entry and the glossary now. Phase 1: the prototype
    files and `COMPONENT-SPEC.md` (§3a's two icons, `RowEditButton`,
    `ContinueCard`, `CardCarousel`, the Library page). The README names no
    control of the row, so it is untouched. Ticked ✅ only after the refactor.

## Design

### Prototype amendments (phase 1)

Carried into `docs/handoff/`: `mol.RowEditButton` (new), `mol.ContinueCard`,
`feat.CardCarousel`, `page.LibraryPage`, `prim.Icon` and `FamilyFlix`. Two
changes on the way: the router hides a removed show by its series, not by the
episode (Q4), and leaving a tab or Browse dismisses the removal snackbars
(Q34). The unused `check` path in `prim.Icon` is not carried.

### Server

```sql
-- migration 19
ALTER TABLE movies ADD COLUMN continue_removed_at TEXT;
ALTER TABLE series ADD COLUMN continue_removed_at TEXT;

-- library/browse, `continueOnly`: IN_PROGRESS and
(m.continue_removed_at IS NULL OR m.last_watched_at > m.continue_removed_at)

-- library/series/browse, continueEpisodesSql
(s.continue_removed_at IS NULL OR s.continue_removed_at <
  (SELECT MAX(w.last_watched_at) FROM episodes w WHERE w.series_id = s.id))
```

Both stamps are `toISOString()`, which compares as text.

```ts
// library/watch
setContinueRemoved(id: string, removed: boolean): void;
// library/series/watch: answers whether the library holds the series
setSeriesContinueRemoved(seriesId: string, removed: boolean): boolean;
```

| Route                                                 | Body                 | Answers                       |
| ----------------------------------------------------- | -------------------- | ----------------------------- |
| `POST /api/movies/:id/continue-removed` new           | `{ value: boolean }` | `{ value }`, `400` or a `404` |
| `POST /api/series/:id/continue-removed` new           | `{ value: boolean }` | `{ value }`, `400` or a `404` |
| `GET /api/home`, `/movies`, `/series`, `/series/rows` | as today             | as today, minus removed cards |

### Frontend types

```ts
// components/RowEditButton
export interface RowEditButtonProps {
  editing: boolean;
  /** The row's name, for the accessible name: "Continue Watching". */
  rowName: string;
  onClick: () => void;
}

// components/ContinueCard gains
editing?: boolean; // default false
onRemove?: () => void;
removeRef?: Ref<HTMLButtonElement>;

// features/library/CardCarousel: the `continue` arm gains `editing?: boolean`
export interface ContinueCarouselItem {
  movie: ContinueCardMovie;
  onOpen: () => void;
  onRemove: () => void;
}

// features/library/home/ContinueRow gains
onRemove: (cardId: string) => void;

// features/library/home/RowSection gains
beside?: ReactNode;

// features/library/useContinueRemoval
export interface ContinueRemovalOptions {
  /** The row's cards as the held payload draws them. */
  cards: ContinueCardMovie[];
  /** A card's title: itself for a film, its series for an episode. */
  titleIdOf: (cardId: string) => string;
  save: (titleId: string, removed: boolean) => Promise<boolean>;
  /** Read the body again, behind the Skeleton latch. */
  reload: () => void;
}

export interface ContinueRemoval {
  /** The cards still in the row. */
  cards: ContinueCardMovie[];
  remove: (cardId: string) => void;
}
```

### The units

| Unit                                                   | Where                                 | Change                                                      |
| ------------------------------------------------------ | ------------------------------------- | ----------------------------------------------------------- |
| migration 19                                           | `server/src/db/migrations.ts`         | the two columns                                             |
| `createWatch`, `createSeriesWatch`                     | `server/src/library/`                 | the two mutators                                            |
| `createBrowse`, `createHome`, `createSeriesBrowse`     | `server/src/library/`                 | `continueOnly`; the series clause                           |
| `createApiRouter`                                      | `server/src/routes/`                  | the two routes                                              |
| `PencilIcon`, `CloseIcon` (new)                        | `src/primitives/Icon/`                | the prototype's paths                                       |
| `openOnKey` (new)                                      | `src/utils/openOnKey/`                | shared by the two cards                                     |
| `RowEditButton` (new)                                  | `src/components/RowEditButton/`       | the pill                                                    |
| `ContinueCard`                                         | `src/components/ContinueCard/`        | the root, edit mode, Remove                                 |
| `RowSection`, `ContinueRow`                            | `src/features/library/home/`          | `beside`; the mode, the pill, the hint                      |
| `CardCarousel`                                         | `src/features/library/CardCarousel/`  | `editing`, focus after a removal                            |
| `saveContinueRemoved`, `saveSeriesContinueRemoved` new | `src/features/library/api/api.ts`     | over `postValue`; one feature calls them, so not `src/api/` |
| `useContinueRemoval` (new)                             | `src/features/library/`               | the removal, its notice, Undo                               |
| the four bodies                                        | `src/features/library/{home,series}/` | the By genre pair in `useMovieRows` and `useSeriesRows`     |

```mermaid
sequenceDiagram
  participant C as ContinueCard
  participant H as useContinueRemoval
  participant S as server
  participant N as Snackbar stack
  C->>H: remove(cardId): the card leaves, focus moves on
  H->>S: POST continue-removed { value: true }
  alt refused
    H-->>C: the card is back
  else stored
    H->>N: Removed “…” from Continue Watching. Undo (7s)
    H->>S: read the body again: the 16th comes in
    N->>H: Undo
    H->>S: POST { value: false }, then read again
  end
```

### Chosen and rejected

- ✅ A stamp outdated by watching; ❌ clearing the position.
- ✅ The series; ❌ the episode.
- ✅ Single-signal writes; ❌ `POST` / `DELETE` with a `409`.
- ✅ The caller retracts its notice; ❌ a `duration` on the queue.
- ✅ `ContinueRow` owns the mode; ❌ the page.
- ✅ **Removed from Continue**; ❌ taken out, ❌ hidden.

## Implementation Plan

1. **Prototype.** The files as amended above; `COMPONENT-SPEC.md`.
2. **Remove a film, By genre.** Migration, movie mutator, `continueOnly`, the
   route; the icons, `RowEditButton`, `openOnKey`, `ContinueCard`, `RowSection`,
   `CardCarousel`, `ContinueRow`; `useContinueRemoval` with the refusal and the
   reload, in `useMovieRows`. `ContinueRow`'s `onRemove` is optional until
   phase 4, and a row without it draws no pill.
3. **Undo and focus.** The snackbar, 7s, leaving, the next card's Remove.
4. **Everywhere.** `MovieGrid`; the series mutator, clause and route;
   `SeriesRows` and `SeriesGrid`. `onRemove` becomes required.
5. **The walk.** `continueEdit.spec.ts`, and the docs per Q37.

## Trade-offs

- **Easier:** a title leaves the row in two presses and loses nothing; it
  returns by the one thing that means "we're watching this again".
- **Harder:** the row is no longer simply "what is In-progress", so a title
  whose poster shows a track can be missing from it, and only this rule
  explains why.
- **Accepted:** a removal is forgotten by a Factory reset or a new library; the
  Undo ends when the family leaves the body, before its 7s; a failed reload
  shows the body's retry face, as a heart's does today; marking another episode
  watched by hand can bring a show back.
- **Out of scope:** a list of removed titles, a sheet column, editing the other
  shelves, removing from the title's own page.
