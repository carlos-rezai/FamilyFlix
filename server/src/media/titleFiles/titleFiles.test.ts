// @vitest-environment node
//
// 85 — Library tree, Phase 4: "Title files" (issue #797).
//
// `titleFiles(storage, kind, id)`, the domain unit behind
// `GET /api/library-tree/movies/:id` and `/series/:id`: what a Title folder
// opens onto in the **Library tree**, read off the database alone.
//
// - A movie: its held videos, then its poster, each by file name: a linked
//   video named as it lies, a copied one as in its Media folder.
// - A series: its poster, then its Season folders in season order, each
//   `{ number, folder, files }`: named by the folder its linked episodes lie
//   in, else `spellSeasonFolder` (`Season NN`), its episode videos in
//   episode order.
// - Only videos and the poster are rows: no subtitles, backdrops, Season
//   posters or `.nfo`.
// - Reads no directory: a file gone from disk, or a title whose Library
//   folder can't be reached, still answers.
// - `null` for an id that kind does not hold.
//
// The answer is a `TitleFiles`: `{ files: TreeFile[], seasons: [] }` for a
// movie, `{ files, seasons }` for a series, each `TreeFile` a
// `{ name, kind: 'video' | 'image' }`.
//
// Over a real `:memory:` library, a sandboxed media root and a sandboxed
// Library folder, `libraryTree`'s harness.

import { mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { titleFiles } from './titleFiles';

const storages: LibraryStorage[] = [];

afterEach(() => {
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** A file at a path under a root, its directories made. */
function place(root: string, relative: string): void {
  const file = join(root, relative);
  mkdirSync(join(file, '..'), { recursive: true });
  writeFileSync(file, 'bytes');
}

/** A fresh library, a managed media root and one listed Library folder. */
function fresh() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  const root = sandboxRoot('familyflix-title-files-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;
  return { storage, root, media, library, folderId };
}

const video = (name: string) => ({ name, kind: 'video' });
const image = (name: string) => ({ name, kind: 'image' });

describe('titleFiles — a movie', () => {
  it('answers a linked film’s video as it lies, then its poster', async () => {
    const at = fresh();
    place(at.library, 'Heat (1995)/Heat.1995.1080p.mkv');
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'Heat (1995)/Heat.1995.1080p.mkv',
      videoFolderId: at.folderId,
      mediaFolder: 'heat-1995',
      posterPath: 'heat-1995/poster.jpg',
    });
    at.storage.setSourceFolder(film.id, at.folderId, 'Heat (1995)');

    expect(await titleFiles(at.storage, 'movie', film.id)).toEqual({
      files: [video('Heat.1995.1080p.mkv'), image('poster.jpg')],
      seasons: [],
    });
  });

  it('answers a copied film’s video as in its Media folder', async () => {
    const at = fresh();
    place(at.media, 'amelie-2001/Amelie (2001).mp4');
    const film = at.storage.addMovie({
      title: 'Amelie',
      videoPath: 'amelie-2001/Amelie (2001).mp4',
      mediaFolder: 'amelie-2001',
      posterPath: 'amelie-2001/poster.png',
    });

    expect(await titleFiles(at.storage, 'movie', film.id)).toEqual({
      files: [video('Amelie (2001).mp4'), image('poster.png')],
      seasons: [],
    });
  });

  it('answers a film with no poster by its video alone', async () => {
    const at = fresh();
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
    });

    expect(await titleFiles(at.storage, 'movie', film.id)).toEqual({
      files: [video('Heat.mkv')],
      seasons: [],
    });
  });

  it('answers no subtitle track and no backdrop', async () => {
    const at = fresh();
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
      posterPath: 'heat-1995/poster.jpg',
      backdropPath: 'heat-1995/backdrop.jpg',
      subtitles: [
        { path: 'heat-1995/Heat.en.srt', language: 'en' },
        { path: 'heat-1995/Heat.nl.srt', language: 'nl' },
      ],
    });

    const answer = await titleFiles(at.storage, 'movie', film.id);

    expect(answer?.files.map((file) => file.name)).toEqual([
      'Heat.mkv',
      'poster.jpg',
    ]);
  });

  it('reads no directory: a copied film whose files are gone still answers them', async () => {
    const at = fresh();
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
      posterPath: 'heat-1995/poster.jpg',
    });

    expect(await titleFiles(at.storage, 'movie', film.id)).toEqual({
      files: [video('Heat.mkv'), image('poster.jpg')],
      seasons: [],
    });
  });

  it('answers a film whose Library folder can’t be reached', async () => {
    const at = fresh();
    place(at.library, 'Heat (1995)/Heat.mkv');
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'Heat (1995)/Heat.mkv',
      videoFolderId: at.folderId,
      mediaFolder: 'heat-1995',
    });
    at.storage.setSourceFolder(film.id, at.folderId, 'Heat (1995)');
    renameSync(at.library, join(at.root, 'Unplugged'));

    expect(await titleFiles(at.storage, 'movie', film.id)).toEqual({
      files: [video('Heat.mkv')],
      seasons: [],
    });
  });

  it('answers null for an id the library does not hold as a movie', async () => {
    const at = fresh();
    const show = at.storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' });

    expect(await titleFiles(at.storage, 'movie', 'no-such-id')).toBeNull();
    expect(await titleFiles(at.storage, 'movie', show.id)).toBeNull();
  });
});

