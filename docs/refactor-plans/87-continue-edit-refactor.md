# Refactor plan: Continue edit, one wiring per kind of title, the focus after a removal its own unit, one rule for a control inside a card, one wind-back for the migration suites, and the docs that close step 69

> Source initiative: `continue-edit`, issue 813 (step 69).
> Shipped by issues 814 (the prototype amended), 815 (one key helper), 816
> (remove a film, By genre), 817 (Undo and focus), 818 (everywhere) and 819
> (the walk), `db0b1f5d` to `614c7bb6`.
> Design log: `docs/design-logs/87-continue-edit.md`.
> PRD: `docs/PRDs/87-continue-edit.md` (813). Plan:
> `docs/PRDs/87-continue-edit-plan.md`.
> This is the initiative's closing round. It ticks **Continue edit** and
> closes 813. Filed as issue 820.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`continue-edit` shipped every phase of its plan. _Edit_ beside the **Continue
Watching row**'s heading turns each card's play badge into _Remove_; a title
**Removed from Continue** keeps its progress, can be undone for 7 seconds, and
comes back when it is next watched. At `614c7bb6` the suite is 14489 tests
across 1066 files, with one more skipped, and `tsc -b --force` is clean. One
test failed in the full run and passes alone (_Further Notes_).

Read against log 87, its siblings and the house's rules, the behaviour is what
was decided. No defect was found. The build left six things a later session
would trip over.

### 1. A removal is wired four times, for two kinds of title

The four library bodies each hand `useContinueRemoval` the same four things:
the cards, how a card's id becomes its title's, the save and the reload. There
are only two answers, one for films and one for series, and each is written
twice:

- `ownId` and its comment stand in both `MovieGrid` and `useMovieRows`.
- `seriesIdOf`, its comment and its lookup stand in both `SeriesGrid` and
  `useSeriesRows`.

That an **Episode continue card** is removed under its series' id is the rule
of log 87 Q4, and it is stated in two units that could come to disagree.

### 2. The row's leftovers from phase 2

- `ContinueCarouselItem`'s `onRemove` is still optional. Log 87 drew it
  required, and phase 4 made only `ContinueRow`'s so. An item without one
  draws a _Remove_ that does nothing when pressed.
- `ContinueRow`'s `onRemove` calls its argument `id`, where the hook and
  `useSeriesRows` say `cardId`. On the Series tab the two are not the same id,
  and the name is all that says so.

### 3. `CardCarousel` holds a second job

The focus after a removal is two refs, a layout effect, a press handler and a
ref callback, all inside the scroller, which runs them for poster rows too.
The ref callback is a new function on every render, so React lets go of every
_Remove_ and takes it again each time. The 85 refactor corrected exactly that
in `useTreeFocus`, whose `register` keeps one callback per key.

### 4. The key handling is shared by two cards of three

Log 87 Q24 made `openOnKey` for the **Poster card** and the **Continue
card**. `EpisodeRow` is the third card of that shape and was not seen: it
keeps its own `ACTIVATION_KEYS` and its own copy of the handler.

The other half was left in every card. A control inside a card must stop
Enter and Space from bubbling, or the card opens as well. The heart,
`EpisodeRow`'s watched box and _Remove_ each write that out, which is the only
reason `ACTIVATION_KEYS` is exported.

### 5. The suites

- **Two of log 87 Q36's suites were never written.** Nothing proves that a
  removed film leaves the **All** body's payload: `movieGrid.test.ts` was not
  touched, and `getMovieGrid` builds its Continue section by a call of its
  own. `CloseIcon` and `PencilIcon` have no suite.
- **Migration 19's undoing is written in five suites.** Each one that winds a
  library back drops the later migrations' columns itself, so 816 pasted one
  block into three older suites, and added it to `db.test.ts` and to its own.
  Migration 20 would do it again. Two suites also pin the latest version as a
  number in their titles, so each new migration rewrites a suite about an old
  one. `db.leftOutVideos` already says _at version 15 or later_.
- **An `EpisodeContinueEntry` is spelled out in three suites**, all three the
  same specimen. The house's rule is `makeMovie`'s: _the shape lives here, the
  specimen at the call_.
- **The bodies' removal blocks share their helpers by copy.** Three hold the
  same server that remembers a stamp; four hold the same way into the row and
  onto _Remove_.

