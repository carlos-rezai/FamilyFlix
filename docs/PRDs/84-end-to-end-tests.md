> **Initiative:** `end-to-end-tests`
> **Issue:** #784 (the PRD, step 66)
> **Design log:** `docs/design-logs/84-end-to-end-tests.md`
> **Handoff:** none; no screen changes.
> **Build order:** step 66, **End-to-end tests**. No migration; two new devDependencies (`@playwright/test`, `@playwright/mcp`); two new environment variables only tests set.

## Problem Statement

Every flow the family uses is proved in pieces. The server's half is proved by its suites through the real router; the window's half by jsdom; the shell's units with Electron's world injected. Nothing launches Electron. Nothing proves that a press in the real window reaches the real server, through the real shell, and comes back on screen. Step 60's **Reset round trip** is proved below the UI only (log 78 Q11 left its Playwright spec to this step).

The maintainer finds out a flow broke between the halves by walking it by hand before a release, on the family's own library.

## Solution

**A Playwright suite that drives the built Electron app the way the family does, each spec in a sandbox that never touches the real library, with TMDB answered on the loopback.**

- **`npm run e2e`** builds the renderer and the shell once, then runs every **End-to-end spec** against the `start` **Shell mode**: the built renderer, the bundled server in its `utilityProcess`, the preload's bridges, everything the **Installed app** runs but the installer.
- **A Spec sandbox per spec**: its own temporary `userData`, database, **Managed media directory**, **Component slot** and a copy of the fixture **Library folders**. The repo's own library and an open `electron:dev` window are never touched. Removed when the spec passes, kept with its path printed when it fails.
- **A Fake TMDB server** on `127.0.0.1` answers TMDB's own wire JSON and art bytes from a script; the app is pointed at it by `FAMILYFLIX_TMDB_ORIGIN`, which accepts only a loopback origin.
- **Folder picks** are answered by stubbing `dialog.showOpenDialog` in main's own process from the spec; no shell code learns of tests.
- **Two specs first**: `browseAndPlay` (link, scan, open, play, back) and `resetRoundTrip` (step 60 through the window).
- **Windows, by hand, before a release**: outside the commit gate and CI; the release checklist gains the step.
- **Claude can explore a flow live** in the `electron:dev` window through the Playwright MCP over a CDP port, then write its spec.

## User Stories

