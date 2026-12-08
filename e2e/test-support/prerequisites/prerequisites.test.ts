// @vitest-environment node
//
// 84, End-to-end tests, the refactor (issue #792): the prerequisites, one
// list. `missingPrerequisites(root)` answers what the built app needs under
// `root` and does not find: the Electron-ABI better-sqlite3 binding and the
// bundled FFmpeg, each with its path, the message to print and the command
// that fetches it. `e2e/scripts/runE2e.mjs` reads it before it builds and
// `e2e/globalSetup.ts` before a Playwright run started any other way.
//
// Proved over a root of the suite's own, so `electron/` is never read.

import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { missingPrerequisites } from './prerequisites.mjs';

const binding = join('electron', '.native', 'better_sqlite3.node');
const ffmpeg = join(
  'electron',
  '.ffmpeg',
  process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
);

const roots: string[] = [];

afterEach(async () => {
  await Promise.all(
    roots.splice(0).map((root) => rm(root, { recursive: true, force: true }))
  );
});

async function emptyRoot(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'familyflix-prerequisites-'));
  roots.push(root);
  return root;
}

async function place(root: string, path: string): Promise<void> {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), '');
}

describe('missingPrerequisites: what the built app needs and lacks', () => {
  it('answers both, in order, under a root that holds neither', async () => {
    const root = await emptyRoot();

    expect(missingPrerequisites(root)).toEqual([
      {
        path: join(root, binding),
        what: 'The Electron-ABI better-sqlite3 binding',
        command: 'npm run electron:native',
        message: `The Electron-ABI better-sqlite3 binding is missing (${join(root, binding)}). Run \`npm run electron:native\` first.`,
      },
      {
        path: join(root, ffmpeg),
        what: 'The bundled FFmpeg',
        command: 'npm run electron:ffmpeg',
        message: `The bundled FFmpeg is missing (${join(root, ffmpeg)}). Run \`npm run electron:ffmpeg\` first.`,
      },
    ]);
  });

  it('answers only the FFmpeg once the binding is there', async () => {
    const root = await emptyRoot();
    await place(root, binding);

    expect(missingPrerequisites(root).map(({ command }) => command)).toEqual([
      'npm run electron:ffmpeg',
    ]);
  });

  it('answers only the binding once the FFmpeg is there', async () => {
    const root = await emptyRoot();
    await place(root, ffmpeg);

    expect(missingPrerequisites(root).map(({ command }) => command)).toEqual([
      'npm run electron:native',
    ]);
  });

  it('answers nothing once both are there', async () => {
    const root = await emptyRoot();
    await place(root, binding);
    await place(root, ffmpeg);

    expect(missingPrerequisites(root)).toEqual([]);
  });
});