### 6. The prose and the documents

- Lines the build edited run past 80 columns in the docblocks of
  `ContinueCard`, `MovieGrid`, both `watch/` slices, `db.test.ts` and the
  route suite, and five lines it wrote or rewrote carry an em dash.
- `RowSection`'s docblock lists its slots without **`beside`**. `openOnKey`'s
  suite header has no phase. `postValue`'s docblock counts _four saves across
  three features_, which has long been wrong and is now two further off.
- The glossary's _Marking Watched destroys the Resume position_ still names
  `inProgressOnly`, which no longer exists. **Removed from Continue** says
  only a **Watch tick** brings a title back, but marking an episode watched
  brings back its show too (log 87 Q5).
- The release checklist has no _Continue edit_ step, the build has **no
  journal entry**, and the feature checklist's row and step 69 read 🚧.

The README and CLAUDE.md do not change. The prototype and `COMPONENT-SPEC.md`
agree with what shipped.

### Considered and kept

- **`useContinueRemoval` as it is**, `titleIdOf` included. It is one
  removal's whole life, and its suite covers it from outside. Pairing each
  card with its title's id would save one function and rewrite that suite.
- **`useContinueRemoval` beside `useOptimisticSave`, not over it.** One edits
  a flag a payload carries; the other hides a card, raises a notice and reads
  again.
- **The 7 seconds in the hook, not on the notice** (log 87 Q32).
- **The movie's and the series' SQL clauses written apart.** One compares two
  columns of a row, the other asks its episodes.
- **`now()` in both `watch/` slices.** One line each; sharing it would tie
  two slices together for a `Date`.
- **The two stylings of a 40px disc in `ContinueCard`.** The play badge and
  _Remove_ share four numbers and differ in ink, ring and states.
- **The repeat guard in `ContinueCard` alone.** Only _Remove_ hands its focus
  to another button of its kind under a held key.
- **`Toggle`'s own key handling.** It is a real button with a disabled state,
  not a card.

## Solution

One round in six groups, each leaving the suite green and the typecheck
clean:

1. **One wiring per kind of title**: a hook for films and a hook for series,
   each used by its two bodies.
2. **The row says what it needs**: `onRemove` required, `cardId` by its name,
   and the focus after a removal its own unit.
3. **One rule for a control inside a card**, and `EpisodeRow` on both helpers.
4. **Comments that agree with the code.**
5. **The suites**: the missing two, one wind-back, one builder, one set of
   removal helpers.
6. **The documents** that close step 69.

Nothing a household sees changes.

## Commits

Every commit is titled `<type>: [continue-edit] issue #820
<description>`. Each runs the suites of the units it touches; each group ends
on the full suite and `tsc -b --force`.

### Group 1: one wiring per kind of title

1. **`test:` RED, the films' Continue row.** A suite for
   `useMovieContinueRow` in the library feature's `home/`: given the films a
   body last read and its reload, it answers their cards in order; removing
   one posts `true` to that film's own route and then reloads; _Undo_ posts
   `false` to the same route.
2. **`refactor:` GREEN, both movie bodies use it.** The hook maps the films
   through `continueView` and hands `useContinueRemoval` the film's own id and
   `saveContinueRemoved`. `MovieGrid` and `useMovieRows` call it and lose
   their `ownId`; `useMovieRows`' `toSections` no longer builds the continue
   cards. Both bodies' suites pass unchanged.
3. **`test:` RED, the series' Continue row.** The same suite for
   `useSeriesContinueRow` in `series/`: a removal goes out under the series'
   id and not the episode's, and the notice carries the card's own title.
4. **`refactor:` GREEN, both series bodies use it.** The hook maps the entries
   through `episodeContinueView` and holds the one `seriesIdOf`. `SeriesGrid`
   and `useSeriesRows` call it. Their suites pass unchanged.

### Group 2: the row says what it needs

5. **`refactor:` a Continue item always has its Remove.**
   `ContinueCarouselItem`'s `onRemove` becomes required and `CardCarousel`
   calls it plainly. `ContinueRow`'s prop and `useMovieRows`'
   `removeFromContinue` name their argument `cardId`. The carousel suite's
   item builder gains the handler, and so does its heart guard, whose
   `@ts-expect-error` must go on naming the heart alone. `ContinueCard`'s own
   `onRemove` stays optional, as its `editing` is.