1. As the maintainer, I want one command, `npm run e2e`, to build the app and run every End-to-end spec, so that proving the flows before a release is one step.
2. As the maintainer, I want arguments after `--` passed to Playwright (`npm run e2e -- --grep round`), so that I can run one spec while working on it.
3. As the maintainer, I want the specs to run the `start` Shell mode, so that what they prove is what the Installed app runs, the installer aside.
4. As the maintainer, I want the specs to drive the real shell, so that the folder dialogs, the **Path bridge**, the **Shell handshake** and the **Ordered shutdown** are inside what is proved.
5. As the maintainer, I want each spec to run in its own Spec sandbox, so that no spec reads or writes my repo's `familyflix.db` or `media/`.
6. As the maintainer, I want a spec's app to keep its `userData` in its sandbox, so that it runs beside an open `electron:dev` window without the single-instance lock refusing it.
7. As the maintainer, I want the sandbox to hold a fresh copy of the fixture Library folders, so that a spec that links, fills or rewrites a sheet never changes the committed fixtures.
8. As the maintainer, I want a passing spec's sandbox removed, so that runs don't fill my temporary directory.
9. As the maintainer, I want a failing spec's sandbox kept and its path printed, so that I can open its database, logs and folders to see what went wrong.
10. As the maintainer, I want a failing spec's Playwright trace kept under `tmp/e2e/`, so that I can step through what the window showed.
11. As the maintainer, I want a spec to play through the **Default component** the Installer carries, so that playback is proved with the FFmpeg the family runs, not whatever is on `PATH`.
12. As the maintainer, I want `npm run e2e` to refuse up front, naming the command to run, when the Electron-ABI SQLite binding or the bundled FFmpeg is missing, so that I don't wait for a build to learn it.
13. As the maintainer, I want the app launched with `--mute-audio`, so that the **Welcome tune** and the player stay silent while specs run.
14. As the maintainer, I want specs to run one at a time in one worker, so that one machine shows one window at a time.
15. As the maintainer, I want no retries, so that a flaky spec is fixed rather than hidden.
16. As the maintainer, I want a spec to wait on what is drawn, never on a timer, so that it is as fast as the app and doesn't flake on a slow machine.
17. As the maintainer, I want the first assertion to wait out the **Intro animation**, so that every launch reaches the home the way the family's does.
18. As the maintainer, I want specs to find things by role, label and text, the prototype's copy, so that they read the screen as the family does and shipping UI needs no `data-testid`.
19. As the maintainer, I want a spec to import nothing of the app, so that it proves the box from outside and never shares the box's assumptions.
20. As the maintainer, I want a spec to answer a _Browse…_ with a path I choose, so that a folder pick runs without a person at the native dialog.
21. As the maintainer, I want the folder-pick stub to live in the spec, set in main's own process before the press, so that no test hook ships in `main.ts`.
22. As the maintainer, I want `browseAndPlay` to link the movie fixture, scan, see both films on the home, open Die Hard, play it and come back to its Movie page, so that the thinnest whole flow is proved.
23. As the maintainer, I want `browseAndPlay` to prove the `<video>` actually plays (not paused, its time rising), so that "the player opened" is not mistaken for "the film plays".
24. As the maintainer, I want `browseAndPlay` to need no TMDB, so that the smoke proves the app with nothing faked but the dialog.
25. As the maintainer, I want `resetRoundTrip` to link the movie and series fixtures, scan, key in, and Sync against the Fake TMDB server, so that Enrichment is proved through the window.
26. As the maintainer, I want the round trip's Sync to meet a Confident Die Hard and a Tidewater with two matches, so that both an automatic match and a **Decision** are exercised.
27. As the maintainer, I want the spec to settle Tidewater's Decision, Factory reset, link the folders again and import their sheets, so that step 60's promise is proved where the family meets it.
28. As the maintainer, I want every title back after the round trip with its poster loaded (not the **Default poster**) and Tidewater's **Season poster**, so that the reset is proved to lose nothing a sheet and a Library folder hold.
29. As the maintainer, I want the round trip's files on disk left to `routes.resetRoundTrip.test.ts`, so that one claim lives in one suite.
30. As the maintainer, I want the Fake TMDB server to list the paths it was asked, so that a spec can say a Sync went to it and not to TMDB.
31. As the maintainer, I want any path the script doesn't hold to answer TMDB's own `404` body, so that an unscripted ask fails the way TMDB would.
32. As the maintainer, I want `/3/configuration` to answer `200`, so that the key typed in Settings → Network reads as accepted and reachable.
33. As the maintainer, I want to type any 32-hex key in Settings → Network, as the family would, so that the key's path through the UI is proved.
34. As the household, I want `FAMILYFLIX_TMDB_ORIGIN` to accept only an `http:` origin on `127.0.0.1`, `localhost` or `[::1]`, so that no variable can send our TMDB key anywhere but this machine.
35. As the household, I want an origin with a path, a query, `https:` or a remote host to refuse the server's start, reported by the shell's start dialog, so that a mistyped value never silently reaches the network.
36. As the household, I want TMDB's own hosts whenever the variable is unset or empty, so that the app we run is unchanged.
37. As the household, I want the Installed app's `userData` never moved by any environment variable, so that our library can't be pointed elsewhere by accident.
38. As the maintainer, I want an Unpackaged run to keep `FamilyFlix (dev)` as its `userData` when `FAMILYFLIX_USER_DATA` is unset or empty, so that `electron:dev` and `electron:start` behave as today.
39. As the maintainer, I want the sandbox's database, media and slot passed through the variables the server already reads, so that no second rule for where an Unpackaged run keeps its library is born.
40. As the maintainer, I want the art, every request and the reachability probe all to ask the same TMDB origin, so that a faked run never mixes the fake with the real.
41. As the maintainer, I want Vitest to run `e2e/test-support/**/*.test.ts` and Playwright to run `e2e/specs/*.spec.ts`, so that neither runner picks up the other's file.
42. As the maintainer, I want `e2e/` typechecked by its own project and never counted among the shipping projects, so that a `test:` commit's gate is unchanged.
43. As the maintainer, I want specs written platform-neutral (paths by `join`, no drive letters), so that a Linux run later needs no rewrite.
44. As the maintainer, I want the release checklist to say `npm run e2e` passes before tagging, so that the suite actually runs before the family gets a build.
45. As the maintainer, I want Claude to drive the running `electron:dev` window through the Playwright MCP, so that a flow is explored live before its spec is written.
46. As the household, I want the debugging port opened only under `electron:dev`, never under `start` or installed, so that the family's app has no open port.
47. As the maintainer, I want the MCP to be called through `node` by path, never `npx`, so that no focus-stealing console opens.
48. As a later step's author, I want each step to name its own spec, as it names its own suites, so that coverage grows with the features.

