# Plan: Moving backdrop

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/888

A Settings switch, off by default, under which a movie's or series' page fades
from its still into ten silent, looping seconds of the title's own video. The
**Clip sweep** cuts each **Backdrop clip** once, in the background, and keeps it
in the title's **Media folder**. The spec is design log 92 and the PRD; phase 1
amends the prototype first.

## Running the phases

**All seven phases are AFK and run under `issue-loop`, in order.** Log 92 and the
PRD settled every decision, so none is left open.

- The phases are the PRD's five, two of them split. Its phase 2 is the server's
  half (2) and the page's (3). Its phase 4 is what a **Library change** does to
  the clips (5) and what the sweep makes way for (6).
- **The Settings row waits for phase 3**, so no switch is drawn before it does
  anything. Until then the Setting is turned on through its route.
- **The shutdown's stop is in phase 2**, not with the other stops: once a sweep
  runs on start, closing must kill its cut before the database closes.
- **What needs what:** 3, 4, 5 and 6 need 2; 4 needs 3 for its page; 5 needs 4
  for a show's earlier first episode; 7 needs them all and comes last.
- **Phases 2 to 6 each start from their own RED test** (`tdd`). Phase 1 is proved
  by reading it against log 92. Phase 7's spec covers shipped behaviour and lands
  green as a `test:` commit.
- **No release between phases 2 and 6.** Until 6, a component upload during a cut
  can still meet the **In-use refusal**, and a reset doesn't wait for the sweep.
- **Every existing test stays green after every phase.** Only fixtures and
  fakes change, where a shape they build by hand gains a member.
- The glossary was written in the grill-me. The checklist's step 74 stays 🚧
  until the refactor. CLAUDE.md and the README are not touched.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: one new, `POST /api/settings/moving-backdrop`, taking and echoing
  `{ value: boolean }`, a `400` for anything else. The settings read gains
  `movingBackdrop`. The movie and series detail reads gain an optional
  `backdropClipPath`, answered whether the switch is on or off; no other read
  carries it. The file is served by the existing `/api/images`.
- **Schema**: migration 22, one table, `backdrop_clips`: `movie_id` or
  `series_id` (exactly one, unique, cascading), `path`, `video_path`,
  `video_folder_id`. A **Factory reset** erases it. No new dependency.
- **Key models**:
  - **Clip source**: a movie's own video, or a show's first episode by lowest
    season from 1 up, a special only when it has nothing else.
  - `ClipOutcome`: a clip, or none with a reason; never a throw.
  - `ClipSweep`: `start()` and `stop()`, nothing else, both safe to repeat.
- **The clip**: ten seconds from the **Frame point**, its last second faded into
  its first, H.264, at most 1280 wide, never enlarged, 24 frames a second, no
  audio track. Always the software encoder, two threads, below normal priority,
  killed at the **Clip budget** of 60 seconds.
- **Where**: `backdrop.clip.mp4` in the title's own **Media folder**, reserved on
  the first write if it has none. Nothing is written into a Library folder, and
  an **Export**, the **Layout fill** and the **Library sheet** know nothing of it.
- **Out of date**: a clip whose recorded video is no longer the Clip source is
  never answered, and is listed to be cut again.
- **Who does what**: `playback/` cuts and sweeps, `library/` owns the table,
  `media/` the file and the late reserve. The client alone honours the switch
  when drawing.
- **Nothing is shown of the sweep**: no progress, no message, no snackbar.

The full suite and the typecheck (`--force`) are green at the end of every phase.

---

## Phase 1: The prototype

**User stories**: none ship; it sets the look for 1, 4, 8, 9, 11 and 14 to 16

### What to build

`page.MoviePage.dc.html` and `page.SeriesPage.dc.html` draw the clip layer
between the art and the **Backdrop veil**. `page.SettingsPage.dc.html` draws the
row, and `FamilyFlix.dc.html` holds its state and feeds the pages.
`COMPONENT-SPEC.md` follows.

### Acceptance criteria

- [ ] Both pages open on the still; with the switch on, the clip layer fades in
      over it after 1.5 seconds with `--dur-slow`, under an unchanged veil.
