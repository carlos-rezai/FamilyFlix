import { existsSync } from 'node:fs';

import {
  bundledFfmpeg,
  electronBinding,
} from './test-support/specSandbox/specSandbox';

/**
 * Playwright's global setup: refuses the run, naming the command to run, when
 * the built app could not start or play. The Electron-ABI binding and the
 * bundled FFmpeg are fetched, never built. `e2e/scripts/runE2e.mjs` checks
 * the same two paths before it builds; this check covers a Playwright run
 * started any other way.
 */
export default function globalSetup(): void {
  const missing = [
    {
      path: electronBinding,
      what: 'The Electron-ABI better-sqlite3 binding',
      command: 'npm run electron:native',
    },
    {
      path: bundledFfmpeg,
      what: 'The bundled FFmpeg',
      command: 'npm run electron:ffmpeg',
    },
  ].filter(({ path }) => !existsSync(path));

  if (missing.length > 0) {
    throw new Error(
      missing
        .map(
          ({ path, what, command }) =>
            `${what} is missing (${path}). Run \`${command}\` first.`
        )
        .join('\n')
    );
  }
}
