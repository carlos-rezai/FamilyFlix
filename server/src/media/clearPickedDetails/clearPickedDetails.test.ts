// @vitest-environment node
//
// 85, Library tree, Phase 5 (issue #798): the bulk **Clear details** domain
// unit: every title of a **Pick** (a `TitlePick`, `{ movieIds, seriesIds }`)
// cleared as the single route did it, **row first, then bytes, best-effort**:
// the row's clear commits, then each Stored path it let go is removed from
// managed storage, a removal that fails swallowed. A title whose Library folder
// can't be reached is still cleared, and a linked original is never touched. It
// answers the **Library tree** as it now stands, `media/libraryTree`'s read.
//
// Over a real `:memory:` library, a sandboxed media root and a sandboxed
// Library folder, `libraryTree`'s harness.

import { existsSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { createMedia } from '../createMedia/createMedia';
import { libraryTree } from '../libraryTree/libraryTree';
import { clearPickedDetails } from './clearPickedDetails';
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
  const root = sandboxRoot('familyflix-clear-picked-');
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

const clear = (at: Fresh, pick: Partial<TitlePick>) =>
  clearPickedDetails(at.storage, at.domain, at.media, {
    movieIds: [],
    seriesIds: [],
    ...pick,
  });

/** A copied film a Fetch details has filled, every file on disk. */
function matchedFilm(at: Fresh, title = 'Coco', folder = 'coco-2017') {
  for (const file of [
    'film.mkv',
    'film.en.srt',
    'poster.jpg',
    'backdrop.jpg',
  ]) {
    place(at.media, `${folder}/${file}`);
  }
  const film = at.storage.addMovie({
    title,
    videoPath: `${folder}/film.mkv`,
    mediaFolder: folder,
    subtitles: [{ path: `${folder}/film.en.srt`, language: 'English' }],
  });
  at.storage.enrichMovie(film.id, {
    tmdbId: 354912,
    year: 2017,
    synopsis: 'A boy in the Land of the Dead.',
    posterPath: `${folder}/poster.jpg`,
    backdropPath: `${folder}/backdrop.jpg`,
  });
  return film;
}

/**
 * A copied show a Fetch details has filled: its art, a Season poster and a
 * Still.
 */
function matchedShow(at: Fresh) {
  for (const file of [
    'bluey/season-01/e01.mkv',
    'bluey/poster.jpg',
    'bluey/backdrop.jpg',
    'bluey/S01-poster.jpg',
    'bluey/season-01/e01.jpg',
  ]) {
    place(at.media, file);
  }
  const show = at.storage.addSeries({ title: 'Bluey', mediaFolder: 'bluey' }, [
    { season: 1, number: 1, videoPath: 'bluey/season-01/e01.mkv' },
  ]);
  at.storage.enrichSeries(show.id, {
    tmdbId: 82728,
    year: 2018,
    endYear: 2024,
    posterPath: 'bluey/poster.jpg',
    backdropPath: 'bluey/backdrop.jpg',
  });
  at.storage.setSeasonPoster(show.id, 1, 'bluey/S01-poster.jpg');
  const [episode] = at.storage.listEpisodes(show.id);
  at.storage.enrichEpisode(episode!.id, {
    title: 'Magic Xylophone',
    stillPath: 'bluey/season-01/e01.jpg',
    stillSource: 'tmdb',
  });
  return show;
}

/** A film linked where it lies in the Library folder, its art copied in. */
function linkedFilm(at: Fresh) {
  place(at.library, 'Heat (1995)/Heat.mkv');
  place(at.media, 'heat-1995/poster.jpg');
  const film = at.storage.addMovie({
    title: 'Heat',
    videoPath: 'Heat (1995)/Heat.mkv',
    videoFolderId: at.folderId,
    mediaFolder: 'heat-1995',
  });
  at.storage.setSourceFolder(film.id, at.folderId, 'Heat (1995)');
  at.storage.enrichMovie(film.id, {
    tmdbId: 949,
    year: 1995,
    posterPath: 'heat-1995/poster.jpg',
  });
  return film;
}

describe('clearPickedDetails — the rows', () => {
  it('clears a one-title pick’s film', async () => {
    const at = fresh();
    const film = matchedFilm(at);

    await clear(at, { movieIds: [film.id] });

    const cleared = at.storage.getMovie(film.id)!;
    expect(cleared.tmdbId).toBeNull();
    expect(cleared.synopsis).toBeNull();
    expect(cleared.posterPath).toBeNull();
  });

  it('clears every title of a pick, both kinds', async () => {
    const at = fresh();
    const film = matchedFilm(at);
    const show = matchedShow(at);

    await clear(at, { movieIds: [film.id], seriesIds: [show.id] });

    expect(at.storage.getMovie(film.id)?.tmdbId).toBeNull();
    expect(at.storage.getSeries(show.id)?.tmdbId).toBeNull();
  });

  it('leaves a title the pick does not name as it was', async () => {
    const at = fresh();
    const coco = matchedFilm(at, 'Coco', 'coco-2017');
    const up = matchedFilm(at, 'Up', 'up-2009');

    await clear(at, { movieIds: [coco.id] });

    expect(at.storage.getMovie(up.id)?.tmdbId).toBe(354912);
    expect(held(at, 'up-2009/poster.jpg')).toBe(true);
  });

  it('reads a film’s id under movieIds only, a show’s under seriesIds only', async () => {
    const at = fresh();
    const film = matchedFilm(at);
    const show = matchedShow(at);

    await clear(at, { movieIds: [show.id], seriesIds: [film.id] });

    expect(at.storage.getMovie(film.id)?.tmdbId).toBe(354912);
    expect(at.storage.getSeries(show.id)?.tmdbId).toBe(82728);
  });
});

describe('clearPickedDetails — then the bytes', () => {
  it('removes a film’s let-go poster and backdrop, keeping its video and subtitles', async () => {
    const at = fresh();
    const film = matchedFilm(at);

    await clear(at, { movieIds: [film.id] });

    expect(held(at, 'coco-2017/poster.jpg')).toBe(false);
    expect(held(at, 'coco-2017/backdrop.jpg')).toBe(false);
    expect(held(at, 'coco-2017/film.mkv')).toBe(true);
    expect(held(at, 'coco-2017/film.en.srt')).toBe(true);
  });

  it('removes a show’s art, Season poster and Still, keeping its episode’s video', async () => {
    const at = fresh();
    const show = matchedShow(at);

    await clear(at, { seriesIds: [show.id] });

    for (const file of [
      'bluey/poster.jpg',
      'bluey/backdrop.jpg',
      'bluey/S01-poster.jpg',
      'bluey/season-01/e01.jpg',
    ]) {
      expect(held(at, file)).toBe(false);
    }
    expect(held(at, 'bluey/season-01/e01.mkv')).toBe(true);
  });

  it('never touches a linked title’s files in its Library folder', async () => {
    const at = fresh();
    const film = linkedFilm(at);

    await clear(at, { movieIds: [film.id] });

    expect(existsSync(join(at.library, 'Heat (1995)/Heat.mkv'))).toBe(true);
    expect(held(at, 'heat-1995/poster.jpg')).toBe(false);
  });
});

describe('clearPickedDetails — best-effort', () => {
  it('still clears a row whose let-go file is already gone, and the rest of the pick', async () => {
    const at = fresh();
    const coco = matchedFilm(at, 'Coco', 'coco-2017');
    const up = matchedFilm(at, 'Up', 'up-2009');
    at.storage.enrichMovie(coco.id, { posterPath: 'coco-2017/missing.jpg' });

    await expect(
      clear(at, { movieIds: [coco.id, up.id] })
    ).resolves.toBeDefined();

    expect(at.storage.getMovie(coco.id)?.posterPath).toBeNull();
    expect(at.storage.getMovie(up.id)?.tmdbId).toBeNull();
    expect(held(at, 'up-2009/poster.jpg')).toBe(false);
  });

  it('clears the row first: one whose let-go file can’t be removed is still cleared', async () => {
    const at = fresh();
    const film = matchedFilm(at);
    // A directory where the poster should be: an unlink that fails.
    mkdirSync(join(at.media, 'coco-2017/stuck.jpg'));
    place(at.media, 'coco-2017/stuck.jpg/inside');
    at.storage.enrichMovie(film.id, { posterPath: 'coco-2017/stuck.jpg' });

    await clear(at, { movieIds: [film.id] });

    expect(at.storage.getMovie(film.id)?.posterPath).toBeNull();
    expect(at.storage.getMovie(film.id)?.tmdbId).toBeNull();
    expect(held(at, 'coco-2017/backdrop.jpg')).toBe(false);
  });

  it('still clears a title whose Library folder can’t be reached', async () => {
    const at = fresh();
    const film = linkedFilm(at);
    renameSync(at.library, join(at.root, 'Unplugged'));

    await clear(at, { movieIds: [film.id] });

    expect(at.storage.getMovie(film.id)?.tmdbId).toBeNull();
    expect(at.storage.getMovie(film.id)?.posterPath).toBeNull();
    expect(held(at, 'heat-1995/poster.jpg')).toBe(false);
  });
});

describe('clearPickedDetails — the answer', () => {
  it('answers the Library tree as it now stands', async () => {
    const at = fresh();
    const film = matchedFilm(at);
    matchedShow(at);

    const answer = await clear(at, { movieIds: [film.id] });

    expect(answer).toEqual(await libraryTree(at.storage, at.media));
    expect(answer.titles.map((title) => [title.title, title.details])).toEqual([
      ['Bluey', 'matched'],
      ['Coco', 'none'],
    ]);
  });

  it('answers the tree with an empty pick, clearing nothing', async () => {
    const at = fresh();
    const film = matchedFilm(at);

    const answer = await clear(at, {});

    expect(answer.titles).toHaveLength(1);
    expect(at.storage.getMovie(film.id)?.tmdbId).toBe(354912);
  });
});