- [ ] A title with no **Backdrop** shows its clip over the **Gradient fallback**;
      one with no clip shows today's page.
- [ ] The _Moving backdrop_ row sits in Display after _Half-star rating filter_,
      off by default, with the copy of log 92 Q30 word for word.
- [ ] In `FamilyFlix.dc.html` the switch turns both pages' clips on and off; the
      Season and Playlist pages stay still.
- [ ] `COMPONENT-SPEC.md` says _no motion but the Backdrop clip's; no blur_, and
      names the clip layer, its reduced-motion rule and the row.
- [ ] The copies under `docs/handoff/handoff-*` are untouched.

---

## Phase 2: A movie's clip, cut and kept

**User stories**: 24 to 30, 32, 40, 41, 45, and 22 for movies

### What to build

The whole server path for one movie: the Setting and its route, the cut, the
table, the sweep over movies, and the clip's path on the movie's detail read. The
sweep starts with the server and when the switch goes on, stops when it goes off,
and is stopped by the **Ordered shutdown**. Demo: turn the Setting on through its
route; Solo's clip appears in its Media folder and its read names it.

### Acceptance criteria

- [ ] The Setting is off on a new and on an updated library, survives a restart,
      and refuses anything but a boolean with a `400`.
- [ ] The cut's arguments seek before the input, carry no audio, fade the last
      second into the first, never enlarge, and name the software encoder on two
      threads.
- [ ] A cut answers none, with its reason, for: no component, a missing or
      unreachable video, no duration, a video too short, an abort, a failure and
      the budget. Bytes written by a process that exits non-zero are no clip.
- [ ] An aborted cut answers only once its process has exited.
- [ ] A cut's process runs below normal priority; every other spawn is unchanged.
- [ ] Migration 22 upgrades an existing library; a row goes with its title, and
      the reset suite's guard lists the table.
- [ ] With the switch off the sweep does nothing. On, it cuts movies A to Z, one
      at a time, yielding between two; starting it twice makes one run.
- [ ] A movie that gives no clip is passed over and the run goes on; a movie with
      a current clip is not cut again, after a restart included.
- [ ] A **Linked video** with no Media folder gets one on the write; nothing is
      written beside the original.
- [ ] Turning the switch off kills the cut in hand and keeps every clip made. A
      start asked meanwhile runs after the stop. A stop that arrives once the cut
      is done waits for its file and its row.
- [ ] The movie detail read answers `backdropClipPath`, `null` for none or for an
      out-of-date one; the movie lists don't carry it.
- [ ] Recording a clip tells no Library change listener.
- [ ] The Ordered shutdown stops the sweep after the listener closes and before
      the database does, and no run starts once it has begun.
- [ ] The late reserve lives in `media/`, its behaviour and its callers'
      unchanged.

---

## Phase 3: A movie's page moves

**User stories**: 1, 2, 4 to 8, 10 to 20

### What to build

The Settings row, the held preference and the clip on the Movie page. The page
opens on its still exactly as before; 1.5 seconds later the clip is asked for,
and fades in once it is playing. Demo: switch on, open Solo, its clip fades in;
switch off, the still is back.

### Acceptance criteria

- [ ] The row reads as the prototype's, is not drawn until the read lands, and
      saves on one press with no snackbar.
- [ ] Nothing of the clip is requested while the switch is off or unread, under
      reduced motion, in the first 1.5 seconds, or for a page left before them.
- [ ] The clip is muted, loops, has no controls, can't be focused and lies inside
      the backdrop's `aria-hidden` root, between the art and the unchanged veil.
- [ ] It is unseen until `playing`, and stays unseen on an error; the still
      remains under it throughout.
- [ ] A movie with no Backdrop plays its clip over the Gradient fallback; one
      with no clip draws no `<video>` and no message.
- [ ] Turning the switch off brings the still back with no read made again.
- [ ] `prefersReducedMotion` is a shared util with a test, and the **Welcome
      splash** behaves as before.
- [ ] The Series, Season and Playlist pages are unchanged.

---

## Phase 4: Series

**User stories**: 3, 9, 21, and 22 for series

### What to build

A show's first episode as its Clip source, series swept after the movies, the
clip on the series detail read and on the Series page, under the same switch.