describe('titleFiles — a series', () => {
  it('answers its poster, then each Season folder by the folder its linked episodes lie in', async () => {
    const at = fresh();
    for (const path of [
      'Tidewater (2018)/S1/Tidewater.S01E01.mkv',
      'Tidewater (2018)/S1/Tidewater.S01E02.mkv',
      'Tidewater (2018)/Series Two/Tidewater.S02E01.mkv',
    ]) {
      place(at.library, path);
    }
    const show = at.storage.addSeries(
      {
        title: 'Tidewater',
        mediaFolder: 'tidewater',
        posterPath: 'tidewater/poster.jpg',
      },
      [
        {
          season: 2,
          number: 1,
          videoPath: 'Tidewater (2018)/Series Two/Tidewater.S02E01.mkv',
          videoFolderId: at.folderId,
        },
        {
          season: 1,
          number: 2,
          videoPath: 'Tidewater (2018)/S1/Tidewater.S01E02.mkv',
          videoFolderId: at.folderId,
        },
        {
          season: 1,
          number: 1,
          videoPath: 'Tidewater (2018)/S1/Tidewater.S01E01.mkv',
          videoFolderId: at.folderId,
        },
      ]
    );
    at.storage.setSourceFolder(show.id, at.folderId, 'Tidewater (2018)');

    expect(await titleFiles(at.storage, 'series', show.id)).toEqual({
      files: [image('poster.jpg')],
      seasons: [
        {
          number: 1,
          folder: 'S1',
          files: [video('Tidewater.S01E01.mkv'), video('Tidewater.S01E02.mkv')],
        },
        {
          number: 2,
          folder: 'Series Two',
          files: [video('Tidewater.S02E01.mkv')],
        },
      ],
    });
  });

  it('names a copied season Season NN, its episodes as in its Media folder', async () => {
    const at = fresh();
    const show = at.storage.addSeries(
      { title: 'Bluey', mediaFolder: 'bluey' },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'bluey/Season 1/Bluey - 1x01.mp4',
        },
        {
          season: 10,
          number: 1,
          videoPath: 'bluey/season-ten/Bluey - 10x01.mp4',
        },
      ]
    );

    expect(await titleFiles(at.storage, 'series', show.id)).toEqual({
      files: [],
      seasons: [
        { number: 1, folder: 'Season 01', files: [video('Bluey - 1x01.mp4')] },
        {
          number: 10,
          folder: 'Season 10',
          files: [video('Bluey - 10x01.mp4')],
        },
      ],
    });
  });

  it('answers no subtitle track, backdrop, Season poster or Still', async () => {
    const at = fresh();
    const show = at.storage.addSeries(
      {
        title: 'Bluey',
        mediaFolder: 'bluey',
        posterPath: 'bluey/poster.jpg',
        backdropPath: 'bluey/backdrop.jpg',
      },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'bluey/Season 01/Bluey - S01E01.mp4',
          stillPath: 'bluey/Season 01/Images/Stills/S01E01.jpg',
          subtitles: [
            { path: 'bluey/Season 01/Subtitles/S01E01/en.srt', language: 'en' },
          ],
        },
      ],
      [{ season: 1, posterPath: 'bluey/Season 01/Images/poster.jpg' }]
    );

    expect(await titleFiles(at.storage, 'series', show.id)).toEqual({
      files: [image('poster.jpg')],
      seasons: [
        {
          number: 1,
          folder: 'Season 01',
          files: [video('Bluey - S01E01.mp4')],
        },
      ],
    });
  });

  it('answers a series whose Library folder can’t be reached', async () => {
    const at = fresh();
    place(at.library, 'Tidewater (2018)/Season 01/Tidewater - S01E01.mkv');
    const show = at.storage.addSeries(
      { title: 'Tidewater', mediaFolder: 'tidewater' },
      [
        {
          season: 1,
          number: 1,
          videoPath: 'Tidewater (2018)/Season 01/Tidewater - S01E01.mkv',
          videoFolderId: at.folderId,
        },
      ]
    );
    renameSync(at.library, join(at.root, 'Unplugged'));

    expect(await titleFiles(at.storage, 'series', show.id)).toEqual({
      files: [],
      seasons: [
        {
          number: 1,
          folder: 'Season 01',
          files: [video('Tidewater - S01E01.mkv')],
        },
      ],
    });
  });

  it('answers a series with no episodes by its poster alone', async () => {
    const at = fresh();
    const show = at.storage.addSeries({
      title: 'Bluey',
      mediaFolder: 'bluey',
      posterPath: 'bluey/poster.jpg',
    });

    expect(await titleFiles(at.storage, 'series', show.id)).toEqual({
      files: [image('poster.jpg')],
      seasons: [],
    });
  });

  it('answers null for an id the library does not hold as a series', async () => {
    const at = fresh();
    const film = at.storage.addMovie({
      title: 'Heat',
      videoPath: 'heat-1995/Heat.mkv',
      mediaFolder: 'heat-1995',
    });

    expect(await titleFiles(at.storage, 'series', 'no-such-id')).toBeNull();
    expect(await titleFiles(at.storage, 'series', film.id)).toBeNull();
  });
});
