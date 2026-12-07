# 84: End-to-end tests

> **Initiative:** `end-to-end-tests`
> **PRD:** not yet written; step 66 of the build order
> **Handoff:** none; no screen changes

This log is the `grill-me` session for **End-to-end tests** (step 66), held
against the code as it stood on 2026-12-07 (`1d017e39`, v0.19.0). It is an
immutable snapshot of that moment. The session ran alone, and the maintainer
approved every recommendation in advance, asking that the codebase stay
consistent with its naming, code conventions, patterns and architecture. Its
input was step 66's checklist entry, whose bullets were already approved and
whose _To grill_ list this session answers: how the fake TMDB is injected,
which build the specs run against, Linux coverage, and CI.

## Background

What exists, read off the code:

- **No browser or app automation.** Vitest runs every suite (`vite.config.mts`
  includes `{src,server,tests}/**`, `.husky/**` and `electron/**`): the
  components under jsdom, the server through its real router, the shell's
  units with Electron's world injected. Nothing launches Electron, and step
  60's **Reset round trip** is proved by `routes.resetRoundTrip.test.ts`
  below the UI (log 78 Q11 left the Playwright spec to this step).
- **The shell's state.** `electron/main.ts` sets `userData` to
  `%APPDATA%\FamilyFlix (dev)` in every **Unpackaged run**; the single-instance
  lock is keyed on it. Under `electron:start` (**Shell mode** `start`)
  `serverLaunch` sets `PORT` (the **Shell port**, `41720`, falling back to an
  ephemeral one when taken), the renderer and the binding, but no database,
  media or slot path, so the repo's own `./familyflix.db` and `./media` are
  used. `fork` lays `launch.env` over `process.env`.
- **TMDB.** `createTmdbClient(fetch)` asks the fixed `TMDB_ORIGIN`
  (`https://api.themoviedb.org`) and `IMAGE_BASE`
  (`https://image.tmdb.org/t/p/original`). The server suites fake it in
  process with `server/src/test-support/fakeTmdb/`, a `TmdbClient` double
  built on `vi.fn`.
- **Native dialogs.** Every _Browse…_ goes through `dialog.showOpenDialog`
  in main, called at press time from an `ipcMain.handle`.
- **The fixtures.** The importer's `fixture/root/` (Die Hard, Amelie) and
  `seriesFixture/root/` (Tidewater, Harbor & Vine), each tree in the **Folder
  layout**, each with its sheet.
- **CI** is one workflow, `release.yml`, on `v*` tags only. **Shipping UI**
  carries no `data-testid`.

## Problem

Every flow the family uses is proved in pieces: the server's half by its
suites, the window's half by jsdom. Nothing proves a press in the real window
reaches the real server and comes back on screen, through the real shell.
Give FamilyFlix a Playwright suite that drives the built Electron app the way
the family does, in a sandbox that never touches the real library, with TMDB
answered locally.

## Questions and Answers

### Scope

1. **One initiative?** ✅ **One**, `end-to-end-tests`, step 66: two seams in
   shipping code (Q7, Q9), the harness, two specs, the Playwright MCP.
   ❌ Not changed: any app behaviour, the Vitest suites, the commit gate, the
   Release workflow.

### What runs

2. **Which shape of the app?** ✅ **The `start` Shell mode**, `electron:start`'s:
   `_electron.launch` from `@playwright/test` with `args: ['.', '--mute-audio']`,
   `cwd` the repo and `FAMILYFLIX_SHELL_PROD=1`, after `nx build` and one
   `buildElectron.mjs` build. The built renderer, the bundled `server.js` in
   its `utilityProcess`, the preload's bridges: everything the **Installed
   app** runs but the installer. `.` rather than `electron/dist/main.js`, so
   `app.getAppPath()` is the repo `shellPaths` expects. ❌ The packaged
   Installer or AppImage: a package per run takes minutes, and the **Package
   smoke** already proves the packaged shape by hand on both platforms.
   ❌ A browser over `npm run dev`: it misses the shell's half (the folder
   dialogs, the **Path bridge**, the **Shell handshake**, the **Ordered
   shutdown**).

