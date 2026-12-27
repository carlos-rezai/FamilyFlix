# FamilyFlix: A Netflix for the Family Movie Folder

A desktop app that turns a folder of movie and series files into a browsable,
searchable library with a built-in player, built for my parents to browse and
watch; I maintain the library. Portfolio project by Carlos Rezai.

**No AI, ever**: no recommendations, smart search or generated summaries.

## Tech Stack

- **Frontend:** React + TypeScript, Vite, Nx, styled-components over a custom design system
- **Backend:** Node.js + Express, SQLite via `better-sqlite3`
- **Shell:** Electron, one sandboxed window over the Express server forked in a `utilityProcess`; packaged for Windows and Linux (AppImage), one **Platform build** each
- **Playback:** a plain `<video>` driven by our `usePlayback` hook; no video.js or react-player (design log 10 Q2). FFmpeg (the bundled **Default component**, replaceable from Settings → Codecs) remuxes or transcodes anything Chromium can't play natively, behind `server/src/playback/`
- **Testing:** Vitest + @testing-library/react

## Atomic Design

All UI follows Atomic Design; nothing skips a rung.

| Rung      | Folder        | Rule                                             |
| --------- | ------------- | ------------------------------------------------ |
| Atoms     | `primitives/` | Dumb UI, no business logic, no data fetching     |
| Molecules | `components/` | Composed primitives, no domain knowledge         |
| Organisms | `features/`   | Domain UI + logic: owns its hooks, types, `api/` |
| Templates | `layouts/`    | Page chrome, structure only                      |
| Pages     | `pages/`      | Route views, composition only, default exports   |

- **One folder per unit**, its companions co-located: `Button/Button.tsx`,
  `Button.test.tsx`, `Button.styles.ts`. Utils and non-component feature
  modules get a folder too (`gradientFromId/gradientFromId.ts` + test).
  Single-file leaves (`tokens/*.ts`, `types/*.ts`) stay flat.
- **No per-unit barrel.** Only `primitives/`, `components/`, `utils/` and
  `tokens/` have an `index.ts`.
- Reuse an existing primitive or component rather than an inline styled `<div>`.
  A molecule that needs data or domain knowledge has graduated into a feature.

## Layout

```
electron/            the shell's main process: one pure unit per decision; main.ts and preload.ts are wiring only
e2e/                 Playwright over the built app: specs/ and test-support/, one folder per unit; imports nothing of the app
eslint-rules/        the lint rule holding every screen on the one page column
server/src/
  routes/            HTTP only: parse, call a domain, respond
  library/ media/ import-backup/ playback/ enrichment/ sync/   the six domains
  db/                connection, migrations, resetDatabase: shared infrastructure
  shell/             the server's half of the shell handshake and shutdown
src/
  App/ tokens/ styles/ primitives/ components/ features/ layouts/ pages/
  api/               wire calls 2+ features share: one folder per call, imported by path, no barrel
  hooks/             hooks used by 2+ features
  utils/             pure helpers, each with a test
  types/             shared interfaces, both build targets
```

`test-support/` (in `src/`, `server/src/` and `electron/`) is never imported by
shipping code. A wire call or hook moves up to `src/api/` or `src/hooks/` only
when a second feature needs it; no feature imports another's wire.

The README's _Project Structure_ names folders and rules, never units: touch
it only when a top-level folder or one of its rules changes.

## Architectural Boundaries

- **The server is organized by domain**, each owning its data access and logic.
  No `services/` or `lib/` catch-all: logic that fits no domain earns a new one
  (`playback/`, `enrichment/` and `sync/` were born that way). Domains are
  injected into `createApiRouter`, so no route knows there is an FFmpeg or a TMDB.
- **`src/` never touches SQLite or the filesystem**: all file access goes
  through `server/src/media/`, the only code that touches managed storage.
- **`sync/` is the one run**: it drives the importer, which reads nothing
  online, and an enrichment of its own. `/api/sync` answers it; its
  `SyncProvider` sits above the routes, so a run outlives its screen.
- **The only writers into a Library folder** are the **Layout fill**, which
  only ever adds what isn't there, or replaces a file it wrote whose **Fill
  record** shows it unchanged, and the **Library sheet** writer, which
  only ever rewrites `_meta/familyflix-library.csv`, never a **Foreign sheet**
  until a run has read it, and makes the one **Meta move** (an old `Meta/`
  renamed `_meta/`, whole). A Backup only ever adds its own new folder.
- **Enrichment (TMDB) is the only network client.** File paths are stored
  relative: to the media directory, or a **Linked video**'s to its Library
  folder by id.
- **Dev library:** link `server/src/import-backup/createImporter/fixture/root/`,
  its Title folders in the layout (`Die Hard (1988)/`, `Amelie (2001)/`,
  `Tidewater (2018)/Season 01/`);
  `npm run db:seed-series` adds mock series with watch progress.

