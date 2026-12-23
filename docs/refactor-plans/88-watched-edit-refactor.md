# Refactor plan: Watched edit, one Watch state rule and one Next episode for both build targets, one owner for "only the latest mark can be undone", the marks body its own unit, and the docs that close step 70

> Source initiative: `watched-edit`, issue 821 (step 70).
> Shipped by issues 822 (the prototype amended), 823 (the **Watched button**),
> 824 (one owner for the 7 seconds), 825 (the **Episode menu**), 826 (Undo),
> 827 (**Up to here**), 828 (a season), 829 (a show), 830 (_Other seasons_),
> 831 (the film's Undo), 832 (the walk) and 833 (a press away only shuts a
> menu), `452baa04` to `1fa7277b`.
> Design log: `docs/design-logs/88-watched-edit.md`.
> PRD: `docs/PRDs/88-watched-edit.md` (821). Plan:
> `docs/PRDs/88-watched-edit-plan.md`.
> This is the initiative's closing round. It ticks **Watched edit** and
> closes 821. Filed as issue 834.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`watched-edit` shipped every phase of its plan, and one fix the walk asked
for. At `1fa7277b` the suite is 14752 passing tests across 1083 files, with
one more skipped and one that failed under load and passes alone (_Further
Notes_). `tsc -b --force` is clean.

Read against log 88, its siblings and the house's rules, the behaviour is what
was decided. No defect a household can reach was found. The build left seven
things a later session would trip over.

### 1. What a mark does is written four times

- **The watched rule** (watched forgets the **Resume position**, unwatched
  keeps it, the **Status** follows) is written once for an **Episode** and
  again, line for line, for a **Movie**. So is setting a **Watch state**
  exactly.
- **The Status derivation** has a named home on the server, `deriveStatus`,
  and is spelled out again inside both client copies.
- **Which episodes a Watch mark alters** is one table on the server and three
  separate filters in `useWatchedEdit`. If they came to disagree, the page
  would mark episodes the server leaves alone, and the notice's count would
  not match the screen.

### 2. The Next episode has three copies

`nextEpisodeOf` on the server, `nextOf` in the series feature, and a third in
the test builder `makeSeriesDetail`. Issue 829 existed in part because the
second had drifted from the first over Season 0; the third still has the old
rule. Meanwhile the server's suite and the series route's comment both say the
screen has no copy.

### 3. "Only the latest mark can be undone" is kept by hand, twice

`useWatchedEdit` and `useMovieDetail` each hold a press counter, take the
standing notice off, bump the counter, and compare it again when the save
answers. The two already differ: the film's also silences a mark when the page
moves on to another film, the series' does not. No link reaches that case
today, but the rule of log 88 Q11 is only in one of them.

### 4. `useWatchedEdit` says one thing three ways

_Up to here_, _Mark … as watched_ and _Reset …_ are the same steps: take a run
of episodes, keep those the mark would alter, say so if there are none, else
mark them. Each is written out in full, in a hook of 281 lines. Its count
words are its own too, where `spellCount` is the house's.

### 5. The wire

- **The marks route reads its own body.** Log 88 drew a `watchMarksBody` unit
  over `idListBody`; the route checks `as` inline instead, beside a sibling
  that goes through `watchStatesBody`.
- **The POST of a JSON body** is a private `postJson` in the series' `api` and
  the same lines inline in the film's.
- **The two Undo calls are named differently**: `saveWatchStates` for a
  series, `restoreWatchState` for a film. Every other write to the wire is a
  `save`.

### 6. The Watched menu's styles are pasted

The Season page and the Series page each define an identical
`WatchedMenu = styled(Menu)`, down to the 240px and the 6px. Log 88 Q31
refused one component for both, which still holds; it didn't ask for two
copies of the styling.

### 7. The suites, the prose and the documents

- `routes.watchMarks.test.ts`, promised by log 88 Q39, was never made: its
  cases sit in `routes.series.test.ts` and in `routes.test.ts`, which is over
  6800 lines.
- Two suites hold the same `fetch` that keeps each write open and answers them
  by number. `heldFetch` does this, but answers only the latest.
- Suite headers come in two forms, `88, Watched edit, Phase …` and
  `88 (Watched edit), Phase …`; the house's is the first. In the
  `SeasonEpisodes` suite, 833's block was put between the **Undo notice**
  header and its `describe`, so the header describes the wrong one and 833 has
  none.
