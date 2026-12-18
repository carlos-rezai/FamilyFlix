// @vitest-environment node
//
// 85, Library tree, the refactor (issue #804): `deleteTitle(storage, media,
// kind, id)`, one title's **Delete**, the steps `DELETE /api/movies/:id`,
// `DELETE /api/series/:id` and `deletePickedTitles` each wrote: its **Left-out
// videos** recorded, so a scan won't add it again; then **row first, then
// bytes, best-effort**, the row gone before its **Media folder** is removed, a
// folder that won't go leaving the row gone all the same. Every **Original**
// stays where it lies. It answers whether the kind held the id: one it does
// not hold deletes nothing.
//
// Over a real `:memory:` library, a sandboxed media root and a sandboxed
// Library folder, `deletePickedTitles`' harness.

import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createMedia, type Media } from '../createMedia/createMedia';
import { deleteTitle } from './deleteTitle';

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
  const root = sandboxRoot('familyflix-delete-title-');
  const media = join(root, 'media');
  const library = join(root, 'Movies');
  mkdirSync(media);
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;
  return {
    storage,
    root,
    media,
    library,
    folderId,
    domain: createMedia(media, unfittedArt()),
  };
}

type Fresh = ReturnType<typeof fresh>;

const held = (at: Fresh, relative: string) =>
  existsSync(join(at.media, relative));

const kept = (at: Fresh, relative: string) =>
  existsSync(join(at.library, relative));

const leftOut = (at: Fresh): string[] =>
  [...at.storage.leftOut(at.folderId)].sort();

/** A copied film added by hand: its Media folder, nothing in a Library folder. */
function copiedFilm(at: Fresh) {
  place(at.media, 'coco-2017/film.mkv');
  place(at.media, 'coco-2017/poster.jpg');
  return at.storage.addMovie({
    title: 'Coco',
    videoPath: 'coco-2017/film.mkv',
    mediaFolder: 'coco-2017',
  });
}

/** A copied show added by hand. */
function copiedShow(at: Fresh) {
  place(at.media, 'bluey/season-01/e01.mkv');
  place(at.media, 'bluey/poster.jpg');
  return at.storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' }, [
    { season: 1, number: 1, videoPath: 'bluey/season-01/e01.mkv' },
  ]);
}

/** A film linked where it lies in the Library folder, its art copied in. */
function linkedFilm(at: Fresh) {
  place(at.library, 'Heat (1995)/Heat.mkv');
  place(at.media, 'heat-managed/poster.jpg');
  const film = at.storage.addMovie({
    title: 'Heat',
    videoPath: 'Heat (1995)/Heat.mkv',
    videoFolderId: at.folderId,
    mediaFolder: 'heat-managed',
  });
  at.storage.setSourceFolder(film.id, at.folderId, 'Heat (1995)');
  return film;
}

/** A show linked where it lies in the Library folder. */
function linkedShow(at: Fresh) {
  place(at.library, 'Arcane/Season 01/S01E01.mkv');
  const show = at.storage.addSeries(
    { title: 'Arcane', mediaFolder: 'arcane-managed' },
    [
      {
        season: 1,
        number: 1,
        videoPath: 'Arcane/Season 01/S01E01.mkv',
        videoFolderId: at.folderId,
      },
    ]
  );
  at.storage.setSourceFolder(show.id, at.folderId, 'Arcane');
  return show;
}

describe('deleteTitle — a copied title', () => {
  it('deletes a film’s row and its Media folder', () => {
    const at = fresh();
    const film = copiedFilm(at);

    expect(deleteTitle(at.storage, at.domain, 'movie', film.id)).toBe(true);

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(held(at, 'coco-2017')).toBe(false);
  });

  it('deletes a show’s row and its Media folder', () => {
    const at = fresh();
    const show = copiedShow(at);

    expect(deleteTitle(at.storage, at.domain, 'series', show.id)).toBe(true);

    expect(at.storage.getSeries(show.id)).toBeNull();
    expect(held(at, 'bluey')).toBe(false);
  });

  it('removes the Media folder only once the row is gone', () => {
    const at = fresh();
    const film = copiedFilm(at);
    const rowHeldAtRemoval: boolean[] = [];
    const watching: Media = {
      ...at.domain,
      removeTitleFolder: (folder: string) => {
        rowHeldAtRemoval.push(at.storage.getMovie(film.id) !== null);
        at.domain.removeTitleFolder(folder);
      },
    };

    deleteTitle(at.storage, watching, 'movie', film.id);

    expect(rowHeldAtRemoval).toEqual([false]);
  });
});

describe('deleteTitle — a linked title keeps its originals', () => {
  it('leaves a linked film’s video where it lies, recorded as Left-out', () => {
    const at = fresh();
    const film = linkedFilm(at);

    deleteTitle(at.storage, at.domain, 'movie', film.id);

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(kept(at, 'Heat (1995)/Heat.mkv')).toBe(true);
    expect(held(at, 'heat-managed')).toBe(false);
    expect(leftOut(at)).toEqual(['Heat (1995)/Heat.mkv']);
  });

  it('leaves a linked show’s episodes where they lie, recorded as Left-out', () => {
    const at = fresh();
    const show = linkedShow(at);

    deleteTitle(at.storage, at.domain, 'series', show.id);

    expect(at.storage.getSeries(show.id)).toBeNull();
    expect(kept(at, 'Arcane/Season 01/S01E01.mkv')).toBe(true);
    expect(leftOut(at)).toEqual(['Arcane/Season 01/S01E01.mkv']);
  });
});

describe('deleteTitle — best-effort', () => {
  it('leaves the row gone when the Media folder won’t go', () => {
    const at = fresh();
    const film = copiedFilm(at);
    const stuck: Media = { ...at.domain, removeTitleFolder: () => undefined };

    expect(deleteTitle(at.storage, stuck, 'movie', film.id)).toBe(true);

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(held(at, 'coco-2017')).toBe(true);
  });

  it('deletes a title whose Media folder is already gone', () => {
    const at = fresh();
    const film = copiedFilm(at);
    renameSync(join(at.media, 'coco-2017'), join(at.root, 'elsewhere'));

    expect(deleteTitle(at.storage, at.domain, 'movie', film.id)).toBe(true);

    expect(at.storage.getMovie(film.id)).toBeNull();
  });
});

describe('deleteTitle — an id the kind does not hold', () => {
  it('deletes nothing and says so', () => {
    const at = fresh();
    const film = copiedFilm(at);
    const show = copiedShow(at);

    expect(deleteTitle(at.storage, at.domain, 'series', film.id)).toBe(false);
    expect(deleteTitle(at.storage, at.domain, 'movie', show.id)).toBe(false);
    expect(deleteTitle(at.storage, at.domain, 'movie', 'gone')).toBe(false);

    expect(at.storage.getMovie(film.id)).not.toBeNull();
    expect(at.storage.getSeries(show.id)).not.toBeNull();
    expect(held(at, 'coco-2017')).toBe(true);
    expect(held(at, 'bluey')).toBe(true);
  });
});
