# Plan: End-to-end tests

> Source PRD: https://github.com/carlos-rezai/FamilyFlix/issues/784

A Playwright suite drives the built Electron app in the `start` **Shell
mode**, the way the family uses it. Each **End-to-end spec** runs in its own
**Spec sandbox**, and TMDB is answered by a **Fake TMDB server** on the
loopback. Two specs come first: `browseAndPlay` and `resetRoundTrip`. The spec
is design log 84 and the PRD.

## Running the phases

**Phases 1 to 4 are AFK and run under `issue-loop`, in order. Phase 5 needs
the maintainer's live check of the MCP; phase 6 is the documents.** Log 84
settled every decision. The candidate-thumbnail question that came up in
planning is settled below (option (a)).

- The phases follow log 84's build order, except that its step 1 is split
  in two: the `userData` seam (phase 1) and the TMDB origin seam (phase 2).
  They are independent and each has its own RED test.
- **Phases 1 and 2 each start from their own RED test** (`tdd`). Phases 3
  and 4 start RED on their unit suites (`specSandbox`, `fakeTmdbServer`).
  Their specs cover shipped behaviour, so each lands green as a `test:`
  commit. Phase 5 is proved live; phase 6 by reading and a green suite.
- **Every existing test stays green after every phase.** The only exception
  is the `tmdbClient` suite, which phase 2 extends.
- The glossary's **End-to-end tests** section and the updated **Unpackaged
  run** were written in the grill-me. The checklist's step 66 row stays 🚧
  until the refactor.

## Architectural decisions

Durable decisions that apply across all phases:

- **Routes**: none new or changed. No route learns of the TMDB origin.
- **Schema**: no migration.
- **Environment** (read only by an Unpackaged run or the server; only tests
  set the two new ones):
  - `FAMILYFLIX_USER_DATA` (new): an Unpackaged run's `userData`. When it is
    unset or empty, `appData/FamilyFlix (dev)` is used, as today. The
    Installed app ignores it. The single-instance lock follows `userData`.
  - `FAMILYFLIX_TMDB_ORIGIN` (new): only an `http:` origin on `127.0.0.1`,
    `localhost` or `[::1]`, with a port and nothing after it. Unset or empty
    means TMDB's own hosts. Any other value throws at the server's start,
    and the shell's start dialog reports it.
  - The sandbox's database, media, slot and FFmpeg go through the variables
    the server already reads: `FAMILYFLIX_DB_PATH`, `FAMILYFLIX_MEDIA_PATH`,
    `FAMILYFLIX_COMPONENT_PATH`, `FAMILYFLIX_FFMPEG_PATH`. The start shape
    sets none of them, so the **Server process** inherits them.
- **Key models**:
  - **`userDataPath(mode, env, appData): string | null`** (shell, pure):
    answers `null` for Installed, which means Electron's own path. The
    shell's main calls `app.setPath` only when it answers a path.
  - **`TmdbOrigin`**: `{ api: string; image: string }`. `tmdbOrigin(value)`
    (Enrichment, pure) answers it. TMDB's own is
    `https://api.themoviedb.org` and
    `https://image.tmdb.org/t/p/original`; a loopback origin `o` gives `o`
    and `o/t/p/original`.
  - **`TmdbClientOptions.origin?`**, which defaults to TMDB's own, is used
    for every request, every art fetch and the reachability probe. **A
    Decision's candidate thumbnails** follow the same origin
    (`<origin>/t/p/w185` in place of the fixed `CANDIDATE_POSTER_BASE`).
    The renderer's CSP `img-src` is unchanged, so under a Fake TMDB server
    the thumbnails are blocked and draw broken. Nothing leaves the machine,
    and the shipping CSP is untouched.
  - **`FakeTmdbServer`**: `{ origin: string; calls: string[]; close():
Promise<void> }`, made with `node:http` on `127.0.0.1:0`. It answers
    scripted TMDB wire JSON and art bytes, `200` on `/3/configuration`, and
    TMDB's own `404` body for anything unscripted.
- **The harness**: a top-level `e2e/` beside `electron/`, one folder per
  unit, no barrel. It imports nothing of the app (`src/`, `server/src/`,
  `electron/`, their `test-support/` included). Playwright runs
  `e2e/specs/*.spec.ts`; Vitest runs `e2e/test-support/**/*.test.ts`.
  `tsconfig.e2e.json` is referenced from the root and is never one of
  `SHIPPING_PROJECTS`.
