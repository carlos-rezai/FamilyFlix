# Refactor plan: Moving backdrop, one opening for a picture and a clip, one way for the three sweeps to yield, comments that agree with the code, the suites' shared doubles, and the docs that close step 74

> Source initiative: `moving-backdrop`, issue 888 (step 74).
> Shipped by issues 889 (the prototype amended), 890 (the cut), 891 (a movie's
> clip), 892 (a movie's page), 893 (a show's page), 894 (when the library
> changes), 895 (making way) and 896 (the walk), `37e71f5a` to `d6330022`.
> Design log: `docs/design-logs/92-moving-backdrop.md`.
> PRD: `docs/PRDs/92-moving-backdrop.md` (888). Plan:
> `docs/PRDs/92-moving-backdrop-plan.md`.
> This is the initiative's closing round: it ticks **Moving backdrop** and closes
> issue 888. Filed as issue 897.
> Planned alone, every recommendation approved in advance, on the standing
> instruction: _keep the codebase consistent with our naming and code
> conventions, patterns and architecture._

## Problem Statement

`moving-backdrop` shipped every phase of its plan. At `d6330022` the journal
records 16379 passing tests across 1216 files (one skipped), a clean
`tsc -b --force` and fifteen passing end-to-end tests.

Read against log 92, its siblings and the house's rules, the behaviour is what
was decided, and no defect was found. The build left five things a later session
would trip over. None of them is seen by a household.

### 1. `clip` repeats `frame`

The journal flagged it. `Playback.clip` and `Playback.frame` open the same way,
line for line: the component read once, the video resolved, its length measured,
the signal asked, each with its own `none`. Below them `collectFit`,
`collectFrame` and `collectClip` each gather a process's stdout with the same
listener.

### 2. The yield is written three times

`yieldToEventLoop` is in the **Quality sweep**, the **Art sweep** and now the
**Clip sweep**. The 72 refactor left the first two alone, because the server has
no shared home outside a domain, and said a third copy would have to settle where
it lives. This is the third copy.

### 3. Comments that no longer agree with the code

- `LibraryStorage.unclippedTitles` says it reads _every movie_; since issue 893
  it reads series too. `clipSourceOf` leaves out the show with no episode.
- `DetailBackdrop`'s docblock says two pages draw it; four do.
- `lateReserve`'s says _a pass that stores no image_; a clip is no image.
- Four docblocks were added to without being rewrapped: `resetDatabase`,
  `DisplayPreferenceProvider`, `DisplaySection` and the reset route.
- Three of the initiative's suites open with an em dash; the others don't.

### 4. The suites

- A process that a test ends by hand (a stdout, an exit code, a kill) is written
  out in five suites, three of them new.
- The same empty `ResizeObserver` is stubbed in eight, two of them new.
- Whether a still is painted is asked by hand in the two new page suites and the
  three `.warm` suites, though `paintedBackgrounds` reads exactly that.
- **Nothing tests that a Library change starts the sweep in the real app.** The
  journal says so: `main.ts`'s wiring is held by reading alone.

### 5. The documents

- The glossary's **Late reserve** row and relationship name a **Sync** and a
  **Season choice** only. **Ordered shutdown**, **Factory reset** and
  **Component swap** don't mention the Clip sweep. **Clip budget** says a title is
  asked again at the next start; a stop, or another video, does it too.
- The release checklist has no _Moving backdrop_ step, and the feature
  checklist's row and step 74 read 🚧.

The README and CLAUDE.md do not change. Log 92 and the PRD are snapshots and stay
as they are.

### Considered and kept

