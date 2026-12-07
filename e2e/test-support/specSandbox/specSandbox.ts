import { cp, mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/**
 * The repository's root. Both Vitest and Playwright run from it (`npm test`,
 * `npm run e2e`), so it is the working directory: `e2e/` imports nothing of
 * the app and finds the fixtures and the bundled FFmpeg by path.
 */
export const repoRoot = resolve(process.cwd());

const importerFixtures = join(
  repoRoot,
  'server',
  'src',
  'import-export',
  'createImporter'
);

/** The **Default component** `npm run electron:ffmpeg` extracts. */
export const bundledFfmpeg = join(
  repoRoot,
  'electron',
  '.ffmpeg',
  process.platform === 'win32' ? 'ffmpeg.exe' : 'ffmpeg'
);

/** The Electron-ABI `better-sqlite3` binding `npm run electron:native` fetches. */
export const electronBinding = join(
  repoRoot,
  'electron',
  '.native',
  'better_sqlite3.node'
);

/** The environment that points a launched app into its sandbox. */
export interface SandboxEnv {
  FAMILYFLIX_USER_DATA: string;
  FAMILYFLIX_DB_PATH: string;
  FAMILYFLIX_MEDIA_PATH: string;
  FAMILYFLIX_COMPONENT_PATH: string;
  FAMILYFLIX_FFMPEG_PATH: string;
}

/** One **End-to-end spec**'s own world. */
export interface SpecSandbox {
  /** The sandbox directory, under the OS's temporary directory. */
  root: string;
  /** The copied fixture trees, by name, ready to link as **Library folders**. */
  libraryFolders: { movies: string; series: string };
  /** The launch environment: every path in the sandbox but the bundled FFmpeg. */
  env: SandboxEnv;
  /**
   * Removes the sandbox when the spec passed; keeps it when it failed and
   * reports its path (to stderr unless told otherwise).
   */
  cleanup(passed: boolean, report?: (line: string) => void): Promise<void>;
}

function toStderr(line: string): void {
  process.stderr.write(`${line}\n`);
}

/**
 * Makes a fresh **Spec sandbox**: a new directory under the OS's temporary
 * directory holding copies of the importer's movie and series fixtures. The
 * committed fixtures are only ever read.
 */
export async function specSandbox(): Promise<SpecSandbox> {
  const root = await mkdtemp(join(tmpdir(), 'familyflix-e2e-'));
  const libraryFolders = {
    movies: join(root, 'libraries', 'movies'),
    series: join(root, 'libraries', 'series'),
  };
  await cp(join(importerFixtures, 'fixture', 'root'), libraryFolders.movies, {
    recursive: true,
  });
  await cp(
    join(importerFixtures, 'seriesFixture', 'root'),
    libraryFolders.series,
    { recursive: true }
  );

  const env: SandboxEnv = {
    FAMILYFLIX_USER_DATA: join(root, 'userData'),
    FAMILYFLIX_DB_PATH: join(root, 'familyflix.db'),
    FAMILYFLIX_MEDIA_PATH: join(root, 'media'),
    FAMILYFLIX_COMPONENT_PATH: join(root, 'playback-component'),
    FAMILYFLIX_FFMPEG_PATH: bundledFfmpeg,
  };
  await mkdir(env.FAMILYFLIX_USER_DATA, { recursive: true });

  return {
    root,
    libraryFolders,
    env,
    async cleanup(passed, report = toStderr) {
      if (passed) {
        await rm(root, {
          recursive: true,
          force: true,
          maxRetries: 10,
          retryDelay: 200,
        });
        return;
      }
      report(`Spec sandbox kept for inspection: ${root}`);
    },
  };
}