- **Playwright config**: one worker, nothing in parallel, `retries: 0`,
  120 s per spec, 15 s per `expect`, the trace kept on failure, output
  under `tmp/e2e/`. The app is launched with `args: ['.', '--mute-audio']`,
  `cwd` set to the repo, and `FAMILYFLIX_SHELL_PROD=1`.
- **Specs**: they find things by role, label and text (the prototype's
  copy), never by `data-testid`, and they wait on what is drawn, never on a
  timer. Folder picks are answered by replacing `dialog.showOpenDialog` in
  main's own process from the spec.
- **Debugging port**: `9222`, opened only by `buildElectron.mjs --watch`
  (`electron:dev`). `--start` and the packaged app open none.
- **Dependencies**: `@playwright/test` and `@playwright/mcp`, both dev-only.
  Their CLIs are called through `node` by path, never through `npx`.
- **What never changes**: app behaviour, the Vitest suites' doubles (the
  server suites keep `fakeTmdb`), the commit gate, the Release workflow and
  the Installed app's `userData`.

---

## Phase 1: The `userData` seam

**User stories**: 6, 37, 38, 39

### What to build

The RED first: the `userDataPath` suite. Installed answers `null` whatever
the environment says. Unpackaged answers `FAMILYFLIX_USER_DATA` when it is
set and not empty, and `appData/FamilyFlix (dev)` otherwise.

Then the wiring: the shell's main calls `app.setPath('userData', ...)` only
when the unit answers a path, before `shellPaths` reads it and before the
single-instance lock is asked for. `serverLaunch`'s docblock says that the
start shape sets no database, media or slot path, so the Server process
inherits them from the launching environment.

### Acceptance criteria

- [ ] `userDataPath`: Installed answers `null` with and without the
      variable; Unpackaged answers the variable's path, or the dev default
      when it is unset or empty.
- [ ] The shell's main sets `userData` only from the unit's answer; an
      `electron:dev` and an `electron:start` run with the variable unset
      keep `FamilyFlix (dev)`.
- [ ] `serverLaunch`'s docblock states the inheritance; its behaviour and
      suite are unchanged.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 2: The TMDB origin seam

**User stories**: 34, 35, 36, 40

### What to build

The RED first: the `tmdbOrigin` suite. Unset and empty give TMDB's own.
`127.0.0.1`, `localhost` and `[::1]` with a port are read, with art under
`/t/p/original`. `https:`, a remote host, no port, a path and a query each
throw.

Then the client: `TmdbClientOptions.origin` defaults to TMDB's own, and
every request, every art fetch and the reachability probe ask it. The fixed
origin and image-base constants become that default. A Decision's candidate
thumbnails are built from the same origin. The server's main reads
`FAMILYFLIX_TMDB_ORIGIN` once and hands `tmdbOrigin(...)` to the client, so
a bad value fails the server's start.

### Acceptance criteria

- [ ] `tmdbOrigin`: each accepted and refused shape from the PRD, as above.
- [ ] `tmdbClient`: a client given an origin asks it for a search, for art
      and for the probe; one given none asks TMDB's own.
- [ ] A Decision's candidates carry thumbnail URLs on the client's origin,
      `/t/p/w185`; with no origin they are unchanged.
- [ ] A refused `FAMILYFLIX_TMDB_ORIGIN` stops the server's start with a
      message naming the variable.
- [ ] The renderer's CSP is unchanged.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 3: The harness and the smoke

**User stories**: 1 to 24, 41, 42, 43

### What to build

The RED first: the `specSandbox` suite. Both fixture trees are copied in.
The launch environment names only paths inside the sandbox, plus the
bundled FFmpeg. A passing sandbox is removed; a failing one is kept and its
path reported. The committed fixtures are left untouched.

Then the harness: `@playwright/test`; the config; the global setup, which
refuses with the command to run (`npm run electron:native` or
`npm run electron:ffmpeg`) when the Electron-ABI binding or the bundled
FFmpeg is missing; `tsconfig.e2e.json`; Vitest's include; `npm run e2e`,
which builds the renderer and the shell once and then runs Playwright's CLI
through `node`, passing on arguments given after `--`; `launchApp`; and
`stubFolderDialog`.