- Suites and `saveEpisodeWatched` still speak of the _box_.
- Two docblocks the build edited run past 80 columns (`SeasonCard` and the
  types barrel), and lines it wrote or rewrote carry an em dash.
- The glossary's **Last watched at** says only `setResumePosition` and
  `markWatched` write it; an _Undo_ does too.
- The release checklist has no _Watched edit_ step, the build has **no journal
  entry**, and the feature checklist's row and step 70 read 🚧.

The README and CLAUDE.md do not change. The prototype and `COMPONENT-SPEC.md`
agree with what shipped, `shieldsPage` included.

### Considered and kept

- **Two menus, not one component** (log 88 Q31). Only the styling is shared.
- **`useUndoNotice` as it is.** `useContinueRemoval` keeps several notices up
  at once, so "one at a time" must not move into it.
- **`useOptimisticEdit` as it is**, though both Undos hand it a `capture` that
  answers nothing. It is every detail edit's bargain, not this step's.
- **The film's SQL and the episode's apart**, `now()` included, as the
  87 refactor kept them.
- **The episode's own route for a silent press** (log 88 Q19).
- **`swallowNextClick` in `utils/`** and `shieldsPage` opt-in: every other
  menu lets the press through on purpose.
- **`EpisodeMenu`'s own styling in `EpisodeRow`.** It is 300px, and a molecule
  can't import a feature's styles.

## Solution

One round in six groups, each leaving the suite green and the typecheck clean:

1. **One rule for a Watch state, one Next episode**, in `src/utils/`, read by
   the server and the client.
2. **One owner for the latest mark's Undo**, used by both pages.
3. **`useWatchedEdit` says it once.**
4. **The wire**: one body reader per route, one JSON POST, one verb.
5. **The styles, the suites and the prose.**
6. **The documents** that close step 70.

Nothing a household sees changes, but for one separator: a notice over a
thousand episodes or more reads _Marked 1,500 episodes watched._

## Commits

Every commit is titled `<type>: [watched-edit] issue #834 <description>`. Each
runs the suites of the units it touches; each group ends on the full suite and
`tsc -b --force`.

### Group 1: one rule for both build targets

1. **`test:` RED, the Watch state rules.** A suite for `watchState` in
   `src/utils/`, one module as `titlePick` is. `deriveStatus`: the three
   Statuses from the two stored facts. `altersWatchState`: for each **Watch
   mark**, which states it would change, a second viewing (Watched with a
   position) included. `withWatchMark`: watched forgets the position,
   unwatched keeps it, reset clears it, the Status follows, and **Last watched
   at** and every other field stay. `watchStateOf` and `withWatchState`: the
   three facts read off a record, and set exactly.
2. **`refactor:` GREEN, the module, and the server on it.** `deriveStatus`
   leaves the library's `read/`, its docblock's warning about the SQL twin
   with it, and its three readers import it from `utils/`. The series' `watch`
   slice reads `altersWatchState` in place of its table. The server suites
   pass unchanged; the comment in `browse/` names the new home.
3. **`refactor:` the film on the shared rule.** `useMovieDetail` loses
   `withWatched`, `watchStateOf` and `withWatchState`. Its suites pass
   unchanged.
4. **`refactor:` the episode on the shared rule.** `marked`, `markedAs` and
   `withWatchState` leave `markEpisodes/`; `useWatchedEdit` calls the shared
   ones. The `marked` cases leave its suite, since commit 1's hold them.
5. **`refactor:` one Next episode.** `nextEpisodeOf` and its suite move to
   `src/utils/`, imported by the server's series read. `nextOf` goes from
   `markEpisodes/` and from `makeSeriesDetail`. Any `nextOf` case the moved
   suite lacks goes over with it. The suite's header and the series route's
   comment stop saying there is no client copy: the rule is one, and a mark
   redraws with it.
6. **`refactor:` `markEpisodes/` is `patchEpisodes/`.** What is left there is
   `patchEpisodes` and `restoreEpisodes`, so the unit takes the first's name,
   and stops sharing one with the server's `markEpisodes` mutator.

### Group 2: one owner for the latest mark's Undo

7. **`test:` RED, one Undo at a time.** A suite for `useMarkUndo` in
   `src/hooks/`, on the real **Snackbar stack**. `startMark()` takes the
   standing notice off and answers that mark's own `offerUndo`, given the
   message and what _Undo_ does. An offer raises the notice; an offer from an older mark raises
   nothing; nor does one made after the title changed or the screen went; a
   change of title takes the standing notice off; the 7 seconds are
   `useUndoNotice`'s suite's.
