// `npm run e2e`: the **End-to-end tests**. Refuses first, before building,
// when a prerequisite is missing (`missingPrerequisites`, the list
// `e2e/globalSetup.ts` reads too), naming the command that fetches it. Then
// builds the renderer (`nx build`) and the shell (`buildElectron.mjs`) once,
// and runs Playwright's CLI by path through `node`, never `npx` (CLAUDE.md).
// Arguments after `--` are passed on:
//
//   npm run e2e -- --grep play
//
// Every child is spawned by path with no shell and no console window.

import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { missingPrerequisites } from '../test-support/prerequisites/prerequisites.mjs';

const root = fileURLToPath(new URL('../..', import.meta.url));

const missing = missingPrerequisites(root);
if (missing.length > 0) {
  for (const { message } of missing) process.stderr.write(`${message}\n`);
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