Then the smoke, `browseAndPlay.spec.ts`. It links the copied movie fixture
as a Library folder, scans, sees both films on the home after the Intro
animation, opens Die Hard and plays it. The `<video>` must not be paused
and its `currentTime` must rise. Back then returns to the Movie page. No
TMDB is involved.

### Acceptance criteria

- [ ] `specSandbox`'s suite is green under `npm test`; no `e2e/specs/` file
      is picked up by Vitest, and no `e2e/test-support/` file by Playwright.
- [ ] `npm run e2e` with the binding or FFmpeg missing refuses before
      building and names the command to run.
- [ ] `npm run e2e` builds once and runs `browseAndPlay` green, silently,
      beside an open `electron:dev` window, leaving the repo's
      `familyflix.db` and `media/` untouched.
- [ ] `npm run e2e -- --grep play` runs that spec alone.
- [ ] A spec broken on purpose keeps its sandbox (path printed) and its
      trace under `tmp/e2e/`.
- [ ] `e2e/` typechecks under its own project; `SHIPPING_PROJECTS` is
      unchanged.
- [ ] No shipping file imports `e2e/`, and `e2e/` imports nothing of the app.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 4: The round trip

**User stories**: 25 to 33

### What to build

The RED first: the `fakeTmdbServer` suite. A scripted answer comes back as
the scripted JSON. An unscripted path answers TMDB's `404` body. Art bytes
come back byte for byte. `/3/configuration` answers `200`. `calls` lists the
paths asked, in order. `close` frees the port.

Then `resetRoundTrip.spec.ts`. It links the movie and series fixtures,
scans, types a 32-hex key in Settings → Network (accepted and reachable),
and Syncs against the Fake TMDB server, scripted so that Die Hard is
Confident and Tidewater has two matches. It settles Tidewater's Decision,
does a Factory reset, links the folders again and imports their sheets.
Every title must be back with its poster loaded (not the Default poster),
along with Tidewater's Season poster. `calls` must show the Sync went to the
fake. Nothing is read on disk; the files stay `routes.resetRoundTrip.test.ts`'s.

### Acceptance criteria

- [ ] `fakeTmdbServer`'s suite is green under `npm test`.
- [ ] `resetRoundTrip` passes under `npm run e2e`, `browseAndPlay` still
      passes, and the two run one after the other in one worker.
- [ ] The spec asserts only through the window and the fake's `calls`.
- [ ] The full suite and the typecheck (`--force`) are green.

---

## Phase 5: The Playwright MCP

**User stories**: 45, 46, 47

### What to build

`@playwright/mcp` as a devDependency. A checked-in `.mcp.json` registers it
as `node node_modules/@playwright/mcp/cli.js --cdp-endpoint
http://127.0.0.1:9222`. `buildElectron.mjs --watch` spawns Electron with
`--remote-debugging-port=9222`; `--start` and the packaged app do not.

### Acceptance criteria

- [ ] Under `electron:dev`, Claude reads the window's snapshot through the
      MCP and walks to a Movie page.
- [ ] Under `electron:start`, port 9222 is closed.
- [ ] No console window opens when the MCP starts.
- [ ] No spec uses the MCP.

---

## Phase 6: The documents

**User stories**: 44, 48

### What to build

CLAUDE.md's Layout gains `e2e/`, and its Tooling gains `npm run e2e` and the
MCP. The README's _Project Structure_ gains the new top-level folder and its
rules, and _Running from Source_ gains `npm run e2e`. The release checklist
gets "`npm run e2e` passes" before tagging. The docblocks of every unit
whose contract changed (`userDataPath`, `tmdbOrigin`, `TmdbClientOptions`,
`serverLaunch`, the candidate thumbnail base) are updated, and step 66's
checklist entry is rewritten to describe what shipped.

### Acceptance criteria

- [ ] CLAUDE.md, the README and the release checklist describe the suite,
      its command and the MCP, and say each later step names its own spec.
- [ ] Every changed unit's docblock describes its new behaviour.
- [ ] The checklist's step 66 entry describes the initiative and stays 🚧.
- [ ] The full suite and the typecheck (`--force`) are green.
