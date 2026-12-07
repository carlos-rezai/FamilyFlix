// `npm run e2e`: the **End-to-end tests**. Refuses first, before building,
// when the Electron-ABI better-sqlite3 binding or the bundled FFmpeg is
// missing (the same two paths `e2e/globalSetup.ts` checks), naming the command
// that fetches it. Then builds the renderer (`nx build`) and the shell
// (`buildElectron.mjs`) once, and runs Playwright's CLI by path through
// `node`, never `npx` (CLAUDE.md). Arguments after `--` are passed on:
//
//   npm run e2e -- --grep play
//
// Every child is spawned by path with no shell and no console window.

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));

const prerequisites = [
  {
    path: join(root, 'electron', '.native', 'better_sqlite3.node'),
    what: 'The Electron-ABI better-sqlite3 binding',
    command: 'npm run electron:native',
  },
  {
    path: join(
      root,
      'electron',
      '.ffmpeg',
      process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
    ),
    what: 'The bundled FFmpeg',
    command: 'npm run electron:ffmpeg',
  },
];

const missing = prerequisites.filter(({ path }) => !existsSync(path));
if (missing.length > 0) {
  for (const { path, what, command } of missing) {
    process.stderr.write(
      `${what} is missing (${path}). Run \`${command}\` first.\n`
    );
  }
  process.exit(1);
}

/** Run `node <script> ...args` from the repo root, exiting on failure. */
function node(script, args = []) {
  const result = spawnSync(process.execPath, [join(root, script), ...args], {
    cwd: root,
    stdio: 'inherit',
    shell: false,
    windowsHide: true,
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

node('node_modules/nx/dist/bin/nx.js', ['build']);
node('electron/scripts/buildElectron.mjs');
node('node_modules/@playwright/test/cli.js', [
  'test',
  ...process.argv.slice(2),
]);