## Product Rules

- **Media:** every video is linked where it lies, in a **Library folder**; no
  route takes a video's bytes. Art and subtitles are copied. A linked video is
  played read-only and never deleted: FamilyFlix deletes nothing outside the
  **Managed media directory** but a file the **Layout fill** wrote and
  replaces.
- **A title is added** by putting it in a Library folder and pressing _Sync
  library_, or by an **Import from spreadsheet** over those folders: one run at
  a time, adding confident matches as it goes and listing only unsettled
  **Problems** in its review, kept as the **Last sync**. Neither makes a second copy of a held title. Only a sync fetches
  details, and only for the titles it added.
- **Movie form** (`/edit`): four jobs, the two edits and the two **Resolves**;
  it adds nothing by hand. File fields are manual pickers. A picked video
  travels as its path (read through the **Path bridge**, so a browser draws no
  picker for one) and is refused outside a Library folder; new art and
  subtitles travel as bytes, streamed through `busboy`. **Form memory** keeps
  the draft over a visit to Settings.
- **Back up library** only ever adds its own new folder. **Large-file
  operations** never block the UI and show real progress, not a spinner.
- **Settings:** every read draws nothing until it lands. A control whose
  mechanism doesn't exist isn't drawn. Snackbars appear only where the
  prototype draws one.

## The Prototype Is the Spec

`docs/handoff/` is the visual source of truth: build each feature as a **1:1
translation** of its prototype (layout, spacing, states, copy, interaction),
wired to the real backend instead of the prototype's simulation. `prim.*`/
`mol.*`/`feat.*`/`page.*` map to their rungs (`docs/handoff/COMPONENT-SPEC.md`).
If something seems wrong or missing, amend the prototype in a grill-me first.

## Code Rules

- `docs/ubiquitous-language.md` defines every **bold** term; read it before
  naming anything; update it after every grill-me session.
- No `any`. No `console.log` in committed code. All dates are ISO strings.
- No business logic in primitives, components or pages; every `src/utils/`
  function has a test.

## Tooling and the Commit Gate

- **Running:** `npm run dev` is the everyday loop (server `127.0.0.1:3001`,
  Vite `localhost:4200`); `npm run electron:dev` the desktop window over it
  (`electron:native` once first); `npm run electron:start` the installed shape.
  `npm test` runs Vitest, `npm run typecheck` `tsc -b` (add `--force`).
- **Never `npx`** (Windows): it spawns a focus-stealing console. Call
  `node_modules/.bin/<tool>` directly; the Husky hooks and lint-staged do too,
  so don't "simplify" them back. The Nx daemon stays off (`nx.json`).
- **End-to-end:** `npm run e2e` builds the app and runs `e2e/specs/` in the
  `start` shape, each spec in its own **Spec sandbox**; it runs before every
  release, outside the commit gate and CI. Each step names its own spec, as it
  names its own suites. A spec that meets TMDB scripts a **Fake TMDB server**
  (`FakeTmdbScript`: TMDB's wire JSON keyed by query, id or `'{id}/{n}'`, art
  bytes by path); anything unscripted answers TMDB's `404`, so a forgotten
  entry reads as no match, not as an error.
- **The Playwright MCP** (`.mcp.json`) drives the `electron:dev` window over
  port 9222, to explore a flow before its spec is written. It writes to the
  repo's own library; its snapshots and logs land in the gitignored
  `.playwright-mcp/`. No spec uses it.
- `pre-commit` runs ESLint and Prettier on what is staged; `commit-msg`
  typechecks. `npm run lint` lints the whole repo (Node 22.18 or later).
  A `test:` commit checks only the shipping projects, so a RED commit passes;
  **never `--no-verify`**.

## Commit Messages

`<type>: [<initiative>] issue #<n> <description>`.
Types: `feat`, `fix`, `chore`, `refactor`, `test`, `docs`. `<initiative>` is the
PRD name (e.g. `movie-form`), not the issue title. Keep the description under
~60 characters; if it won't fit, the issue is too broad. The release commit,
written by `npm version`, is `chore: [release] v0.2.0`.

**Never write a closing keyword** (`close`, `fix`, `resolve` and their forms)
before `#n` for an issue the commit doesn't close: GitHub closes it anyway,
even mid-sentence. List follow-ups as bare numbers: "filed as 39 and 40".

## Development Workflow

Skills live in `.claude/skills/`; read the matching `SKILL.md` before a task.
`grill-me` → `write-a-prd` → `prd-to-plan` → `prd-to-issues` → `tdd` (stops at
RED) → `build` → `request-refactor-plan` → `refactor`. `issue-loop` drives
`tdd` + `build` unattended.

## What's Next

Shipped features are in `docs/feature-checklist.md`.
