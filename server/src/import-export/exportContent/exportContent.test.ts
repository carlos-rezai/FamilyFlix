// @vitest-environment node
//
// 85, Library tree, the refactor (issue #804): `exportContent(storage, pick?)`,
// what an **Export** writes, import-export's to choose: every film A to Z and
// every series' detail A to Z, read over the Series tab's list, or only the
// titles a **Pick** names, an id the library does not hold left out; and each
// title's **Source folder**, `sourceFoldersOf`'s. `POST /api/export` parses,
// calls this and hands it to `writeExport`.
//
// Over a real `:memory:` library.

import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sourceFoldersOf } from '../sourceFoldersOf/sourceFoldersOf';
import { exportContent } from './exportContent';

const storages: LibraryStorage[] = [];

afterEach(() => {
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** Three films and two shows, added out of order. */
function library() {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);
  const up = storage.addMovie({ title: 'Up', videoPath: 'up/up.mkv' });
  const amelie = storage.addMovie({
    title: 'Amelie',
    videoPath: 'amelie/amelie.mkv',
  });
  const coco = storage.addMovie({ title: 'Coco', videoPath: 'coco/coco.mkv' });
  const bluey = storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' }, [
    { season: 1, number: 1, videoPath: 'bluey/s01/e01.mkv' },
  ]);
  const arcane = storage.addSeries({ title: 'Arcane', mediaFolder: 'arcane' }, [
    { season: 1, number: 1, videoPath: 'arcane/s01/e01.mkv' },
    { season: 2, number: 1, videoPath: 'arcane/s02/e01.mkv' },
  ]);
  return { storage, up, amelie, coco, bluey, arcane };
}

const filmTitles = (content: ReturnType<typeof exportContent>) =>
  content.movies.map((movie) => movie.title);

const showTitles = (content: ReturnType<typeof exportContent>) =>
  content.series.map((detail) => detail.series.title);

describe('exportContent — the whole library', () => {
  it('answers every film A to Z', () => {
    const { storage } = library();

    expect(filmTitles(exportContent(storage))).toEqual([
      'Amelie',
      'Coco',
      'Up',
    ]);
  });

  it('answers every series’ detail A to Z, its seasons with it', () => {
    const { storage } = library();

    const content = exportContent(storage);

    expect(showTitles(content)).toEqual(['Arcane', 'Bluey']);
    expect(content.series[0]?.seasons).toHaveLength(2);
  });

  it('names each title’s Source folder', () => {
    const { storage } = library();

    expect(exportContent(storage).sourceFolders).toEqual(
      sourceFoldersOf(storage.libraryTitles())
    );
  });
});

describe('exportContent — a Pick', () => {
  it('answers only the titles the Pick names, still A to Z', () => {
    const { storage, up, coco, bluey } = library();

    const content = exportContent(storage, {
      movieIds: [up.id, coco.id],
      seriesIds: [bluey.id],
    });

    expect(filmTitles(content)).toEqual(['Coco', 'Up']);
    expect(showTitles(content)).toEqual(['Bluey']);
  });

  it('answers no series for a Pick of films alone', () => {
    const { storage, amelie } = library();

    const content = exportContent(storage, {
      movieIds: [amelie.id],
      seriesIds: [],
    });

    expect(filmTitles(content)).toEqual(['Amelie']);
    expect(content.series).toEqual([]);
  });

  it('leaves out an id the library does not hold', () => {
    const { storage, coco, arcane } = library();

    const content = exportContent(storage, {
      movieIds: ['gone', coco.id, arcane.id],
      seriesIds: ['gone', coco.id],
    });

    expect(filmTitles(content)).toEqual(['Coco']);
    expect(content.series).toEqual([]);
  });
});
