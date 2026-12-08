// The **End-to-end tests**' prerequisites, one list: what the built app needs
// to start and play, fetched and never built, each with the command that
// fetches it. Read by `e2e/scripts/runE2e.mjs` before it builds (a missing
// binding should not cost a build) and by `e2e/globalSetup.ts` before a
// Playwright run started any other way. An `.mjs` so the runner imports it
// as is; `prerequisites.d.mts` types it for the harness.

import { existsSync } from 'node:fs';
import { join } from 'node:path';

/** Each prerequisite: its path under the repo root, its name, its command. */
const PREREQUISITES = [
  {
    path: ['electron', '.native', 'better_sqlite3.node'],
    what: 'The Electron-ABI better-sqlite3 binding',
    command: 'npm run electron:native',
  },
  {
    path: [
      'electron',
      '.ffmpeg',
      process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg',
    ],
    what: 'The bundled FFmpeg',
    command: 'npm run electron:ffmpeg',
  },
];

/**
 * The prerequisites `root` does not hold, in order, each with the message
 * that names its path and the command to run.
 */
export function missingPrerequisites(root) {
  return PREREQUISITES.map(({ path, what, command }) => {
    const full = join(root, ...path);
    return {
      path: full,
      what,
      command,
      message: `${what} is missing (${full}). Run \`${command}\` first.`,
    };
  }).filter(({ path }) => !existsSync(path));
}
