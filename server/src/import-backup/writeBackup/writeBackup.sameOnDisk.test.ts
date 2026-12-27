// @vitest-environment node
//
// 94, Library sync, Phase 18 (issue #930): _Export_ is _Back up library_, and
// nothing on disk changes.
//
// `v0.20.1-export/`, beside the importer's suites, is what `writeExport` wrote
// for the library below before the rename, kept byte for byte. The
// same library backed up now is that folder again: its name, `_meta/`, every
// Title folder and file, and every cell of the sheet. `createImporter
// .beforeBackup` reads the same folder back in.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

import type { Movie, SeriesDetail, StartBackup } from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { createMedia } from '../../media/createMedia/createMedia';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { backupName } from '../backupName/backupName';
import { writeBackup } from './writeBackup';

/** What the code before the rename wrote for {@link CONTENT}. */
const BEFORE = fileURLToPath(
  new URL('../createImporter/v0.20.1-export/', import.meta.url)
);

const NAME = 'familyflix-collection_27-12-2026';
const SHEET = '_meta/familyflix-library.csv';

/** Each stored file and the bytes it holds. */
const STORED: Record<string, string> = {
  'amelie-2001/poster.png': 'amelie poster',
  'amelie-2001/backdrop.png': 'amelie backdrop',
  'amelie-2001/amelie.srt': 'amelie english',
  'die-hard-1988/poster.jpg': 'die hard poster',
  'die-hard-1988/backdrop.jpg': 'die hard backdrop',
  'tidewater-2018/poster.jpg': 'tidewater poster',
  'tidewater-2018/season-01/poster.jpg': 'tidewater season 1 poster',
  'tidewater-2018/season-01/e1.jpg': 'tidewater still 1',
  'tidewater-2018/season-01/e1.srt': 'tidewater english',
};

const AMELIE: Movie = makeMovie({
  id: 'amelie',
  tmdbId: 194,
  title: 'Amelie',
  year: 2001,
  runtimeMinutes: 122,
  synopsis: 'A shy waitress decides to change the lives of those around her.',
  director: 'Jean-Pierre Jeunet',
  cast: ['Audrey Tautou', 'Mathieu Kassovitz'],
  rating: 9,
  tmdbScore: 7.9,
  isFavorite: true,
  watched: true,
  status: 'watched',
  genres: [
    { id: 'g1', name: 'Comedy' },
    { id: 'g2', name: 'Romance' },
  ],
  videoPath: 'Amelie (2001)/Amelie.mp4',
  posterPath: 'amelie-2001/poster.png',
  backdropPath: 'amelie-2001/backdrop.png',
  subtitles: [
    {
      id: 'amelie-en',
      path: 'amelie-2001/amelie.srt',
      language: 'English',
      position: 0,
    },
  ],
});

const DIE_HARD: Movie = makeMovie({
  id: 'die-hard',
  title: 'Die Hard',
  year: 1988,
  runtimeMinutes: 132,
  rating: null,
  genres: [{ id: 'g3', name: 'Action' }],
  videoPath: 'Die Hard (1988)/Die.Hard.1988.1080p.mp4',
  posterPath: 'die-hard-1988/poster.jpg',
  backdropPath: 'die-hard-1988/backdrop.jpg',
});

const TIDEWATER: SeriesDetail = ((): SeriesDetail => {
  const detail = makeSeriesDetail([['watched', 'unwatched']], {
    id: 'tidewater',
    title: 'Tidewater',
    year: 2018,
    endYear: null,
    genres: [{ id: 'g4', name: 'Drama' }],
    posterPath: 'tidewater-2018/poster.jpg',
  });
  const files = [
    'Tidewater.S01E01.Low.Water.mp4',
    'Tidewater.S01E02.The.Crossing.mp4',
  ];
  return {
    ...detail,
    seasons: detail.seasons.map((season) => ({
      ...season,
      posterPath: 'tidewater-2018/season-01/poster.jpg',
      episodes: season.episodes.map((episode, index) => ({
        ...episode,
        title: ['Low Water', 'The Crossing'][index],
        videoPath: `Tidewater (2018)/Season 01/${files[index]}`,
        sourceFile: `Season 01/${files[index]}`,
        stillPath: index === 0 ? 'tidewater-2018/season-01/e1.jpg' : null,
        subtitles:
          index === 0
            ? [
                {
                  id: 'tidewater-e1-en',
                  path: 'tidewater-2018/season-01/e1.srt',
                  language: 'English',
                  position: 0,
                },
              ]
            : [],
      })),
    })),
  };
})();

/** Every file under `root`, by its path from there, with its text. */
function tree(root: string): Record<string, string> {
  const files: Record<string, string> = {};
  for (const entry of readdirSync(root, {
    recursive: true,
    withFileTypes: true,
  })) {
    if (entry.isFile()) {
      const path = join(entry.parentPath, entry.name);
      files[relative(root, path).split(sep).join('/')] = readFileSync(
        path,
        'utf8'
      );
    }
  }
  return files;
}

/** The library above backed up on 27 December 2026; the destination. */
async function backUp(): Promise<string> {
  const dir = sandboxRoot('familyflix-same-on-disk-');
  const mediaPath = join(dir, 'media');
  const destination = join(dir, 'Backups');
  mkdirSync(destination);
  for (const [stored, bytes] of Object.entries(STORED)) {
    const file = join(mediaPath, ...stored.split('/'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  const request: StartBackup = {
    format: 'csv',
    destination,
    images: true,
    subtitles: true,
    name: backupName(new Date(2026, 11, 27, 12, 0)),
  };
  await writeBackup(createMedia(mediaPath, unfittedArt()), request, {
    movies: [AMELIE, DIE_HARD],
    series: [TIDEWATER],
    sourceFolders: new Map(),
  });
  return destination;
}

describe('writeBackup: what the Export wrote before it was renamed', () => {
  it('names the folder as before, and makes nothing else', async () => {
    expect(readdirSync(await backUp())).toEqual([NAME]);
  });

  it('keeps the sheet at _meta/familyflix-library.csv, every cell as before', async () => {
    const now = tree(join(await backUp(), NAME));

    expect(now[SHEET]).toBe(tree(join(BEFORE, NAME))[SHEET]);
  });

  it('lays every folder and file out as before', async () => {
    expect(tree(join(await backUp(), NAME))).toEqual(tree(join(BEFORE, NAME)));
  });
});
