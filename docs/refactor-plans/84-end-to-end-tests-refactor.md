# Refactor plan: End-to-end tests, one TMDB origin with no test-shaped default, the harness's shared steps and media, one prerequisite list, the house's spelling, and the docs that close step 66

> Source initiative: `end-to-end-tests`, issue 784 (step 66).
> Shipped by issues 785 (the `userData` seam), 786 (the TMDB origin seam),
> 787 (the harness and the smoke), 788 (the Fake TMDB server and
> `resetRoundTrip`), 791 (the Factory reset bug `resetRoundTrip` found),
> 789 (the Playwright MCP) and 790 (the documents), `3d32f53e` to
> `787d3e5b`.
> Design log: `docs/design-logs/84-end-to-end-tests.md`.
> PRD: `docs/PRDs/84-end-to-end-tests.md` (784). Plan:
> `docs/PRDs/84-end-to-end-tests-plan.md`.
> This is the initiative's closing round. It ticks **End-to-end tests** and
> closes 784. Filed as issue 792.

## Problem Statement

`end-to-end-tests` shipped every phase of its plan. `npm run e2e` builds the
app and drives it through Playwright in the `start` shape, each spec in its
own **Spec sandbox**, TMDB answered by a loopback **Fake TMDB server** that
`FAMILYFLIX_TMDB_ORIGIN` points at. `browseAndPlay` and `resetRoundTrip`
pass; the second found a real bug (791). The Playwright MCP drives the
`electron:dev` window, and no console window opens when it starts.

Read against its siblings and the house's rules, the build left six things a
later session would trip over.

### 1. The TMDB origin has a default shaped for a test double

`TmdbClient.origin` is optional, its docblock says, because the server
suites' `fakeTmdb` "asks nothing". So `createEnrichment` reads
`client.origin ?? TMDB_OWN_ORIGIN`, and `candidatesFor`, `decisionFace` and
`tvDecisionFace` each default `posterBase` to `CANDIDATE_POSTER_BASE`, which
only `decisionFace`'s own suite relies on. That is four statements of "TMDB's
own unless told otherwise" where `TmdbClientOptions.origin` should be the
only one. It is also a seam pointed at the tests, the shape
`createApiRouter`'s docblock records the house removing from `media`.

### 2. The harness's FFmpeg writers live in the specs

`browseAndPlay` writes a playable H.264/AAC clip over the sandbox copy of Die
Hard's video, because the committed fixture is a 128-byte stub.
`resetRoundTrip` has its own `tinyJpeg`, the art its Fake TMDB server
answers. Both run the bundled FFmpeg through `execFile`, both are harness
concerns any later spec that plays or shows art will need, and neither has a
suite.

### 3. The specs repeat their steps

Both specs wait out the **Intro** the same way (_Opening FamilyFlix_ hidden,
_Your library is empty_ shown). `resetRoundTrip`'s `linkAndScan` is
`browseAndPlay`'s inline link-and-scan, written a second time. Its
`electronApp` parameter is typed `Parameters<typeof stubFolderDialog>[0]`
where `ElectronApplication` is meant. Now that a second spec needs them, they
move to `e2e/test-support/`, as a wire call moves up to `src/api/`.

### 4. The prerequisites are listed twice

`e2e/scripts/runE2e.mjs` refuses before building and `e2e/globalSetup.ts`
refuses a Playwright run started any other way. Each spells out the same two
paths (the Electron-ABI binding and the bundled FFmpeg), the same messages
and the same commands. A third prerequisite, or a renamed command, would have
to be remembered in both.

### 5. The house's spelling and a dead line

- **Nine new suite headers in four styles.** Phase 1's three read
  `// 84, End-to-end tests, Phase 1 (issue #785): …`, the house's form.
  Phase 2's three put an em dash after `84` and quote the phase's name
  (`Phase 2: "the TMDB origin seam" (issue #786).`). The two `e2e/` suites
  (`specSandbox`, `fakeTmdbServer`) read `// Issue #787: …`, and the reset
  suite's 791 block `// End-to-end tests (issue #791): …`.
- **The reset route's comment** (`createApiRouter`'s `POST /reset`) overruns
  80 columns on the line 791 edited, and keeps two em dashes in the same
  block.
- **`playwright.config.ts`'s `use: { trace: 'retain-on-failure' }`** is a
  no-op: Playwright's trace option covers the browser contexts it makes, and
  `_electron` is not one. The config's own docblock says `appTest` records
  the trace.

### 6. The documents

The build has **no journal entry**, and step 66 and its checklist row read
🚧.

### Considered and kept

- **`Artwork`'s `alt=""`.** The `<img>` sits in a Poster card button
  already named by its title, so an empty alt is the correct choice: a title
  alt would be announced twice. `resetRoundTrip`'s `expectArtLoaded` already
  explains why it finds the picture by tag.
- **`importer.flushSheets()`.** The **Library sheet** belongs to
  import-export, and the importer is that domain's face to the router; it
  already holds and releases the sheet. Injecting the sheet as a ninth
  positional `createApiRouter` argument would touch about 80 suites to
  say the same thing.
- **The cold `electron:dev` start.** A `chrome-error` page seen during 789's
  check was `loadRenderer`'s retry caught mid-way (it asks Vite again every
  500 ms), not a stuck window.

## Solution

`TmdbClient.origin` becomes required, so the default is stated once, in
`TmdbClientOptions`. `fakeTmdb` answers TMDB's own origin, `createEnrichment`
reads `client.origin` as it is, and every caller of the decision faces names
its poster base. The FFmpeg writers become one harness unit with a suite. The
Intro wait and the link-and-scan become harness units the specs share. The
prerequisites become one list both the runner and the global setup read. The
headers, the reset comment and the config read the house's way. The journal
records the build and the refactor, and step 66 is ticked.

