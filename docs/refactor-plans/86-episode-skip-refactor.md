# Refactor plan: Episode skip, one Sideways move to an episode, the Neighbour episode by its name, the way out said once, one builder for an episode's read, and the docs that close step 68

> Source initiative: `episode-skip`, issue 805 (step 68).
> Shipped by issues 806 (the prototype amended), 807 (Next, end to end), 808
> (Previous), 809 (the keys), 810 (the way out past 95%) and 811 (the walk),
> `4185a4ec` to `93413294`.
> Design log: `docs/design-logs/86-episode-skip.md`.
> PRD: `docs/PRDs/86-episode-skip.md` (805). Plan:
> `docs/PRDs/86-episode-skip-plan.md`.
> This is the initiative's closing round. It ticks **Episode skip** and
> closes 805. Filed as issue 812.
> Planned alone, on the maintainer's standing instruction: _keep the codebase
> consistent with our naming and code conventions, patterns and
> architecture._ The maintainer approved every recommendation in advance.

## Problem Statement

`episode-skip` shipped every phase of its plan. While an **Episode** plays,
_Previous episode_ and _Next episode_ stand after _Forward 10s_, with `p` and
`n` as their keys; each press is a **Sideways move** to a **Neighbour
episode**, and what the episode left becomes is the **Watch reporter**'s to
decide. 14387 tests pass across 1059 files (one skipped), `tsc -b --force` is
clean, and `npm run e2e` passed its four specs at 811.

Read against log 86, its siblings and the house's rules, the behaviour is
what was decided. No defect was found. The build left five things a later
session would trip over.

### 1. The move to an episode is written twice

`useUpNext` and `useEpisodeSkip` each build the same
`navigate(<the episode's play path>, { replace: true })`, and each declares
the same function type for the `navigate` they are handed. That it is a
`replace` is the rule that keeps Back one step from the Season page, and it
is stated in two units: a change to one would leave the button and the
auto-play leaving different histories behind.

### 2. "Next episode" where the glossary says Neighbour episode

Log 86 split two things that shared a name: the **Next episode** is what
_Resume_ plays, and the player moves to a **Neighbour episode**. The glossary
says so, but the shipping prose around it was not followed through:

- `UpNextCard`'s `next` prop is documented as _the **Next episode**_.
- `useUpNext` says it twice: on its `episode` option and in its first rule.
- `EpisodeRead` and the series reader's `getEpisodeRead` describe the two
  without the term, though `EpisodeRef` beside them uses it.
- `Player.upNext.test.tsx`'s header calls the card _the player's only
  addition for an **Episode**_, which stopped being true, and names the
  **Next episode** as well.

### 3. Two docblocks that contradict the code

- **`useWatchReporter`** opens with a rule in bold: _nothing is written
  unless the film has moved ≥5s since anything was last stored_. Since 810
  that is true of a position only; a film left past the **Finish threshold**
  is marked watched on a different question, stated 20 lines further down.
  A reader who stops at the bold rule has the wrong one.
- **`PlayerControls`** explains at length that a control with nothing behind
  it is _absent rather than disabled_. **Episode skip**'s pair is the
  deliberate exception (log 86 Q13), and only its props say so.

### 4. The suites

- **An `EpisodeRead` is written out by hand in nine player suites.** Adding
  one field in 808 meant adding `previous: null` to the six older ones, and the
  two suites new to this initiative spell out eight `EpisodeRef`s between them.
  The house's rule is `makeMovie`'s: _the shape lives here, the specimen at
  the call_.
- **`useWatchReporter.test.ts`'s new header and `describe` title** carry em
  dashes (`86 — Episode skip`), and that header, `usePlayerKeys.test.ts`'s
  and `Player.episodeSkip.test.tsx`'s quote their phase names, the form the
  84 refactor retired. The house's form is
  `86, Episode skip, Phase <n> (issue #<n>): …`.

### 5. The documents

- The glossary's **Finish threshold** still reads as it did before 810. Its
  **Sideways move** row, and the flagged ambiguity that counts _Two callers_
  and says a third would need the same argument, do not know **Episode
  skip**, which made that argument in log 86 Q8.
- The release checklist has no _Episode skip_ step.
- The build has **no journal entry**, and the feature checklist's row and
  step 68 read 🚧.

The README is untouched: it names no player button. CLAUDE.md does not
change. The prototype was amended by 806 and agrees with what shipped.

### Considered and kept

- **`selectPreviousEpisode` and `selectNextEpisode` as two written-out
  statements.** They differ in three places (two comparisons, the order's
  direction). A builder taking a direction would hide the one thing worth
  reading, that each is the other's mirror, and the inverse is pinned by the
  reader's walk test.
- **The pair's two buttons written out in `PlayerControls`.** Every button
  in the row is. Two do not earn a component.