8. **`refactor:` GREEN, the film uses it.** The hook takes the id of the title
   on screen and stands on `useUndoNotice`. `useMovieDetail` loses its
   counter, its comparison and its leaving effect.
9. **`refactor:` the series uses it.** `useWatchedEdit` passes the held
   series' id and loses its counter and `press`. A press with nothing to do
   starts a mark and offers nothing, so it still silences an older one. Both
   pages' suites pass unchanged.

### Group 3: `useWatchedEdit` says it once

10. **`refactor:` one mark over many.** A single inner function takes the
    episodes, the mark, the words for nothing to do and the words for what
    changed; it keeps those `altersWatchState` names. _Up to here_, `markAll`
    and `resetAll` become one call each. An empty run still does nothing at
    all. The counts read through `spellCount`. The hook's result and its suite
    don't change, but for one new case: a notice over 1,500 episodes has its
    separator.

### Group 4: the wire

11. **`test:` RED, the marks body.** A suite for `watchMarksBody`, beside
    `watchStatesBody`'s: a good body answers `{ ids, as }`; no list, an empty
    one, an id that isn't a string, no mark and an unknown mark are each
    refused in the one sentence.
12. **`refactor:` GREEN, the route reads through it.** The unit is built over
    `idListBody`; the route parses, calls and responds. The route's sentences
    and its suite are unchanged.
13. **`test:` RED, one JSON POST.** A suite for `postJson` in `src/api/`: it
    posts the body as JSON, answers the response on a 2xx, rejects anything
    else naming the endpoint and the status, and passes `keepalive` on.
14. **`refactor:` GREEN, three callers.** `postValue` stands on it and keeps
    its contract; the series' private copy and the film's inline one go. The
    film's call is renamed `saveWatchState`, the singular of the series'
    `saveWatchStates`. `postValue`'s and the film's `api` suites pass, the
    rename apart; the series' wire is covered by `useWatchedEdit`'s suite.

### Group 5: the styles, the suites and the prose

15. **`refactor:` one styling for the Watched menu.** The two identical blocks
    become one shared styles file at the top of the series feature,
    `titleDialog.styles`' precedent in `library-tree/`. Both pages' suites
    pass unchanged.
16. **`test:` the three routes in a suite of their own.**
    `routes.watchMarks.test.ts` takes the _watch-marks_, _watch-states_ and
    film's _watch-state_ blocks, and the two that prove the old routes are
    gone, with the harness each route suite carries. Cases are moved, not
    edited.
17. **`test:` one held `fetch`.** `heldFetch` gains answering a held request
    by its number, with its own case, and its default is unchanged.
    `useWatchedEdit`'s suite and `MovieDetail.undo` use it and lose their own.
18. **`test:` the suites' headers and words.** Every 88 header reads
    `88, Watched edit, Phase <n> (issue #<n>): …`. In the `SeasonEpisodes`
    suite the **Undo notice** header goes back over its own `describe`, and
    833's block gets one: `88, Watched edit (issue #833): …`, since it belongs
    to no phase. The `useSeasonEpisodes` and `EpisodeRow` suites say
    **Watched button**, not _box_. No claim changes.
19. **`refactor:` comments say what the code does.** `SeasonCard`'s docblock
    and the types barrel's are rewrapped at 80 columns. Lines the build wrote
    or rewrote lose their em dash. `saveEpisodeWatched` names the **Watched
    button**, in its suite too. No code moves.

### Group 6: the documents

20. **`docs:` the glossary, the release checklist and the build's journal
    entry.**
    - The glossary: **Last watched at** names the _Undo_ among its writers.
      **Watch state** and **Watch mark** name `watchState` in code, **Undo
      notice** names `useMarkUndo` for a mark. Any entry that still points at
      `markEpisodes/` or a server-only `nextEpisodeOf` is corrected.
    - The release checklist's _Play_ section gains a _Watched edit_ step, on
      the installed app with a show of three seasons and a film, each
      part-watched: the ring is filled as far as the episode was watched; a
      press on it offers _Undo_, which brings the place back; a press on an
      empty ring says nothing; _Mark everything up to here_ from season 3
      marks the earlier seasons and leaves the specials alone; _Start over_
      clears one episode; _Reset season_ and _Reset all seasons_ say how many,
      and _Undo_ restores them; a second mark takes the first _Undo_ off, and
      so does Back; with a menu open, a press on a row only shuts it; an
      _Other seasons_ card opens that season, one Back from the show; the
      film's check offers _Undo_ and _Resume_ comes back.
    - The journal gains _Watched edit, the build (issues 822 to 833)_: what
      each slice shipped, and what a later session needs. Unwatched keeps a
      position, and only a **Watched reset** or **Start over** clears it. An
      already Watched episode is never rewritten. Marking stamps, so it can
      bring back a show **Removed from Continue**. The router's JSON limit is
      `1mb` for a long show's Undo. `shieldsPage` is for a menu over things a
      stray press would set off.