6. **`test:` RED, the focus after a removal.** A suite for `useRemoveFocus`
   in the library feature: after a press, once the pressed card is gone, the
   focus goes to the _Remove_ in its place, or to the new last one; a row that
   redraws with the pressed card still in it moves nothing, then or later; an
   emptied row moves nothing; a card that comes back takes nothing; the
   callback for a card is the same one on every render.
7. **`refactor:` GREEN, `CardCarousel` hands its focus over.** The hook takes
   the drawn cards' ids and answers `register(cardId)` and
   `onPress(cardId)`. The refs, the effect and the docblock's paragraph on
   them leave `CardCarousel`. Its focus suite passes unchanged.

### Group 3: one rule for a control inside a card

8. **`test:` RED, the other half of the key handling.** A suite for
   `stopActivationKey` in `src/utils/`: Enter and Space on a control inside a
   card do not reach the card, and the control's own default is left alone;
   any other key passes through.
9. **`refactor:` GREEN, three cards and two helpers.** The heart, _Remove_ and
   the watched box call it; _Remove_ keeps its repeat guard after it.
   `EpisodeRow` opens through `openOnKey` and loses its own key list.
   `ACTIVATION_KEYS` leaves the `utils/` barrel, and only the two helpers read
   it. `openOnKey`'s docblock says a card's own controls use the other. The
   three cards' suites pass unchanged.

### Group 4: comments that agree with the code

10. **`refactor:` comments say what the code does.** The docblocks of item 6's
    first bullet are rewrapped at 80 columns, and the lines the build wrote or
    rewrote lose their em dash. `RowSection` names its `beside` slot.
    `postValue` says what its callers share and stops counting them. No code
    moves.

### Group 5: the suites

11. **`test:` the suites log 87 promised.** `movieGrid.test.ts`: a film
    **Removed from Continue** is out of the grid's Continue section, still
    among its movies, and back after a Watch tick. `CloseIcon` and
    `PencilIcon`: the prototype's paths and strokes, the size given,
    decorative unless titled, as `PlusIcon`'s suite has it. All land green.
12. **`test:` one wind-back for the migrations.** The server's `test-support/`
    gains `undoMigrationsFrom(db, version)`, with its own test: it drops what
    migrations 19 down to `version` added, each only where it is there, and
    refuses a version it doesn't know. It holds migrations 15 to 19, whose
    undoing is shared today. `db.leftOutVideos`, `db.scannedAt`,
    `db.videoQuality` and `db.continueRemoved` use it and keep setting their
    own version; `db.test.ts` calls it where its chain reached 15 or 17, and
    keeps the older steps only it needs. The two pinned titles and their
    assertions read _at version 16 or later_ and _17 or later_;
    `db.test.ts`'s `LATEST_VERSION` stays the one pin on the latest.
13. **`test:` one builder for an Episode continue card's entry.**
    `makeEpisodeContinueEntry` in `src/test-support/`, with its own test: the
    three suites' shared specimen, an episode's and a series' overrides. The
    entry's `seriesId` follows its series. The suites of
    `episodeContinueView`, `SeriesGrid` and `SeriesRows` use it, and so does
    commit 3's.
14. **`test:` one set of helpers for a removal.** `src/test-support/` gains
    `continueRemoval`, with its own test: the row by its region, entering the
    **Continue edit** and pressing one card's _Remove_, and a server that
    remembers one title's stamp and answers what was written to it. The four
    bodies' removal blocks use what they share. No claim changes.
    `openOnKey`'s header reads `87, Continue edit, Phase 2 (issue #815): …`.

### Group 6: the documents

15. **`docs:` the glossary, the release checklist and the build's journal
    entry.**
    - The glossary: the _Marking Watched_ ambiguity says `continueOnly`, and
      that it also leaves out a title **Removed from Continue**. That term's
      row says watching it again brings it back, a **Watch tick** or, for a
      **Series**, an **Episode** marked watched as well.
    - The release checklist's _Play_ section gains a _Continue edit_ step, on
      the installed app with films and a show part-watched: _Edit_, then
      _Remove_ on two films: each leaves at once and the next in the queue
      comes in; _Undo_ on one within 7 seconds puts it back in its place; the
      notices go by themselves, and at once on changing tab; _Remove_ on an
      episode's card takes out the whole show; _Done_, and the cards open
      again; a removed film's page still says _Resume_, and after a minute's
      play it leads the row; holding Enter on _Remove_ removes one title.
    - The journal gains _Continue edit, the build (issues 814 to 819)_: what
      each slice shipped, and what a later session needs: nothing clears the
      stamp on a watch, the row's clause outdates it; the clause is the row's
      and not **In-progress**'s; the **Library sheet** doesn't hold it, so a
      **Factory reset** forgets it; the notices leave with the body, unlike
      the prototype's; marking an episode watched by hand can bring a show
      back.