- **`hasEpisodeSkip` beside two nullable handlers.** The flag is whether the
  pair is drawn, known at the first frame; a `null` is whether a side has
  somewhere to go. Folding them would lose the disabled state while the read
  lands (log 86 Q14).
- **The repeat guard written in both key cases.** `usePlayerKeys` is one flat
  switch, and the comment over the two says why they alone have it.
- **`useEpisodeSkip` and `useUpNext` as two hooks.** Log 86 Q19: _Cancel_
  must not reach the button.

## Solution

One round in four groups, each commit leaving the suite green and the
typecheck clean:

1. **One Sideways move to an episode**: a feature unit both hooks call, which
   also owns the type of the `navigate` they are handed.
2. **Comments that agree with the code**: the **Neighbour episode** by its
   name, and the two docblocks that contradict what shipped.
3. **The suites**: one builder for an episode's read, and the headers in the
   house's form.
4. **The documents**: the glossary, the release checklist, the build's
   journal entry, and the entry and ticks that close step 68.

Nothing a household sees changes.

## Commits

Every commit is titled `<type>: [episode-skip] issue #812
<description>`. Each runs the suites of the units it touches; each group ends
on the full suite and `tsc -b --force`.

### Group 1: one Sideways move to an episode

1. **`test:` RED, the move's own unit.** A suite for a `moveToEpisode` unit
   in the player feature: it calls the `navigate` it is given once, with the
   episode's play path and a `replace`; an id that needs encoding arrives
   encoded.
2. **`refactor:` GREEN, both hooks move through it.** The unit takes the
   `navigate` and the neighbour's id, and exports the type of that
   `navigate`, which `UpNextOptions` and `EpisodeSkipOptions` both use in
   place of their own. `useUpNext`'s `playNext` and `useEpisodeSkip`'s
   `moveTo` call it. The unit's docblock is where _why a `replace`_ is
   stated; `useUpNext`'s keeps its one line and points at it. Both hooks'
   suites, `Player.upNext` and `Player.episodeSkip` pass unchanged.

### Group 2: comments that agree with the code

3. **`refactor:` the Neighbour episode by its name.** `UpNextCard`'s `next`,
   `useUpNext`'s two mentions, `EpisodeRead`'s docblock and
   `getEpisodeRead`'s name the **Neighbour episode(s)**.
   `Player.upNext.test.tsx`'s header says what the suite covers, _what the
   player does at an **Episode**'s end_, and drops _only addition_ and
   **Next episode**. Any docblock touched is rewrapped at 80 columns with no
   em dash. No code moves.
4. **`refactor:` the two docblocks that contradict the code.**
   `useWatchReporter`'s bold rule is stated of a position (_no position is
   written unless…_), and the finish on the way out follows it as the second
   rule, with its own question: was this watched at all in this sitting.
   `PlayerControls`' docblock gains the exception after CC's rule: the pair
   is disabled, not absent, because it changes from one press to the next.
   No code moves.

### Group 3: the suites

5. **`test:` one builder for an episode's read.** `test-support/` gains
   `makeEpisodeRead`, in its own folder with its own test, beside
   `makeSeriesDetail`: `makeEpisodeRead(episode, neighbours?)` answers the
   read under _Harbor & Vine_ with both neighbours `null` unless given, and
   `makeEpisodeRef(season, number, overrides?)` answers a neighbour untitled
   and with no **Still**, its id `makeEpisode`'s. The two suites new to this
   initiative that spell out neighbours, `useEpisodeSkip.test.ts` and
   `Player.episodeSkip.test.tsx`, use it.
6. **`test:` the other suites build their reads with it.**
   `useUpNext.test.ts`, `PlayerScreen.test.tsx`, `PlayerScreen.audioChoice`,
   `PlayerScreen.subtitleChoice`, `Player.audio`, `Player.episode` and
   `Player.upNext`. Each keeps its own ids, titles and local `makeEpisode`:
   only the read's shape moves. No claim changes.
7. **`test:` the headers in the house's form.** The three headers of item 4
   read `86, Episode skip, Phase <n> (issue #<n>): …`, or `Phases <n> to <n>
(issues …)` where a suite spans several, without quoted phase names;
   `useWatchReporter.test.ts`'s new `describe` title reads
   `useWatchReporter: the way out of the credits ($kind)`. The older em-dash
   titles in that file are not this initiative's.

### Group 4: the documents