21. **`docs:` step 70 is done.** The feature checklist's row and step 70 read
    ✅, the step's words kept. The journal gains this round's entry: counts
    before and after, what each commit changed, what was kept, and the flake
    under _Further Notes_. `npm run e2e` green. The commit's body closes 821
    and this plan's issue.

## Decision Document

- **The rules of a Watch state live once, in `src/utils/`**, pure and generic
  over anything that carries the three facts and a Status. The server imports
  them by path, as it does `genreChain`, `titlePick` and `imageUrl`. The SQL
  form in `browse/` stays the one deliberate twin.
- **The Next episode is one function for the server, the pages and the test
  builder.** The server still answers it on the read; the client derives it
  again only after a mark.
- **`useMarkUndo` owns "only the latest mark can be undone"**, and
  `useUndoNotice` stays the owner of one notice's life. The first stands on
  the second; `useContinueRemoval` uses the second alone.
- **A mark is over when its title leaves the screen**, for a series as for a
  film, whether or not the page unmounts.
- **Each route that takes a body has its reader**: `watchMarksBody` beside
  `watchStatesBody`.
- **`postJson` is the wire's plain JSON POST**, in `src/api/` because two
  features need it. `postValue` remains the contract for one value.
- **A write to the wire is a `save`**, an Undo included. `restore` is kept for
  the server's mutators and for putting a held record back.
- **No route, wire shape, status code, schema, setting, dependency or
  prototype changes.**

## Testing Decisions

- A good test checks behaviour seen from outside: which episodes a press
  marks, what is sent, what the notice says and when it goes, what a body is
  refused for. It does not check which hook or helper did it.
- Commits 1, 7, 11 and 13 are the REDs. Each next commit turns its own green
  with the existing suites unchanged, renames and moves apart.
- The safety net exists already: the `useWatchedEdit`, `useMovieDetail`,
  `MovieDetail.undo`, `useUndoNotice`, `SeasonEpisodes` and `SeriesDetail`
  suites, both `watch` suites, `changes`, the route suites, and the
  `watchedEdit` end-to-end spec.
- **No claim is removed.** The `marked` and `nextOf` cases go only where the
  shared units' suites hold the same claim; anything they lack moves across.
  The count is measured against 14752 passing tests.
- Prior art: `titlePick.test.ts` for a shared rules module;
  `useUndoNotice.test.tsx` for the hook's suite; `watchStatesBody.test.ts` for
  its twin; `postValue`'s suite for `postJson`; `routes.continueRemoved` for a
  route suite of its own.
- Each group ends on the full suite and `tsc -b --force`. A lone failure under
  load in a suite the journal names is rerun alone before it is believed.
  `npm run e2e` runs at commit 21.

## Out of Scope

- **The other JSON POSTs**, in the `enrichment`, `import-export`,
  `library-tree` and `settings` wires. Several have their own refusals, and
  all are older than this initiative.
- **`seasonView`'s and `seriesView`'s own plurals**, and `SeriesGrid`'s:
  older, and moving them to `spellCount` changes what those pages print.
- **`BodyRead` living in `enrichmentBody/`**, imported from there by every
  body reader: older, and a move of its own.
- **`#1a1109`**, the ink on `accent`, still a literal: a token is the design
  system's to add.
- **The other em dashes and long lines** in the touched files.
- Marking from a Season card or a poster card, a film's _Start over_ and ring,
  a history of marks (log 88's _Out of scope_).

## Further Notes

- Commits 18 and 19 touch words only; if one seems to need a code change, stop
  and report rather than widen it.
- **`SeriesDetail.warm` failed once** in the full run this plan was measured
  on (_draws the gradient alone until the backdrop is decoded_), and passed
  alone. The journal already names it as a load flake.
- The release checklist's new step is the next release's to run.
- This plan files nothing else.
