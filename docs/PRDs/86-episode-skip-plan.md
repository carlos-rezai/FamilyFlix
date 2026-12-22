# Plan: Episode skip

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/805

_Previous episode_ and _Next episode_ in the player's transport row while an
**Episode** plays, with `p` and `n` as their keys, each press a **Sideways
move** to a **Neighbour episode**. The spec is design log 86 and the PRD;
phase 1 amends the prototype first.

## Running the phases

**All six phases are AFK and run under `issue-loop`, in order.** Log 86 and
the PRD settled every decision, so none is left open.

- The phases are the PRD's own six. Phases 2 to 4 build on each other; phase
  5 depends on none of them and stays apart so it can be read and reverted
  alone; phase 6 comes last.
- **Phases 2 to 5 each start from their own RED test** (`tdd`). Phase 1 is
  proved by reading it against log 86. Phase 6's spec covers shipped
  behaviour and lands green as a `test:` commit.
- **Every existing test stays green after every phase.** Only fixtures
  change: suites that build the controls' props, the keys' handlers or an
  `EpisodeRead` by hand gain the new fields. `useWatchReporter`'s existing
  suite stays green unchanged in phase 5.
- The glossary was written in the grill-me. The checklist's step 68 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new. `GET /api/episodes/:id` answers `previous` beside
  `next` (phase 3); the route itself does not change.
- **Schema**: no migration. No new Setting, no new dependency.
- **Key models** (shared types, both build targets):
  - `EpisodeRef`: `{ id; season; number; title; stillPath }`, today's
    `NextEpisodeRef` renamed, fields unchanged (phase 3).
  - `EpisodeRead`: `{ episode; series; previous: EpisodeRef | null;
next: EpisodeRef | null }`.
- **Series order**: season, then episode number, across seasons, watched or
  not, Season 0 first, never leaving the show. Previous is Next's exact
  inverse. A neighbour whose file is missing is still the neighbour.
- **A press** is a `replace` to the neighbour's play path and writes nothing
  itself: what the episode left becomes is the **Watch reporter**'s, on the
  way out. It never means _Play now_ and does not read Up next's state.
- **One owner**: `useEpisodeSkip({ episode, navigate })` answers
  `{ previousEpisode, nextEpisode }`, each a handler or `null`. The buttons
  and the keys are handed the very same two.
- **Drawn by kind, disabled by `null`**: the pair is drawn whenever the
  **Playable** is an episode, from the first frame, and absent for a movie;
  a `null` handler draws its button disabled.
- **Names**: `onPreviousEpisode` / `onNextEpisode`, never a bare `onSkip`,
  which is the ±10s buttons'. The icons are `PreviousIcon` and `NextIcon`: a
  primitive knows no domain.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for 1, 2, 25 to 28 and 37

### What to build

`feat.PlayerControls.dc.html` draws the pair after _Forward 10s_ and before
the volume, enabled and disabled, for an episode only. `FamilyFlix.dc.html`
gains `episodeBefore` beside `episodeAfter` and wires both buttons: a press
keeps the position of the episode left instead of marking it watched, and
the new one opens at its own. `COMPONENT-SPEC.md` follows in its Icons,
`PlayerControls` and Series sections.

### Acceptance criteria

- [ ] `feat.PlayerControls.dc.html` draws the pair in its place as 44px
      buttons with 22px icons, a solid triangle against a bar, with both
      faces, label and tooltip alike; a movie's row is as before.
- [ ] In `FamilyFlix.dc.html` both buttons walk the show across seasons, are
      disabled at its ends, and keep the place of the episode left; _Play
      now_ still marks watched.
- [ ] `COMPONENT-SPEC.md` names the two icons and the pair, says why it is
      disabled rather than absent, and _the only player addition_ gains this
      one.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: Next, end to end