3. **Which platforms, and CI?** ✅ **Windows, on the maintainer's machine**,
   by `npm run e2e`. Not in CI: the one workflow is the tag-only Release, and
   a Linux leg needs a display server and the Electron-ABI binding fetched; a
   later step can add a job. ❌ AppImage coverage: the Linux half of the
   Package smoke, on the Steam Deck, stays the Linux proof. Specs are written
   platform-neutral (paths by `join`, no drive letters), so a Linux run later
   needs no rewrite.

### Names

4. **What are the new things called?** ✅
   - **End-to-end spec**: a Playwright file in `e2e/specs/`, named for the
     flow it drives (`resetRoundTrip.spec.ts`).
   - **Spec sandbox**: one spec's own world, a fresh temporary directory
     holding its `userData`, database, **Managed media directory**,
     **Component slot** and a copy of the fixture **Library folders**.
   - **Fake TMDB server**: a loopback HTTP server answering TMDB's own wire
     JSON, and art bytes, from a script.
   - **TMDB origin**: where Enrichment asks, TMDB's own hosts unless the
     server is told a loopback origin.

   ❌ "e2e mode", "test harness" (as a term), "mock TMDB". ❌ A bare "fake
   TMDB": `fakeTmdb` is the server suites' in-process `TmdbClient` double;
   the new one is a server, and its name says so.

### Layout

5. **Where does it live?** ✅ **A top-level `e2e/`**, beside `electron/`, all
   test code:

   ```
   e2e/
     playwright.config.ts
     globalSetup.ts
     specs/          browseAndPlay.spec.ts, resetRoundTrip.spec.ts
     test-support/   specSandbox/ launchApp/ fakeTmdbServer/ stubFolderDialog/
   ```

   One folder per unit, companions co-located, no barrel. Playwright runs
   `e2e/specs/*.spec.ts`; Vitest runs `e2e/test-support/**/*.test.ts` (its
   `include` gains that pattern and no other), so `.test.ts` stays Vitest's,
   `.spec.ts` is Playwright's, and neither runner picks up the other's file.
   `tsconfig.e2e.json` (types `node`), referenced from `tsconfig.json`, never
   one of `SHIPPING_PROJECTS`. ❌ Specs under `src/` or `electron/`: Vitest's
   include reaches both.

6. **What may a spec import?** ✅ **Nothing of the app**: no `src/`, no
   `server/src/`, no `electron/`. A spec knows FamilyFlix through its window,
   the environment it is launched with and its Spec sandbox's files. The
   fixtures are copied by path from the importer's `fixture/root/` and
   `seriesFixture/root/`. ❌ Reusing `server/src/test-support/`: `fakeTmdb`
   and `sandboxRoot` import `vitest`, and a black box that imports the box's
   types proves less about the box.

### The seams

7. **Where does the app keep its state?** ✅ **`FAMILYFLIX_USER_DATA`**, read
   by a new pure unit in `electron/userDataPath/`:
   `userDataPath(mode, env, appData): string | null`. Installed, `null`:
   Electron's own, which no environment variable moves. Unpackaged,
   `env.FAMILYFLIX_USER_DATA` when set and not empty, else
   `join(appData, 'FamilyFlix (dev)')` as today. `main.ts` calls
   `app.setPath('userData', ...)` when it answers a path. The single-instance
   lock follows `userData`, so a spec's app runs beside an open
   `electron:dev` window. ❌ Chromium's `--user-data-dir`: main's `setPath`
   overrides it. ❌ A fourth Shell mode `e2e`: the start shape is exactly
   what is wanted, only where it keeps its state differs, and a mode would
   fork every unit that switches on it.

8. **The database, media and slot?** ✅ **Through the environment already
   read.** The Spec sandbox sets `FAMILYFLIX_DB_PATH`,
   `FAMILYFLIX_MEDIA_PATH` and `FAMILYFLIX_COMPONENT_PATH` in the launch env;
   the start shape's `serverLaunch` sets none of them, and `fork` lays
   `launch.env` over `process.env`, so the **Server process** inherits them.
   No code change; `serverLaunch`'s docblock says it aloud. It also sets
   `FAMILYFLIX_FFMPEG_PATH` at `electron/.ffmpeg`'s binary, so a spec plays
   through the **Default component** the Installer carries, not whatever
   FFmpeg is on `PATH`. ❌ Deriving the three from `FAMILYFLIX_USER_DATA` in
   `shellPaths`: a second rule for where an Unpackaged run keeps its library,
   for one caller.

