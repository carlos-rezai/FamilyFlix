// @vitest-environment node
//
// 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
//
// The bulk **Delete** domain unit: every title of a **Pick** (a `TitlePick`,
// `{ movieIds, seriesIds }`) deleted as the single route does it: its
// **Left-out videos** recorded, then **row first, then bytes, best-effort**,
// the row gone before its **Media folder** is removed, a removal that fails
// swallowed. A linked original in a Library folder is never touched, and a
// title whose Library folder can't be reached is still deleted. It answers
// the **Library tree** as it now stands, `media/libraryTree`'s read.
//
// Over a real `:memory:` library, a sandboxed media root and a sandboxed
// Library folder, `clearPickedDetails`' harness.

import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createMedia, type Media } from '../createMedia/createMedia';
import { libraryTree } from '../libraryTree/libraryTree';
import { deletePickedTitles } from './deletePickedTitles';
import type { TitlePick } from '@/types';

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
  const root = sandboxRoot('familyflix-delete-picked-');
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

const remove = (
  at: Fresh,
  pick: Partial<TitlePick>,
  domain: Media = at.domain
) =>
  deletePickedTitles(at.storage, domain, at.media, {
    movieIds: [],
    seriesIds: [],
    ...pick,
  });

/** A copied film added by hand: its Media folder, nothing in a Library folder. */
function copiedFilm(at: Fresh, title = 'Coco', folder = 'coco-2017') {
  place(at.media, `${folder}/film.mkv`);
  place(at.media, `${folder}/poster.jpg`);
  return at.storage.addMovie({
    title,
    videoPath: `${folder}/film.mkv`,
    mediaFolder: folder,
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
  place(at.media, 'arcane-managed/poster.jpg');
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

describe('deletePickedTitles — the rows', () => {
  it('deletes a one-title pick’s film', async () => {
    const at = fresh();
    const film = copiedFilm(at);

    await remove(at, { movieIds: [film.id] });

    expect(at.storage.getMovie(film.id)).toBeNull();
  });

  it('deletes every title of a pick, both kinds', async () => {
    const at = fresh();
    const film = copiedFilm(at);
    const show = copiedShow(at);

    await remove(at, { movieIds: [film.id], seriesIds: [show.id] });

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(at.storage.getSeries(show.id)).toBeNull();
  });

  it('leaves a title the pick does not name, and its files', async () => {
    const at = fresh();
    const coco = copiedFilm(at, 'Coco', 'coco-2017');
    const up = copiedFilm(at, 'Up', 'up-2009');

    await remove(at, { movieIds: [coco.id] });

    expect(at.storage.getMovie(up.id)).not.toBeNull();
    expect(held(at, 'up-2009/film.mkv')).toBe(true);
  });

  it('reads a film’s id under movieIds only, a show’s under seriesIds only', async () => {
    const at = fresh();
    const film = copiedFilm(at);
    const show = copiedShow(at);

    await remove(at, { movieIds: [show.id], seriesIds: [film.id] });

    expect(at.storage.getMovie(film.id)).not.toBeNull();
    expect(at.storage.getSeries(show.id)).not.toBeNull();
  });
});

describe('deletePickedTitles — then the bytes', () => {
  it('removes a copied film’s Media folder', async () => {
    const at = fresh();
    const film = copiedFilm(at);

    await remove(at, { movieIds: [film.id] });

    expect(held(at, 'coco-2017')).toBe(false);
  });

  it('removes a copied show’s Media folder', async () => {
    const at = fresh();
    const show = copiedShow(at);

    await remove(at, { seriesIds: [show.id] });

    expect(held(at, 'bluey')).toBe(false);
  });

  it('removes a title’s Media folder only once its row is gone', async () => {
    const at = fresh();
    const film = copiedFilm(at);
    const rowHeldAtRemoval: boolean[] = [];
    const watching: Media = {
      ...at.domain,
      removeTitleFolder: (folder: string) => {
        rowHeldAtRemoval.push(at.storage.getMovie(film.id) !== null);
        return at.domain.removeTitleFolder(folder);
      },
    };

    await remove(at, { movieIds: [film.id] }, watching);

    expect(rowHeldAtRemoval).toEqual([false]);
  });
});

describe('deletePickedTitles — a Delete keeps originals', () => {
  it('never touches a linked film’s files in its Library folder', async () => {
    const at = fresh();
    const film = linkedFilm(at);

    await remove(at, { movieIds: [film.id] });

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(kept(at, 'Heat (1995)/Heat.mkv')).toBe(true);
    expect(held(at, 'heat-managed')).toBe(false);
  });

  it('never touches a linked show’s episodes in its Library folder', async () => {
    const at = fresh();
    const show = linkedShow(at);

    await remove(at, { seriesIds: [show.id] });

    expect(at.storage.getSeries(show.id)).toBeNull();
    expect(kept(at, 'Arcane/Season 01/S01E01.mkv')).toBe(true);
  });

  it('records each linked title’s videos as Left-out, so a scan won’t add them again', async () => {
    const at = fresh();
    const film = linkedFilm(at);
    const show = linkedShow(at);

    await remove(at, { movieIds: [film.id], seriesIds: [show.id] });

    expect(leftOut(at)).toEqual([
      'Arcane/Season 01/S01E01.mkv',
      'Heat (1995)/Heat.mkv',
    ]);
  });
});

describe('deletePickedTitles — best-effort', () => {
  it('still deletes a title whose Media folder is already gone, and the rest of the pick', async () => {
    const at = fresh();
    const coco = copiedFilm(at, 'Coco', 'coco-2017');
    const up = copiedFilm(at, 'Up', 'up-2009');
    renameSync(join(at.media, 'coco-2017'), join(at.root, 'elsewhere'));

    await expect(
      remove(at, { movieIds: [coco.id, up.id] })
    ).resolves.toBeDefined();

    expect(at.storage.getMovie(coco.id)).toBeNull();
    expect(at.storage.getMovie(up.id)).toBeNull();
    expect(held(at, 'up-2009')).toBe(false);
  });

  it('still deletes a title whose Library folder can’t be reached, its files kept', async () => {
    const at = fresh();
    const film = linkedFilm(at);
    renameSync(at.library, join(at.root, 'Unplugged'));

    await remove(at, { movieIds: [film.id] });

    expect(at.storage.getMovie(film.id)).toBeNull();
    expect(leftOut(at)).toEqual(['Heat (1995)/Heat.mkv']);
    expect(
      existsSync(join(at.root, 'Unplugged', 'Heat (1995)', 'Heat.mkv'))
    ).toBe(true);
  });
});

describe('deletePickedTitles — the answer', () => {
  it('answers the Library tree as it now stands', async () => {
    const at = fresh();
    const film = copiedFilm(at);
    copiedShow(at);

    const answer = await remove(at, { movieIds: [film.id] });

    expect(answer).toEqual(await libraryTree(at.storage, at.media));
    expect(answer.titles.map((title) => title.title)).toEqual(['Bluey']);
  });

  it('answers the tree with an empty pick, deleting nothing', async () => {
    const at = fresh();
    copiedFilm(at);

    const answer = await remove(at, {});

    expect(answer.titles).toHaveLength(1);
  });
});