**User stories**: 1, 3 to 11, 13, 14, 17 to 19, 22 to 24, 26 to 31, 36 to 38
(Next's half wherever a story covers both buttons)

### What to build

The two icons, `useEpisodeSkip` and the pair in the transport row. _Next
episode_ works off the `next` already on the wire, at any moment of the
episode, after _Cancel_ on the **Up next card**, and from the notice of an
episode that won't play. _Previous episode_ is drawn disabled until phase 3.
Fullscreen, the volume, the **Audio choice** and the **Subtitle choice**
carry over by the player's existing arrangement, and Back is one step after
any number of presses.

### Acceptance criteria

- [ ] `useEpisodeSkip`: `nextEpisode` makes a `replace` to the next
      episode's play path; `null` at the show's last, for a movie and before
      the read lands; no request made.
- [ ] `PlayerControls`: the pair after _Forward 10s_ and before the volume
      for an episode, absent for a movie; `null` draws a button disabled; a
      press calls its own handler; each named and tooltipped _Previous
      episode_ / _Next episode_.
- [ ] `Player`: Next works after _Cancel_ and from the missing-file,
      unreachable and cannot-play notices; both buttons are drawn and
      disabled until the read lands, and stay so when it fails, with Back
      still working; a movie draws neither.
- [ ] Next marks nothing watched itself; the Up next card's suite is
      unchanged and green.
- [ ] `PlayerScreen`: the **Fullscreen surface** is the same element after a
      press.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: Previous

**User stories**: 2, 12, 15, 16, 25, and Previous's half of phase 2's shared
stories

### What to build

`NextEpisodeRef` becomes `EpisodeRef`, and the series reader gains the
mirror of its next-episode query, both rows mapped by one helper.
`GET /api/episodes/:id` answers `previous`, `useEpisodeSkip` turns it into a
handler, and _Previous episode_ comes alive.

### Acceptance criteria

- [ ] The series reader: `previous` within a season, across seasons, over a
      gap, from season 1 into Season 0, `null` at the show's first, never
      another show's; `next` is unchanged.
- [ ] `GET /api/episodes/:id` answers `previous` through the real router.
- [ ] `useEpisodeSkip`: `previousEpisode` makes a `replace` to the previous
      episode's play path, and is `null` at the show's first.
- [ ] `Player`: Previous plays the episode before, also from a notice, and
      is disabled on the show's first episode.
- [ ] `NextEpisodeRef` is gone; `useUpNext` and `UpNextCard` change only in
      the type's name.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: The keys

**User stories**: 32 to 35, and the keys' half of 38

### What to build

`n` and `p`, in either case, through the player's one keyboard map, handed
the very handlers the buttons are. These two alone ignore a held key's
repeats, so leaning on `n` moves one episode.

### Acceptance criteria

- [ ] `usePlayerKeys`: `n` and `N` call next, `p` and `P` previous; `null`
      does nothing.
- [ ] A repeated `n` or `p` is ignored, while a repeated arrow still moves
      the film or the volume.
- [ ] Neither fires in a text field, in an open audio or subtitle menu, or
      with Ctrl, Alt or Meta held.
- [ ] `Player`: `n` moves on as the button does; for a movie both keys do
      nothing.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: The way out

**User stories**: 20, 21

### What to build

A correction to the **Finish threshold** in the shared **Watch reporter**. On
the way out past 95%, a film is watched if it has been watched at all in this
sitting: something was already written, or it moved 5 seconds or more since it
started playing. Today a film paused in its credits, or left within 5 seconds
of a tick, stays part-watched. It holds for a **Movie** and for Back too, and
is the only thing this step changes for a movie.

### Acceptance criteria

- [ ] Paused past 95% and then left: watched.
- [ ] Left past 95% within 5 seconds of a **Watch tick**: watched.
- [ ] Opened past 95% and left at once: nothing written.
- [ ] Before the threshold, a position is still written only after 5 seconds
      of movement since the last write; a finished film is marked once.
- [ ] Both a movie and an episode are covered, and `useWatchReporter`'s
      existing suite is green unchanged.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 6: The walk

**User stories**: none new; it proves 1, 2, 9, 25 and 26 in the real window

### What to build

The `episodeSkip` end-to-end spec in its own **Spec sandbox**: Tidewater's
two episodes written over with playable clips, played from the Season page,
Next, Previous, then one Back. The clips run 30 seconds, so the spec pauses
each episode once it is seen playing: that keeps the Up next auto-play from
doing the button's work, and holds the **Chrome** up. The checklist's step 68
entry is read against what shipped.

### Acceptance criteria

- [ ] `episodeSkip` passes under `npm run e2e`: S01E01 plays with Previous
      disabled; Next, and the title reads S01E02 with Next disabled;
      Previous, and S01E01 is back; one Back lands on the Season page.
- [ ] It finds things by role, label and text; the earlier specs still pass.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's
      step 68 entry describes what shipped and stays 🚧.
- [ ] The full suite and the typecheck (`--force`) are green.
