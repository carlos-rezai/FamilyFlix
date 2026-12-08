// @vitest-environment node
//
// 84, End-to-end tests, Phase 3 (issue #787): the **Spec sandbox**, one
// **End-to-end spec**'s own world. `specSandbox()` makes a fresh directory
// under the OS's temporary directory, copies the importer's movie and series
// fixture trees in as its **Library folders**, and answers the launch
// environment: every path in it inside the sandbox, but for
// `FAMILYFLIX_FFMPEG_PATH` at the bundled FFmpeg that `electron:ffmpeg`
// fetched. Its cleanup removes it when the spec passed and keeps it, reporting
// its path, when the spec failed. The committed fixtures are only ever read.
//
// `e2e/` imports nothing of the app: the fixtures are read here by path.

import { existsSync } from 'node:fs';
import {
  readdir,
  readFile,
  rm,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { specSandbox, type SpecSandbox } from './specSandbox';

const repoRoot = fileURLToPath(new URL('../../../', import.meta.url));
const fixtures = join(
  repoRoot,
  'server',
  'src',
  'import-export',
  'createImporter'
);
const movieFixture = join(fixtures, 'fixture', 'root');
const seriesFixture = join(fixtures, 'seriesFixture', 'root');
const bundledFfmpeg = join(
  repoRoot,
  'electron',
  '.ffmpeg',
  process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
);

const LAUNCH_KEYS = [
  'FAMILYFLIX_COMPONENT_PATH',
  'FAMILYFLIX_DB_PATH',
  'FAMILYFLIX_FFMPEG_PATH',
  'FAMILYFLIX_MEDIA_PATH',
  'FAMILYFLIX_USER_DATA',
];

/** Every file under `dir`, relative, `/`-separated, sorted. */
async function filesUnder(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/')
    )
    .sort();
}

/** Each file's relative path with its size and modification time. */
async function snapshot(dir: string): Promise<string[]> {
  const files = await filesUnder(dir);
  return Promise.all(
    files.map(async (file) => {
      const info = await stat(join(dir, file));
      return `${file} ${info.size} ${info.mtimeMs}`;
    })
  );
}

function isInside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

const made: SpecSandbox[] = [];

async function freshSandbox(): Promise<SpecSandbox> {
  const sandbox = await specSandbox();
  made.push(sandbox);
  return sandbox;
}

afterEach(async () => {
  for (const sandbox of made.splice(0)) {
    await rm(sandbox.root, { recursive: true, force: true });
  }
});

describe('specSandbox', () => {
  it('makes a fresh directory under the OS temporary directory', async () => {
    const first = await freshSandbox();
    const second = await freshSandbox();

    expect(isInside(resolve(tmpdir()), resolve(first.root))).toBe(true);
    expect(existsSync(first.root)).toBe(true);
    expect(resolve(second.root)).not.toBe(resolve(first.root));
  });

  it('copies the movie fixture tree in as its movies Library folder', async () => {
    const sandbox = await freshSandbox();

    expect(isInside(sandbox.root, sandbox.libraryFolders.movies)).toBe(true);
    const fixtureFiles = await filesUnder(movieFixture);
    expect(fixtureFiles).toContain('Die Hard (1988)/Die.Hard.1988.1080p.mp4');
    expect(await filesUnder(sandbox.libraryFolders.movies)).toEqual(
      fixtureFiles
    );
    for (const file of fixtureFiles) {
      const copied = await readFile(join(sandbox.libraryFolders.movies, file));
      expect(copied.equals(await readFile(join(movieFixture, file)))).toBe(
        true
      );
    }
  });

  it('copies the series fixture tree in as its series Library folder', async () => {
    const sandbox = await freshSandbox();

    expect(isInside(sandbox.root, sandbox.libraryFolders.series)).toBe(true);
    const fixtureFiles = await filesUnder(seriesFixture);
    expect(fixtureFiles).toContain(
      'Tidewater (2018)/Season 01/Tidewater.S01E01.Low.Water.mp4'
    );
    expect(await filesUnder(sandbox.libraryFolders.series)).toEqual(
      fixtureFiles
    );
    for (const file of fixtureFiles) {
      const copied = await readFile(join(sandbox.libraryFolders.series, file));
      expect(copied.equals(await readFile(join(seriesFixture, file)))).toBe(
        true
      );
    }
  });

  it('answers a launch environment of exactly the five path variables', async () => {
    const sandbox = await freshSandbox();

    expect(Object.keys(sandbox.env).sort()).toEqual(LAUNCH_KEYS);
  });

  it('names only paths inside the sandbox, plus the bundled FFmpeg', async () => {
    const sandbox = await freshSandbox();
    const { FAMILYFLIX_FFMPEG_PATH, ...sandboxed } = sandbox.env;

    for (const [key, path] of Object.entries(sandboxed)) {
      expect(isInside(sandbox.root, path), `${key} = ${path}`).toBe(true);
    }
    expect(resolve(FAMILYFLIX_FFMPEG_PATH)).toBe(resolve(bundledFfmpeg));
  });

  it('gives the userData, database, media and Component slot a path each', async () => {
    const sandbox = await freshSandbox();
    const {
      FAMILYFLIX_USER_DATA,
      FAMILYFLIX_DB_PATH,
      FAMILYFLIX_MEDIA_PATH,
      FAMILYFLIX_COMPONENT_PATH,
    } = sandbox.env;

    const paths = [
      FAMILYFLIX_USER_DATA,
      FAMILYFLIX_DB_PATH,
      FAMILYFLIX_MEDIA_PATH,
      FAMILYFLIX_COMPONENT_PATH,
    ].map((path) => resolve(path));
    expect(new Set(paths).size).toBe(4);
    for (const path of paths) {
      expect(isInside(resolve(sandbox.libraryFolders.movies), path)).toBe(
        false
      );
      expect(isInside(resolve(sandbox.libraryFolders.series), path)).toBe(
        false
      );
    }
  });

  it('removes the sandbox when the spec passed, reporting nothing', async () => {
    const sandbox = await freshSandbox();
    const report = vi.fn<(line: string) => void>();

    await sandbox.cleanup(true, report);

    expect(existsSync(sandbox.root)).toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it('keeps the sandbox when the spec failed and reports its path', async () => {
    const sandbox = await freshSandbox();
    const report = vi.fn<(line: string) => void>();

    await sandbox.cleanup(false, report);

    expect(existsSync(sandbox.root)).toBe(true);
    expect(await filesUnder(sandbox.libraryFolders.movies)).toEqual(
      await filesUnder(movieFixture)
    );
    expect(report).toHaveBeenCalledTimes(1);
    expect(report.mock.calls[0][0]).toContain(sandbox.root);
  });

  it('leaves the committed fixtures untouched, whatever happens in the sandbox', async () => {
    const moviesBefore = await snapshot(movieFixture);
    const seriesBefore = await snapshot(seriesFixture);

    const sandbox = await freshSandbox();
    await unlink(
      join(
        sandbox.libraryFolders.movies,
        'Die Hard (1988)',
        'Die.Hard.1988.1080p.mp4'
      )
    );
    await writeFile(
      join(sandbox.libraryFolders.series, 'Tidewater (2018)', 'note.txt'),
      'written'
    );
    await sandbox.cleanup(true, () => undefined);

    expect(await snapshot(movieFixture)).toEqual(moviesBefore);
    expect(await snapshot(seriesFixture)).toEqual(seriesBefore);
  });
});