8. **`docs:` the glossary, the release checklist and the build's journal
   entry.**
   - The glossary's _Episode skip_ section gains **Finish threshold**
     (updated): on the way out past 95% a title is **Watched** if it was
     watched at all in this sitting, a position already written or 5 seconds
     moved since it started playing; opened there and left at once, nothing
     is written. And **Sideways move** (updated): **Episode skip** is its
     third caller. The flagged ambiguity's _Two callers_ sentence says the
     third came with log 86 Q8, and made the same argument.
   - The release checklist's _Play_ section gains an _Episode skip_ step, on
     the installed app with a show of two seasons: open an episode midway in
     fullscreen, press _Next episode_: the next one plays, still in
     fullscreen, with the audio and subtitles picked by hand; _Previous
     episode_ gives back the place; `n` and `p` do the same, and holding `n`
     moves one episode; the last of season 1 goes on to the first of
     season 2; _Previous episode_ is disabled at the show's first and _Next
     episode_ at its last; one Back reaches the Season page; an episode
     paused in its credits, then left, is ticked watched; a movie draws
     neither button.
   - The journal gains _Episode skip, the build (issues 806 to 811)_: what
     each slice shipped; the walk; and the judgement calls a later session
     needs. Those are: Next never means _Play now_; Previous crosses into
     Season 0; the pair disabled rather than absent; `n` and `p` alone deaf
     to repeats; the way out corrected for movies too (810); and the accepted
     trade-off that a short under 5 minutes can stay part-watched.
9. **`docs:` step 68 is done.** The feature checklist's row and step 68 read
   ✅, the step's words kept. The journal gains this round's entry: counts
   before and after, what each commit changed, and what was kept.
   `npm run e2e` green. The commit's body closes 805 and this plan's issue.

## Decision Document

- **One unit moves the player to an episode.** `moveToEpisode(navigate, id)`
  in the player feature: a `replace` to the episode's play path. It owns the
  type of the `navigate` it is given. The hooks keep taking `navigate`, not a
  ready-made mover, so their suites go on proving the path and the `replace`
  from outside.
- **It stays in the feature.** The Season page's own Sideways move goes to a
  season, not to an episode, so nothing outside the player shares it.
- **In the player's prose the word is Neighbour episode.** **Next episode**
  is `nextEpisodeOf`'s answer alone. The labels, props and handlers keep
  _next_ and _previous_: `EpisodeRead.next`, `onNextEpisode`, _Next
  episode_.
- **The Watch reporter has two rules, not one with an exception.** A position
  is written after 5 seconds of movement since the last write; on the way
  out past the **Finish threshold**, a title watched at all in this sitting
  is **Watched**.
- **Absent or disabled is decided by when it changes.** A control that is
  missing for a whole film is absent (CC, the Audio picker); one that changes
  from one press to the next is disabled (**Episode skip**).
- **Test fixtures state the wire's shape once.** `makeEpisodeRead` takes a
  whole `Episode`, so a suite with its own specimen keeps it.
- **No behaviour, route, wire shape, schema, setting, dependency or
  prototype changes.**

## Testing Decisions

- A good test checks behaviour seen from outside: where a press leads and
  how, what a button's state is, what is written on the way out, what the
  reader answers. It does not check which helper did it.
- Commit 1 is the only RED; commit 2 turns it green with every existing
  suite unchanged.
- Coverage is already thorough and is the round's safety net:
  `useEpisodeSkip.test.ts` and `useUpNext.test.ts` (each move a `replace`);
  `Player.episodeSkip` and `Player.upNext` (a real change of route, from
  mid-episode, after _Cancel_ and from each notice); `PlayerControls`,
  `usePlayerKeys`, `useWatchReporter` and `PlayerScreen`; the series reader's
  walk both ways; the `episodeSkip` end-to-end spec.
- **No claim is added, removed or weakened** outside the two new units'
  suites. The count rises by exactly those suites' tests, measured against 14387.
- Prior art: `episodePlayPath.test.ts` for a small path unit;
  `makeSeriesDetail.test.ts` and `makeLibraryTitle.test.ts` for a builder's
  own test.
- Each group ends on the full suite and `tsc -b --force`. A lone failure in
  the enrichment, `loopbackGuard` or backdrop and `.warm` suites under load is
  rerun once before it is believed. `npm run e2e` runs at commit 9.

## Out of Scope

- **One `makeEpisode` for the player suites.** Four of them hold a local one
  with their own specimen, older than this initiative.
- **`usePlayerKeys.test.ts`'s `as Keys` casts** and the second hand-written
  props list in `PlayerControls.test.tsx`: older than this initiative.
- **The older em-dash headers and titles** in the touched suites.
- **The moving-picture poll** in `browseAndPlay` and `episodeSkip`: two specs
  asking different questions (it moves; it moves, then is paused).
- **_Play now_ on an episode under 5 minutes**, and Next near the end of one
  (log 86's accepted trade-off).
- An in-player episode list, skip-intro, media keys, an auto-play setting,
  stepping over missing files (log 86's _Out of scope_).

## Further Notes

- Commits 3 and 4 touch comments only; if either seems to need a code change,
  stop and report rather than widen it.
- The release checklist's new step is the next release's to run.
- This plan files nothing else.