16. **`docs:` step 69 is done.** The feature checklist's row and step 69 read
    ✅, the step's words kept. The journal gains this round's entry: counts
    before and after, what each commit changed, what was kept, and the flake
    under _Further Notes_. `npm run e2e` green. The commit's body closes 813
    and this plan's issue.

## Decision Document

- **One hook per kind of title owns the wiring of its Continue row**:
  `useMovieContinueRow` and `useSeriesContinueRow`, each taking what the body
  read and its reload, and answering `useContinueRemoval`'s own result, cards
  and `remove`. The view, the id rule and the save of a kind are named in one
  place.
- **They live with their kind**, in the feature's `home/` and `series/`;
  `useContinueRemoval` stays on the shared rung and knows neither.
- **A card's id is `cardId` wherever it may not be its title's.**
- **The focus after a removal is `useRemoveFocus`'s**, on the feature's shared
  rung beside `CardCarousel`, with `useTreeFocus`'s `register` shape.
  `CardCarousel` still decides which card's _Remove_ is registered.
- **Two helpers cover a card that holds a control**: `openOnKey` on the card,
  `stopActivationKey` on the control. The list of keys is theirs alone. This
  extends log 87 Q24 from two cards to the three that have the shape.
- **A new migration teaches one test unit how to undo it.** A suite about
  migration N asserts _N or later_; one suite pins the latest.
- **No behaviour, route, wire shape, schema, setting, dependency or prototype
  changes.**

## Testing Decisions

- A good test checks behaviour seen from outside: which route a removal is
  written to, which cards are drawn, where the focus is, what a key opens. It
  does not check which hook did it.
- Commits 1, 3, 6 and 8 are the REDs; each next commit turns its own green
  with every existing suite unchanged.
- The round's safety net exists already: `useContinueRemoval.test.tsx`; the
  four bodies' removal blocks; `CardCarousel`'s focus block; `ContinueRow`;
  the three cards' key and press cases; `home`, `browse`, both `watch` suites
  and `routes.continueRemoved`; the `continueEdit` end-to-end spec.
- **No claim is removed.** Two are restated: the pinned version titles of
  commit 12, whose exact number `db.test.ts` keeps. The count rises by the new
  suites and commit 11's cases, measured against 14489.
- Prior art: `useTreeFocus` for the focus hook's suite; `openOnKey.test.tsx`
  for its twin; `PlusIcon.test.tsx` for the icons; `makeEpisodeRead.test.ts`
  and `freshStorage.test.ts` for the test-support units.
- Each group ends on the full suite and `tsc -b --force`. A lone failure under
  load in a suite the journal names is rerun alone before it is believed.
  `npm run e2e` runs at commit 16.

## Out of Scope

- **The `{ value: boolean }` check, written out in 12 routes**, and the
  boolean echo guard written beside each save. Both are the house's form today
  and older than this initiative; changing them is a round of its own.
- **`#1a1109`**, the ink on `accent`, a literal in ten files: a token is the
  design system's to add.
- **The other em dashes and long lines** in the touched files.
- **The migration suites' older steps**, 14 and below, which only
  `db.test.ts` undoes.
- **The four bodies' shared faces and counts**, older than this initiative.
- A list of removed titles, a sheet column, editing the other shelves,
  removing from a title's own page (log 87's _Out of scope_).

## Further Notes

- Commit 10 touches comments only; if it seems to need a code change, stop and
  report rather than widen it.
- **`Player.episodeSkip`'s _moves on n_ failed once** in the full run this
  plan was measured on, and passed five times out of five alone. It is not
  this initiative's: no player file changed. The journal gets it as a load
  flake; if it fails alone, it is a finding of its own.
- The release checklist's new step is the next release's to run.
- This plan files nothing else.