- **The three collectors' settling.** They differ on purpose: a fit answers at its
  budget, a frame has no exit code to ask, a clip waits for its process to be
  gone. Only the gathering is shared (plan 72's ruling, still true).
- **One sweep for all three.** The Quality and Art sweeps run once, over cheap
  rows; the Clip sweep has a switch, a memory and a `stop` that others call.
- **`ClippedKind`** as a local `'movie' | 'series'`. Plans 40 and 41 kept each
  domain's own spelling, and `MeasuredKind` is its precedent.
- **The six boolean settings routes, their `save*` twins and the Display rows.**
  Plans 70, 81 and 83 kept each new one identical to its siblings, and this one is.
  Folding six is a settings-wide round of its own.
- **`createApiRouter`'s ten positional arguments** (plans 58 and 90).
- **`isShuttingDown` on `createClipSweep`.** `orderedShutdown` can't stop the
  sweep before the listener closes, so the sweep has to be told.
- **`swapComponent` and `runBeforeReset` in the router.** They order domains, which
  is the router's job; neither holds a rule of one.
- **`ClipLayer` inside `DetailBackdrop`.** It has one caller, and its state goes
  with its key.
- **The Season and Playlist suites that prove no clip**: each guards a decision of
  log 92 Q1.

## Solution

One round in four groups, each leaving the suite green and the typecheck clean:

1. **The playback domain**: one opening, one gathering, one way to yield.
2. **Comments that agree with the code.**
3. **The suites**: three shared helpers, and the Library change walked end to end.
4. **The documents** that close step 74.

No route, wire shape, schema, setting, prop, dependency or pixel changes.

## Commits

Every commit is titled `<type>: [moving-backdrop] issue #897 <description>`.
Each runs the suites of the units it touches; each group ends on the full suite
and `tsc -b --force`. There is no RED: nothing here changes what the app does.

### Group 1: the playback domain

1. **`refactor:` one opening for a frame and a clip.** Inside `createPlayback`, one
   private step takes a stored video and a signal and answers the component, the
   file and its length, or `none` with its reason: `no-component`, `missing`,
   `unreachable`, `no-duration`, `aborted`, in that order. `frame` and `clip` both
   begin with it; `clip` then asks whether the video is long enough. The component
   is still read once per call, so the probe and the spawn share one. The `frame`
   and `clip` suites pass unedited.
2. **`refactor:` one gathering of a process's bytes.** The three collectors share
   the listener that keeps the chunks and joins them. Their budgets, reasons and
   kills stay where they are. The `fitArt`, `frame` and `clip` suites pass
   unedited.
3. **`refactor:` the sweeps yield as the importer does.** The three
   `yieldToEventLoop`s go, and each sweep awaits Node's own promised
   `setImmediate`, imported as `nextTurn`, as `createImporter` already does. No
   shared module is needed. The three sweeps' suites and `routes.makingWay` pass
   unedited: they hold the yield between two titles, and the one turn a new run
   gives way for.

### Group 2: comments that agree with the code

4. **`refactor:` comments match the code.** Everything in section 3 of the
   problem: the two storage docblocks, `DetailBackdrop`, `lateReserve`, the four
   rewraps and the three suite headers. No code moves.

### Group 3: the suites

5. **`test:` one process a test ends by hand.** The server's `test-support/` gains
   `scriptedProcess`, in its own folder with its own test: a `PlaybackProcess` with
   a stdout to write to, an `exit(code)` and a count of its kills, whose kill ends
   it unless the test holds it open. The `clip` and `fitArt` suites, the Clip
   sweep's, `routes.movingBackdrop` and `routes.makingWay` build their components
   over it. Each keeps its own script of what a cut does.
6. **`test:` one `ResizeObserver` stub.** `src/test-support/` gains
   `stubResizeObserver`, in `stubImage`'s shape (called in the block that needs it),
   with its own test. The eight suites drop their copies.
7. **`test:` the pages' art read one way.** The two `.clip` page suites and the
   three `.warm` suites ask `paintedBackgrounds` whether a still is painted.
8. **`test:` the walk adds a film with the switch on.** In `movingBackdrop.spec.ts`,
   once Die Hard's clip is made, a second playable film is put in the Library
   folder and _Scan all folders_ pressed: its clip is made with nothing else
   touched. Only `main.ts`'s listener can have started that run, so the wiring is
   now held. The scan's helper leaves `driveHandover.spec.ts` for
   `e2e/test-support/`, now that a second spec needs it. Check once that the spec
   fails with the listener's line taken out, then put it back. `npm run e2e` green.

### Group 4: the documents

9. **`docs:` the glossary and the release checklist.**
   - **Late reserve** (updated): it lives in `media/`, and the **Frame fill** and
     the **Clip sweep** reserve through it too, a clip as well as an image. Its
     relationship line follows.
   - **Ordered shutdown** (updated): stops the Clip sweep once the listener has
     closed. **Factory reset** (updated): takes the clips and their rows, stops the
     sweep before the erase, and asks for a running import or Sync again after its
     waits. **Component swap** (updated): made with the sweep stopped.
   - **Clip budget** (corrected): asked again at the next start, after a stop, or
     with another video.
   - The release checklist's _Play_ section gains _Moving backdrop_, on the
     installed app over the family's library. The switch is off at first. On, clips
     appear in the media folder little by little. A movie's page and a show's open
     on their stills and then move, with no seam at the loop; a Season page stays
     still. A film played meanwhile doesn't stutter: **on the parents' PC**, which
     the walk could not measure. An FFmpeg dropped onto Codecs while clips are being
     made installs with no refusal, and the clips go on. Off, the stills are back;
     on again, a clip already made plays with no wait for a new one.
10. **`docs:` step 74 is done.** The feature checklist's row and step 74 read ✅. The
    journal gains this round's entry: counts before and after, what each commit
    changed, what was kept, and that plan 72's question about the third copy is
    answered. The commit's body closes 888 and this plan's issue.

## Decision Document

- **The shared opening is private to `createPlayback`.** It needs the slot, the
  video's resolution and the measure, all of which are closed over there, and
  nobody else has a use for it.
- **One order of reasons changes, unseen.** A cut both aborted and too short now
  answers `aborted` where it answered `too-short`. The sweep forgets an aborted
  title either way, and no page or log shows a reason.
- **The yield needs no home, because Node has it.** That settles plan 72's question
  without a `lib/`, which CLAUDE.md rules out.
- **`Playback`, `ClipSweep`, `BackdropClipsRepository` and `DetailBackdropProps`
  keep their shapes.**
- **`main.ts` stays wiring only.** Its listener is proved from outside, by the walk,
  not by pulling it into a unit of its own.
- **Log 92 stands whole**: no answer of it is replaced.

## Testing Decisions

- A good test checks what is seen from outside: what a call answers, what was
  spawned and killed, what is on screen, which file exists. It does not check which
  helper did it.
- **Commits 1 to 4 change no claim in any suite.** Commits 5 to 7 change how suites
  are set up and read, never what they claim. The unit count, measured against
  16379, grows only by the two new helpers' own tests.
- Commit 8 adds one claim to a spec that exists. It keeps the switch's own claim,
  so both starts are walked.
- Prior art: `fixedSlot` and `idleClipSweep` for a server double with its own test;
  `stubImage` for commit 6; the 91 refactor's `playerPicture` for moving many suites
  onto one helper; `linkAndScan` for commit 8.
- A lone failure under load in a suite the journal names is rerun alone before it
  is believed. `libraryTree.spec.ts` is one of them: run the end-to-end tests on a
  quiet PC.

## Out of Scope

- **A shared flag route, flag save and Display row**: six copies each, the
  strongest candidate for a round of its own.
- **`libraryTree.spec.ts` failing under a heavy load**, in the journal since 896.
- **The other suites' fake components**, whose process is over at once. They don't
  need one that is ended by hand.
- **A clip deleted by hand made again, a drive plugged in later, a same-named
  replacement**: accepted by log 92 and the PRD.
- **Measuring on the parents' PC**, which is a release step here, not a commit.
- **The older em dashes** in files this initiative only touched.

## Further Notes

- **Commit 3 carries the only risk**, in its timing: a **Component swap** relies on
  a new run giving way for one turn. `routes.makingWay` holds it. If that suite
  needs an edit to pass, stop and report rather than edit the claim.
- If commit 5 makes a suite longer or harder to read, that suite keeps its own
  process, and the journal says which and why.
- This plan files nothing else.