Nothing the household sees changes. `npm run e2e` stays green after every
commit that touches `e2e/`.

## Commits

1. **`TmdbClient.origin` required.** The interface's `origin` loses its `?`
   and its "absent on a fake" docblock. `fakeTmdb` answers
   `TMDB_OWN_ORIGIN` (any other `TmdbClient` double in the suites does too),
   and its `TmdbMethod` exclusion stays. `createEnrichment` reads
   `client.origin` with no fallback. Full suite green.
2. **Every decision face names its poster base.** `candidatesFor`,
   `decisionFace` and `tvDecisionFace` take `posterBase` without a default;
   where a defaulted parameter now precedes it, that one loses its default
   too, or the two swap if the callers read better that way. `decisionFace`'s
   suite passes `candidatePosterBase(TMDB_OWN_ORIGIN)`.
   `CANDIDATE_POSTER_BASE` goes, since nothing shipping reads it.
3. **The reset comment rewrapped.** The `POST /reset` block is rewrapped to
   80 columns and its em dashes become commas, colons or parentheses. No
   code changes.
4. **The suite headers.** The six off-form headers read
   `// 84, End-to-end tests, Phase <n> (issue #<n>): …`, the 791 block
   `// 84, End-to-end tests, issue #791: …` (it was no phase of the plan).
   Prose after the colon is kept.
5. **The dead trace option.** `playwright.config.ts` drops `use.trace`.
   `npm run e2e` still keeps a failed spec's trace (break an assertion
   locally to see it, then restore).
6. **RED: the media writers' suite.** A Vitest suite under
   `e2e/test-support/` for one unit that writes, with the bundled FFmpeg, a
   playable clip at a given path (FFprobe-free check: the file starts with an
   MP4 `ftyp` box and is larger than the stub) and answers a tiny JPEG's
   bytes (starts `FF D8`, ends `FF D9`). `test:` commit.
7. **GREEN: the media writers.** The unit, its two functions moved out of
   the specs' bodies, each docblocked. The specs are unchanged yet.
8. **The specs call it.** `browseAndPlay` and `resetRoundTrip` import the
   unit; their local helpers go. `npm run e2e` green.
9. **The shared steps.** Two harness units, each proved by the specs that
   use it (as `stubFolderDialog` is): one waits out the **Intro** onto the
   **Fresh home**; one links folders through a stubbed _Browse…_, scans and
   finishes. `resetRoundTrip`'s `linkAndScan` and `browseAndPlay`'s inline
   steps go; the `electronApp` parameter is typed `ElectronApplication`.
   `npm run e2e` green.
10. **RED: one prerequisite list.** A suite for a unit that answers, for a
    repo root, the missing prerequisites with their message and command.
    `test:` commit.
11. **GREEN: one prerequisite list.** The unit is an `.mjs` module with a
    sibling `.d.mts`, so `runE2e.mjs` imports it as is and `globalSetup.ts`
    imports it typed (`allowJs` stays off). Both stop spelling the list.
    `npm run e2e` green, and with the FFmpeg renamed away it refuses before
    building, naming `npm run electron:ffmpeg`.
12. **The documents.** The dev journal gains _End-to-end tests, the build
    (issues 785 to 791)_ and _End-to-end tests, the refactor_, in the
    house's form (what shipped, the counts at both ends, what the refactor
    moved and what it kept). Step 66 and its checklist row tick ✅. The
    glossary gains the harness's new unit names if they coin a term. 784
    closes.

## Decision Document

- **The TMDB origin's default lives in one place**:
  `TmdbClientOptions.origin`. The `TmdbClient` interface always carries its
  origin; a double answers TMDB's own.
- **The decision faces have no default poster base.** The composition
  (`createEnrichment`) derives it once from the client's origin.
- **The harness gains three units** under `e2e/test-support/`, one folder
  each, no barrel: the media writers (with a suite), the Intro wait and the
  link-and-scan (proved by the specs). They import nothing of the app, as
  the rest of `e2e/` does not.
- **The prerequisites are one unit** under `e2e/`, an `.mjs` with a
  `.d.mts`, read by `runE2e.mjs` before it builds and by `globalSetup.ts`.
  The early check before building is kept: a missing binding should not
  cost a build.
- **Kept as they are:** `Artwork`'s `alt=""`, `importer.flushSheets()`, the
  committed 128-byte fixture, and the specs' TMDB wire builders (one spec
  uses them; they move when a second does).

## Testing Decisions

- A good test checks behaviour seen from outside: the media writers' files
  and bytes, the prerequisite list's answer for a root. It does not read
  source.
- Commits 1 to 5 are covered by the existing suites; the full suite and
  `tsc -b --force` are green after each.
- Commits 6 and 10 start RED as `test:` commits; 7 and 11 turn them green.
- Commits 7 to 11 change the harness, which the commit gate does not run.
  Each ends with `npm run e2e` green, run by hand.
- Prior art: `specSandbox.test.ts` and `fakeTmdbServer.test.ts` (node
  environment, real filesystem, real loopback); `fetchFfmpeg.test.ts` for a
  suite over a script's behaviour.

## Out of Scope

- Any new spec, CI job or Linux run of the suite.
- Changing `createApiRouter`'s arguments.
- A playable committed fixture.
- `Artwork`'s markup or any app behaviour.

## Further Notes

- Commits 1 and 2 touch shipping code. Their type is `refactor:`, and the
  `commit-msg` gate typechecks them as usual.
- If commit 2's parameter order turns out to ripple beyond
  `createEnrichment` and one suite, stop and report rather than widen it.