### Acceptance criteria

- [ ] The Clip source is the lowest number of the lowest season from 1 up; a
      special only when the show has no other episode; none for a show with no
      episode.
- [ ] If that episode's file is missing or unreachable the show has no clip, and
      the next episode is not tried.
- [ ] The sweep cuts series A to Z after the last movie, each clip in the show's
      own Media folder.
- [ ] A clip cut from an episode that is no longer first is answered `null` and
      listed again.
- [ ] The series detail read alone gains `backdropClipPath`; the season, episode
      and list reads don't.
- [ ] The Series page behaves as the Movie page in every case of phase 3.
- [ ] The Season and Playlist pages draw no clip with the switch on.

---

## Phase 5: When the library changes

**User stories**: 23, 31, 33 to 39

### What to build

Every Library change starts the sweep, so an added film gets its clip without a
restart, and the sweep holds up when a title changes under a cut. Demo: with the
switch on, add a film from a Library folder and its clip is made; replace its
video and the old clip is gone from the page at once, the new one following.

### Acceptance criteria

- [ ] A Library change starts a run; one that arrives during a run makes it list
      again before it ends, so a title added meanwhile is cut in that run.
- [ ] A title that gave none is not asked again in the same sitting however many
      changes follow. It is asked again after a restart, after a `stop`, or once
      its video is another.
- [ ] A replaced video's clip is answered `null` at once, and the new cut is
      written over it.
- [ ] An earlier first episode added later has the show's clip cut again from it.
- [ ] The Clip source is read again before the file and before the row. A title
      deleted or changed mid-cut leaves no row and no file, and no folder is
      reserved for it.
- [ ] Deleting a title takes its clip and its row with it.
- [ ] Editing details, _Clear details_ and a Library folder found under another
      letter keep the clip, and nothing is cut again.
- [ ] With its drive unplugged, a title's clip is still answered.
- [ ] A change that lands after the shutdown has begun starts nothing.

---

## Phase 6: Making way

**User stories**: 42 to 44

### What to build

The sweep steps aside for what needs the component or the library to itself: a
component upload, a component remove and a **Factory reset**. Demo: with clips
being made, upload an FFmpeg in Codecs; it installs without a refusal, and the
clips go on.

### Acceptance criteria

- [ ] An upload stops the sweep just before it installs, and a remove before it
      removes; each starts it again whatever its outcome.
- [ ] A cut in hand never causes the In-use refusal; a film being played still
      does.
- [ ] After a swap every title that gave none is asked again, so a library swept
      with no working FFmpeg gets its clips without a restart.
- [ ] A reset stops the sweep last before the erase, after the pending fills and
      sheets are written. It leaves no clip, no row and the switch off.
- [ ] A reset that is refused starts the sweep again; one that succeeds doesn't.
- [ ] A start asked during any of these stops cuts nothing until the install,
      remove or erase has gone first.

---

## Phase 7: The walk

**User stories**: none new; it proves 7, 8, 10 and 24 in the built app

### What to build

The `movingBackdrop` end-to-end spec in its own **Spec sandbox**, over a playable
Die Hard, and two measurements in the journal: a film played while the sweep
runs, and the sweep over a real library. The checklist's step 74 entry is read
against what was built.

### Acceptance criteria

- [ ] With the switch turned on in Settings, Die Hard's page opens on its still
      and then its clip is playing; with it off, the page is the still again.
- [ ] The spec finds the row by role and label and the page by its text;
      `npm run e2e` passes whole, the earlier specs unedited.
- [ ] The journal records dropped frames for a direct-played film and a
      transcoded one, with the sweep running and without, and how they were
      counted. The sweep adds no stutter that can be seen; if it did at first,
      the fix and the numbers after it are recorded too.
- [ ] The journal records the time per title and the bytes per clip over a real
      library at below-normal priority, over USB if a drive is at hand, and names
      what was not measured, the parents' PC included.
- [ ] The measurements leave nothing in the repo's own library, and no measuring
      code is committed.
- [ ] Every changed unit's docblock describes its behaviour; the checklist's step
      74 entry describes what was built and stays 🚧.