## Implementation Decisions

### The seams (shipping code)

- **`userDataPath(mode, env, appData): string | null`** (new pure unit, shell): Installed answers `null` (Electron's own, which no variable moves). Unpackaged answers `env.FAMILYFLIX_USER_DATA` when set and not empty, else `join(appData, 'FamilyFlix (dev)')`. The shell's main calls `app.setPath('userData', ...)` only when it answers a path. The single-instance lock follows `userData`.
- **`tmdbOrigin(value: string | undefined): TmdbOrigin`** (new pure unit, Enrichment), `TmdbOrigin` being `{ api: string; image: string }`. Unset or empty: TMDB's own (`https://api.themoviedb.org`, `https://image.tmdb.org/t/p/original`). An `http:` origin on `127.0.0.1`, `localhost` or `[::1]`, with a port and nothing after it: that origin for `api`, the same origin plus `/t/p/original` for `image`. Anything else throws, a startup failure the shell's start dialog already reports.
- **`TmdbClientOptions.origin?: TmdbOrigin`**, defaulting to TMDB's own, used by every request, every art fetch and the reachability probe. The fixed origin and image-base constants become that default.
- **The server's main** reads `FAMILYFLIX_TMDB_ORIGIN` once and hands `tmdbOrigin(...)` to the client. No route learns of it; Enrichment stays the only network client and can be pointed only at this machine.
- **`serverLaunch`**: no behaviour change; its docblock says aloud that the start shape sets no database, media or slot path, so the Server process inherits them from the launching environment (`fork` lays `launch.env` over `process.env`).
- **`buildElectron.mjs --watch`** (`electron:dev` alone) spawns Electron with `--remote-debugging-port=9222`. `--start` and the packaged app open no port.
- Rejected: a fourth Shell mode `e2e`; Chromium's `--user-data-dir` (main's `setPath` overrides it); deriving db/media/slot from `FAMILYFLIX_USER_DATA`; any origin allowed; a fake `fetch` inside the server; Electron `session` interception (the server's `fetch` is Node's); a test-only IPC channel or env flag in main; `data-testid`.

### The harness (`e2e/`, test code only)

A new top-level `e2e/` beside `electron/`, one folder per unit, companions co-located, no barrel. It imports nothing of the app (`src/`, `server/src/`, `electron/`), not even `server/src/test-support/` (its doubles import `vitest`).