9. **How is TMDB faked?** ✅ **`FAMILYFLIX_TMDB_ORIGIN`**, read once by
   `server/src/main.ts` through a new pure unit in
   `server/src/enrichment/tmdbOrigin/`:

   ```ts
   /** Where the **TMDB client** asks: the API's origin and the art's base. */
   export interface TmdbOrigin {
     api: string;
     image: string;
   }
   /** TMDB's own hosts, unless `value` names a loopback `http:` origin. */
   export function tmdbOrigin(value: string | undefined): TmdbOrigin;
   ```

   Unset or empty: TMDB's own (`https://api.themoviedb.org`,
   `https://image.tmdb.org/t/p/original`). An `http:` origin on `127.0.0.1`,
   `localhost` or `[::1]`, with a port and nothing after it: that origin for
   both, art under `/t/p/original`. Anything else throws, a startup failure
   the shell's start dialog reports. `TmdbClientOptions` gains
   `origin?: TmdbOrigin`, defaulting to TMDB's own, used by every request,
   art and the reachability probe. Enrichment stays the only network client,
   and the override can point it only at this machine, so no build reaches
   further than today. ❌ Any origin allowed: a variable that sends the key
   elsewhere. ❌ A fake `fetch` inside the server: the bundled server has no
   test seam, and an HTTP fake proves the real client's parsing too.
   ❌ Electron's `session` request interception: the server's `fetch` is
   Node's, not Chromium's.

10. **The Fake TMDB server?** ✅ `e2e/test-support/fakeTmdbServer/`:
    `fakeTmdbServer(script): Promise<FakeTmdbServer>`, where
    `FakeTmdbServer` is `{ origin: string; calls: string[]; close(): Promise<void> }`,
    `node:http` on `127.0.0.1:0`. The script holds TMDB's own wire JSON:
    movie and TV searches by query, details by id, a season by show and
    number, `/images` answers by path, and art bytes by file path.
    `/3/configuration` answers `200` (reachable, the key accepted); anything
    unscripted answers TMDB's own `404` body. `calls` lists the paths asked,
    so a spec can say a run went to it. The key is any 32-hex string, typed
    in Settings → Network as the family would.

### Native dialogs

11. **How does a spec answer a folder pick?** ✅ **`stubFolderDialog(app, paths)`**:
    `app.evaluate(({ dialog }, picked) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: picked }); }, paths)`
    in main's own process, before the _Browse…_ press. Main's handlers call
    `dialog.showOpenDialog` at press time, so the stub is what they find. No
    shell code learns of tests. ❌ A test-only IPC channel or env flag in
    `main.ts`. The Movie form's file inputs take `setInputFiles` when a later
    spec needs them.

### The specs

12. **Which specs first?** ✅ **Two.**
    - `browseAndPlay.spec.ts`, the thinnest: link the copied movie fixture as
      a Library folder, scan, both films on the home, open Die Hard, play,
      the `<video>` plays (`paused` false, `currentTime` rising), Back to the
      Movie page. No TMDB.
    - `resetRoundTrip.spec.ts`, step 60 through the window: link the movie
      and series fixtures, scan, key in, Sync against the Fake TMDB server
      (Die Hard Confident, Tidewater two matches), settle Tidewater's
      **Decision**, Factory reset, link the folders again and import their
      sheets; every title is back with its poster (a loaded image, not the
      **Default poster**) and Tidewater's **Season poster**.

    ❌ More flows now (Add, Export, Codecs): each later step names its own
    spec, the way it names its own suites.

13. **How does a spec find things?** ✅ **By role, label and text**
    (`getByRole`, `getByLabel`, `getByText`), the prototype's copy, as the
    family reads the screen. No `data-testid`: shipping UI carries none, and
    a test-only attribute is shipping code learning of tests. A spec waits on
    what is drawn (`await expect(...).toBeVisible()`), never on a timer; the
    **Intro animation** plays out on every launch, and the first assertion
    waits for the home behind it.