- **`specSandbox()`** (deep module): creates a fresh directory under the OS's temporary directory; copies the importer's movie and series fixture trees in by path; answers the sandbox's paths (its Library folders by name) and the launch environment, naming only sandbox paths: `FAMILYFLIX_USER_DATA`, `FAMILYFLIX_DB_PATH`, `FAMILYFLIX_MEDIA_PATH`, `FAMILYFLIX_COMPONENT_PATH`, and `FAMILYFLIX_FFMPEG_PATH` at the bundled FFmpeg's binary; and a cleanup that removes it on pass and keeps it, printing its path, on fail.
- **`fakeTmdbServer(script): Promise<FakeTmdbServer>`** (deep module), `FakeTmdbServer` being `{ origin: string; calls: string[]; close(): Promise<void> }`, `node:http` on `127.0.0.1:0`. The script holds TMDB's own wire JSON: movie and TV searches by query, details by id, a season by show and number, `/images` answers by path, and art bytes by file path. `/3/configuration` answers `200`; anything unscripted answers TMDB's own `404` body. `calls` lists the paths asked.
- **`launchApp(sandbox, options?)`**: `_electron.launch` from `@playwright/test` with `args: ['.', '--mute-audio']`, `cwd` the repo (so `app.getAppPath()` is what `shellPaths` expects), `FAMILYFLIX_SHELL_PROD=1`, the sandbox's environment and, when given, `FAMILYFLIX_TMDB_ORIGIN` at a Fake TMDB server's origin. Answers the app and its one window.
- **`stubFolderDialog(app, paths)`**: replaces `dialog.showOpenDialog` in main's process with one answering `{ canceled: false, filePaths: paths }`, before the _Browse…_ press. Main's handlers call it at press time, so the stub is what they find.
- **`playwright.config.ts`**: `e2e/specs/*.spec.ts`; one worker, nothing parallel; `retries: 0`; `timeout` 120 s a spec, `expect` 15 s; trace kept on failure; output under `tmp/e2e/`.
- **`globalSetup.ts`**: refuses, naming the command to run, when the Electron-ABI binding (`electron/.native`) or the bundled FFmpeg (`electron/.ffmpeg`) is missing.

### The specs

- **`browseAndPlay.spec.ts`**: link the copied movie fixture as a Library folder, scan, both films on the home, open Die Hard, play, the `<video>` plays (`paused` false, `currentTime` rising), Back to the Movie page. No TMDB.
- **`resetRoundTrip.spec.ts`**: link the movie and series fixtures, scan, type a key in Settings → Network, Sync against the Fake TMDB server (Die Hard Confident, Tidewater two matches), settle Tidewater's Decision, Factory reset, link the folders again and import their sheets; every title back with its poster loaded (not the Default poster) and Tidewater's Season poster. Nothing read on disk.
- Every spec finds things by role, label and text, and waits on what is drawn.

### Tooling

- **`npm run e2e`**: `nx build`, one `buildElectron.mjs` build, then Playwright's CLI by path through `node` (never `npx`), arguments after `--` passed on.
- **`tsconfig.e2e.json`** (types `node`), referenced from the root `tsconfig.json`, never one of `SHIPPING_PROJECTS`.
- **Vitest's `include`** gains `e2e/test-support/**/*.test.ts` and nothing else under `e2e/`.
- **`.mcp.json`** (checked in) registers `@playwright/mcp` as `node node_modules/@playwright/mcp/cli.js --cdp-endpoint http://127.0.0.1:9222`. The MCP asserts nothing and no spec uses it; an exploration in the dev window writes to the repo's own library, as a hand-driven `electron:dev` does.
- **Outside the commit gate and CI**: it builds and launches the app. A spec's commit is `test:` and green on arrival (it covers shipped behaviour); the seams go through `tdd` and `build` as ever.

### Documents

- **Already done (log 84):** the glossary's **End-to-end tests** section and the updated **Unpackaged run**; the checklist's step 66 marked 🚧.
- **At build:** CLAUDE.md's Layout (`e2e/`) and Tooling (`npm run e2e`, the MCP); the README's _Project Structure_ (a new top-level folder and its rules) and _Running from Source_; the release checklist's step before tagging; docblocks of every unit whose contract changes.
- **The checklist:** step 66 ticked ✅ only after the refactor.