14. **What does a spec read on disk?** ✅ **Nothing it can read in the
    window.** The round trip's art is asserted on screen; the files in the
    **Title folders** stay `routes.resetRoundTrip.test.ts`'s claim. ❌ Both:
    two suites holding one claim drift apart.

### Running

15. **How does it run?** ✅ **`npm run e2e`**: `nx build`, one
    `buildElectron.mjs` build, then Playwright's CLI by path
    (`node node_modules/@playwright/test/cli.js test --config e2e/playwright.config.ts`),
    never `npx`; arguments after `--` reach Playwright
    (`npm run e2e -- --grep round`). `globalSetup.ts` refuses, naming the
    command to run, when `electron/.native`'s binding or `electron/.ffmpeg`'s
    binary is missing. The config:
    - one worker, nothing in parallel: one machine, one window at a time;
    - `retries: 0`: a flake is fixed, not retried;
    - `timeout` 120 s a spec, `expect` 15 s;
    - the trace kept on failure, output under `tmp/e2e/` (`.gitignore`
      already holds `tmp`);
    - `--mute-audio`, so the **Welcome tune** and the player stay silent.

    A Spec sandbox lives under the OS's temporary directory, removed when its
    spec passes and kept, its path printed, when it fails.

16. **The commit gate?** ✅ **Outside it**, as the checklist approved: it
    builds and launches the app. The release checklist gains a step before
    tagging: `npm run e2e` passes. A spec's commit is `test:` and green on
    arrival, since it covers shipped behaviour; the seams (Q7, Q9) go through
    `tdd` and `build` as ever.

### Playwright MCP

17. **How does Claude drive the app?** ✅ `@playwright/mcp` a devDependency,
    registered in a checked-in `.mcp.json` as
    `node node_modules/@playwright/mcp/cli.js --cdp-endpoint http://127.0.0.1:9222`;
    `buildElectron.mjs --watch` (`electron:dev` alone) spawns Electron with
    `--remote-debugging-port=9222`. Claude explores a flow in the running dev
    window, then writes its spec; the MCP asserts nothing and no spec uses
    it. The dev window is the repo's own library, so an exploration that
    writes writes there, as a hand-driven `electron:dev` does. ❌ A debugging
    port under `start` or installed: an open port on the family's app.

### Proof and documents