## Testing Decisions

- **What a good test proves.** Behaviour through a unit's public interface: what a pure function answers for an input, what a client asks for over the wire, what a server answers to a request, what lands on disk. No test asserts on a unit's internals. A spec proves a flow through the window only, never through the app's code or its files.
- **`userDataPath.test.ts`** (new): Installed answers `null` whatever the environment; Unpackaged answers the variable's path, or the dev default when it is unset or empty. Prior art: the shell's other pure units (`shellPaths`, `serverLaunch`).
- **`tmdbOrigin.test.ts`** (new): unset and empty give TMDB's own; `127.0.0.1`, `localhost` and `[::1]` with a port read, art under `/t/p/original`; `https:`, a remote host, no port, a path and a query throw.
- **`tmdbClient`'s suite**: a client given an origin asks it for a search, for art and for the reachability probe; one given none asks TMDB's own. Prior art: the existing `tmdbClient` suite over a fake `fetch`.
- **`fakeTmdbServer.test.ts`** (new): a scripted answer comes back as scripted JSON; an unscripted path answers TMDB's `404` body; art bytes come back byte for byte; `/3/configuration` answers `200`; `calls` lists the paths asked in order; `close` frees the port.
- **`specSandbox.test.ts`** (new): both fixture trees copied in; the environment names only paths inside the sandbox (and the bundled FFmpeg); removed on pass; kept, its path reported, on fail; the committed fixtures untouched.
- **`launchApp` and `stubFolderDialog`** need Electron and are proved by the specs that use them.
- **The two specs** are the proof of the whole: `browseAndPlay` first, as the harness's smoke, then `resetRoundTrip`.
- **Server suites keep `fakeTmdb`**, the in-process double; nothing there moves to the Fake TMDB server.

## Out of Scope

- CI: no job runs the suite; the one workflow stays the tag-only Release. A Linux leg (display server, the Electron-ABI binding fetched) is a later step.
- The packaged Installer and the AppImage under Playwright; the **Package smoke** stays their proof, by hand, on both platforms.
- A browser over `npm run dev`.
- Any flow beyond the two specs (Add, Export, Codecs and the rest): each later step names its own spec.
- The Movie form's file picks (`setInputFiles` when a spec needs them).
- Visual snapshots.
- A `data-testid` anywhere.
- Any change to app behaviour, the Vitest suites' doubles, the commit gate or the Release workflow.
- A debugging port under `start` or the Installed app.

## Further Notes

- **Build order** (log 84's plan):
  1. **The seams.** `userDataPath` and its wiring in the shell's main; `tmdbOrigin`, the client's `origin` and its wiring in the server's main; `serverLaunch`'s docblock. Unit suites only; no Playwright yet.
  2. **The harness and the smoke.** `@playwright/test`, the config and global setup, `tsconfig.e2e.json`, Vitest's include, `npm run e2e`, `specSandbox`, `launchApp`, `stubFolderDialog`, and `browseAndPlay.spec.ts`: a linked film plays in the real window.
  3. **The round trip.** `fakeTmdbServer` and `resetRoundTrip.spec.ts`.
  4. **The Playwright MCP.** `@playwright/mcp`, `.mcp.json`, the CDP port under `electron:dev`.
  5. **Docs.** CLAUDE.md, the README, the release checklist.
- **Trade-off accepted:** `npm run e2e` takes minutes (a build, then a launch per spec), so it runs before a release, not on every commit; a copy change now breaks a spec as well as a component test; two environment variables are read that only tests set.
- **"Fake TMDB" names two doubles:** `fakeTmdb` (the server suites' in-process `TmdbClient`) and the **Fake TMDB server** (HTTP, for a launched app). Say which.