18. **What proves the harness?** ✅ Vitest suites beside each unit:
    `userDataPath.test.ts` (installed `null` whatever the env; unpackaged the
    env's path, or the dev default when unset or empty); `tmdbOrigin.test.ts`
    (unset and empty give TMDB's own; `127.0.0.1`, `localhost` and `[::1]`
    with a port read; `https:`, a remote host, a path or a query throw);
    `tmdbClient`'s suite asking a given origin for a search, art and the
    probe; `fakeTmdbServer.test.ts` (a scripted answer, the `404`, art bytes,
    the calls listed); `specSandbox.test.ts` (the fixtures copied, the env
    naming only sandbox paths, removed on pass, kept on fail). `launchApp`
    and `stubFolderDialog` need Electron and are proved by the specs that use
    them.

19. **Which documents change?** ✅ This log; the checklist (step 66 to one
    line and this link, its row 🚧); the glossary (an **End-to-end tests**
    section, **Unpackaged run** updated). At build: CLAUDE.md's Layout
    (`e2e/`) and Tooling (`npm run e2e`, the MCP), the README's _Project
    Structure_ (a new top-level folder) and _Running from Source_, the
    release checklist's step. No prototype: no screen changes. Ticked ✅ only
    after the refactor.

## Design

### Chosen and rejected

- ✅ Playwright over the `start` shape; ❌ the packaged build; ❌ a browser
  over Vite.
- ✅ One Spec sandbox per spec through `FAMILYFLIX_USER_DATA` and the
  server's existing paths; ❌ a fourth Shell mode; ❌ `--user-data-dir`.
- ✅ A Fake TMDB server behind a loopback-only `FAMILYFLIX_TMDB_ORIGIN`;
  ❌ any origin; ❌ an in-process fake; ❌ Chromium interception.
- ✅ The folder dialog stubbed in main from the spec; ❌ a test hook in main.
- ✅ Role, label and text; ❌ `data-testid`.
- ✅ Windows, by hand, before a release; ❌ CI and the AppImage for now.

### The units

| Unit                     | Where                                                               | Change                                               |
| ------------------------ | ------------------------------------------------------------------- | ---------------------------------------------------- |
| `userDataPath` (new)     | `electron/userDataPath/`                                            | `FAMILYFLIX_USER_DATA`, unpackaged only              |
| `main.ts`                | `electron/`                                                         | `setPath` from `userDataPath`                        |
| `serverLaunch`           | `electron/serverLaunch/`                                            | docblock: the start shape inherits the paths         |
| `buildElectron.mjs`      | `electron/scripts/`                                                 | `--watch` opens the CDP port `9222`                  |
| `tmdbOrigin` (new)       | `server/src/enrichment/tmdbOrigin/`                                 | `FAMILYFLIX_TMDB_ORIGIN`, loopback only              |
| `createTmdbClient`       | `server/src/enrichment/tmdbClient/`                                 | `origin?: TmdbOrigin`                                |
| `main.ts`                | `server/src/`                                                       | hands the client `tmdbOrigin(env)`                   |
| `specSandbox` (new)      | `e2e/test-support/specSandbox/`                                     | the temp world, its env, its cleanup                 |
| `launchApp` (new)        | `e2e/test-support/launchApp/`                                       | `_electron.launch` over a sandbox                    |
| `fakeTmdbServer` (new)   | `e2e/test-support/fakeTmdbServer/`                                  | TMDB's wire, scripted, on the loopback               |
| `stubFolderDialog` (new) | `e2e/test-support/stubFolderDialog/`                                | answers the next _Browse…_                           |
| specs (new)              | `e2e/specs/`                                                        | `browseAndPlay`, `resetRoundTrip`                    |
| config (new)             | `e2e/playwright.config.ts`, `globalSetup.ts`                        | one worker, no retries, `tmp/e2e/`                   |
| tooling                  | `package.json`, `tsconfig.e2e.json`, `vite.config.mts`, `.mcp.json` | `e2e` script, the project, Vitest's include, the MCP |

```mermaid
flowchart LR
  SPEC["e2e/specs/*.spec.ts"] --> SANDBOX["specSandbox: temp userData, db, media, slot, fixtures"]
  SPEC --> FAKE["fakeTmdbServer on 127.0.0.1"]
  SPEC --> LAUNCH["launchApp: _electron.launch, start shape"]
  LAUNCH --> MAIN["electron/main.ts: userDataPath"]
  MAIN --> SERVER["server.js: tmdbOrigin"]
  SERVER -->|FAMILYFLIX_TMDB_ORIGIN| FAKE
  SPEC -->|stubFolderDialog| MAIN
  SPEC -->|getByRole, getByText| WINDOW["the one window"]
```

## Implementation Plan

1. **The seams.** `userDataPath` and its wiring in `electron/main.ts`;
   `tmdbOrigin`, the client's `origin` and its wiring in `server/src/main.ts`;
   `serverLaunch`'s docblock. Unit suites only; no Playwright yet.
2. **The harness and the smoke.** `@playwright/test`, the config and global
   setup, `tsconfig.e2e.json`, Vitest's include, `npm run e2e`,
   `specSandbox`, `launchApp`, `stubFolderDialog`, and
   `browseAndPlay.spec.ts`: a linked film plays in the real window.
3. **The round trip.** `fakeTmdbServer` and `resetRoundTrip.spec.ts`.
4. **The Playwright MCP.** `@playwright/mcp`, `.mcp.json`, the CDP port under
   `electron:dev`.
5. **Docs.** CLAUDE.md, the README, the release checklist and the glossary's
   follow-ups per Q19.

## Trade-offs

- **Easier:** a flow is proved where the family meets it, through the real
  shell, server and FFmpeg; a later step names its spec as it names its
  suites; Claude can explore a flow live before writing it down.
- **Harder:** `npm run e2e` takes minutes (a build, then a launch per spec),
  so it runs before a release, not on every commit; copy changes now break a
  spec as well as a component test; two environment variables are read that
  only tests set.
- **Out of scope:** CI, the AppImage and the Installer under Playwright, any
  flow beyond the two specs, visual snapshots, the Movie form's file picks,
  a `data-testid` anywhere.
