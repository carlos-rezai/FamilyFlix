// @vitest-environment node
//
// 92, Moving backdrop, Phase 2 (issue #891): the backdrop clips repository,
// `backdrop_clips`' one reader and writer, through the `LibraryStorage` it is
// part of. A series' **Clip source** (issue #893) is its first episode: the
// lowest number of the lowest season from 1 up, a special only when it has no
// other, `null` with no episode.
//
// - `unclippedTitles()`: every movie, then every series, with no **Backdrop
//   clip** of its **Clip source**, each A to Z;
// - `clipSourceOf('movie', id)`: the movie's own video, `null` for no movie;
// - `backdropClipOf('movie', id)`: its clip's **Stored path**, `null` for none
//   or for one cut from another video;
// - `recordBackdropClip(...)`: one row a title, telling no `onChange` listener.

import { describe, expect, it, vi } from 'vitest';

import type { StoredVideo } from '@/types';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';

const CLIP = 'solo-2018/backdrop.clip.mp4';
const SOLO: StoredVideo = {
  videoPath: 'solo-2018/Solo.mkv',
  videoFolderId: null,
};

function withSolo() {
  const storage = freshStorage();
  const { id } = storage.addMovie(
    newMovie({ title: 'Solo', year: 2018, videoPath: SOLO.videoPath })
  );
  return { storage, id };
}

describe('library: unclippedTitles', () => {
  it('lists the movies with no clip A to Z, whatever their case, each with its video', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Movies');
    const zulu = storage.addMovie(
      newMovie({ title: 'Zulu', videoPath: 'zulu/zulu.mp4' })
    );
    const amelie = storage.addMovie(
      newMovie({
        title: 'amelie',
        year: 2001,
        videoPath: 'Amelie (2001)/Amelie.mkv',
        videoFolderId: folder.id,
      })
    );
    const heat = storage.addMovie(
      newMovie({ title: 'Heat', year: 1995, videoPath: 'heat/heat.mp4' })
    );

    expect(storage.unclippedTitles()).toEqual([
      {
        kind: 'movie',
        id: amelie.id,
        title: 'amelie',
        year: 2001,
        videoPath: 'Amelie (2001)/Amelie.mkv',
        videoFolderId: folder.id,
      },
      {
        kind: 'movie',
        id: heat.id,
        title: 'Heat',
        year: 1995,
        videoPath: 'heat/heat.mp4',
        videoFolderId: null,
      },
      {
        kind: 'movie',
        id: zulu.id,
        title: 'Zulu',
        year: null,
        videoPath: 'zulu/zulu.mp4',
        videoFolderId: null,
      },
    ]);
  });

  it('leaves out a movie whose clip is recorded', () => {
    const { storage, id } = withSolo();
    const heat = storage.addMovie(newMovie({ title: 'Heat' }));

    storage.recordBackdropClip('movie', id, SOLO, CLIP);

    expect(storage.unclippedTitles().map((title) => title.id)).toEqual([
      heat.id,
    ]);
  });
});

describe('library: clipSourceOf', () => {
  it('answers the movie’s own video, and null for no movie', () => {
    const { storage, id } = withSolo();

    expect(storage.clipSourceOf('movie', id)).toEqual(SOLO);
    expect(storage.clipSourceOf('movie', 'nobody')).toBeNull();
  });
});

describe('library: backdropClipOf', () => {
  it('answers null for none, then the Stored path recorded', () => {
    const { storage, id } = withSolo();
    expect(storage.backdropClipOf('movie', id)).toBeNull();

    storage.recordBackdropClip('movie', id, SOLO, CLIP);

    expect(storage.backdropClipOf('movie', id)).toBe(CLIP);
  });

  it('answers null for a clip of another video, and lists its movie again', () => {
    const { storage, id } = withSolo();
    storage.recordBackdropClip('movie', id, SOLO, CLIP);

    storage.updateMovie(id, { videoPath: 'solo-2018/Solo.4K.mkv' });

    expect(storage.backdropClipOf('movie', id)).toBeNull();
    expect(storage.unclippedTitles().map((title) => title.id)).toEqual([id]);
  });

  it('takes the same path under another Library folder as another video', () => {
    const { storage, id } = withSolo();
    const folder = storage.addLibraryFolder('E:\\Movies');

    storage.recordBackdropClip(
      'movie',
      id,
      { ...SOLO, videoFolderId: folder.id },
      CLIP
    );

    expect(storage.backdropClipOf('movie', id)).toBeNull();
    expect(storage.unclippedTitles().map((title) => title.id)).toEqual([id]);
  });
});

describe('library: recordBackdropClip', () => {
  it('replaces the clip a movie already has', () => {
    const { storage, id } = withSolo();
    storage.recordBackdropClip(
      'movie',
      id,
      { videoPath: 'solo-2018/old.mkv', videoFolderId: null },
      'old/backdrop.clip.mp4'
    );

    storage.recordBackdropClip('movie', id, SOLO, CLIP);

    expect(storage.backdropClipOf('movie', id)).toBe(CLIP);
    expect(storage.unclippedTitles()).toEqual([]);
  });

  it('tells no Library change listener, for a movie in a Library folder too', () => {
    const { storage, id } = withSolo();
    const folder = storage.addLibraryFolder('E:\\Movies');
    storage.setSourceFolder(id, folder.id, 'Solo (2018)');
    const listener = vi.fn();
    storage.onChange(listener);

    storage.recordBackdropClip('movie', id, SOLO, CLIP);

    expect(storage.backdropClipOf('movie', id)).toBe(CLIP);
    expect(listener).not.toHaveBeenCalled();
  });
});

const PILOT: StoredVideo = {
  videoPath: 'harbor-2019/s01e01.mkv',
  videoFolderId: null,
};
const HARBOR_CLIP = 'harbor-2019/backdrop.clip.mp4';

/** An episode whose video's name says which it is: `harbor-2019/s01e02.mkv`. */
const episode = (season: number, number: number) => ({
  season,
  number,
  videoPath: `harbor-2019/s0${season}e0${number}.mkv`,
});

/** _Harbor_, holding the episodes given as `[season, number]`, in that order. */
function withHarbor(...episodes: [season: number, number: number][]) {
  const storage = freshStorage();
  const { id } = storage.addSeries(
    { title: 'Harbor', year: 2019, mediaFolder: 'harbor-2019' },
    episodes.map(([season, number]) => episode(season, number))
  );
  return { storage, id };
}

describe('library: a series’ Clip source', () => {
  it.each<[string, [number, number][], string]>([
    [
      'the lowest number of the lowest season, whatever order they came in',
      [
        [2, 1],
        [1, 3],
        [1, 2],
      ],
      'harbor-2019/s01e02.mkv',
    ],
    [
      'the first of season 3 when that is the lowest it has',
      [
        [4, 1],
        [3, 2],
      ],
      'harbor-2019/s03e02.mkv',
    ],
    [
      'an episode before any special',
      [
        [0, 1],
        [2, 5],
      ],
      'harbor-2019/s02e05.mkv',
    ],
    [
      'the first special when it has nothing else',
      [
        [0, 2],
        [0, 1],
      ],
      'harbor-2019/s00e01.mkv',
    ],
  ])('is %s', (_, episodes, videoPath) => {
    const { storage, id } = withHarbor(...episodes);

    expect(storage.clipSourceOf('series', id)).toEqual({
      videoPath,
      videoFolderId: null,
    });
    expect(storage.unclippedTitles()).toEqual([
      {
        kind: 'series',
        id,
        title: 'Harbor',
        year: 2019,
        videoPath,
        videoFolderId: null,
      },
    ]);
  });

  it('carries the Library folder of a linked episode', () => {
    const storage = freshStorage();
    const folder = storage.addLibraryFolder('E:\\Shows');
    const linked: StoredVideo = {
      videoPath: 'Harbor (2019)/Season 01/S01E01.mkv',
      videoFolderId: folder.id,
    };
    const { id } = storage.addSeries({ title: 'Harbor' }, [
      { season: 1, number: 1, ...linked },
    ]);

    expect(storage.clipSourceOf('series', id)).toEqual(linked);
    expect(storage.unclippedTitles()).toEqual([
      { kind: 'series', id, title: 'Harbor', year: null, ...linked },
    ]);
  });

  it('is none for a show with no episode, which is never listed, nor for no show', () => {
    const { storage, id } = withHarbor();
    const { id: solo } = storage.addMovie(newMovie({ title: 'Solo' }));

    expect(storage.clipSourceOf('series', id)).toBeNull();
    expect(storage.clipSourceOf('series', 'nobody')).toBeNull();
    expect(storage.clipSourceOf('series', solo)).toBeNull();
    expect(storage.unclippedTitles().map((title) => title.id)).toEqual([solo]);
  });
});

describe('library: a series’ Backdrop clip', () => {
  it('lists the series after the last movie, each A to Z whatever their case', () => {
    const storage = freshStorage();
    for (const title of ['Tidewater', 'amber', 'Harbor']) {
      storage.addSeries({ title }, [
        { season: 1, number: 1, videoPath: `${title}/s01e01.mkv` },
      ]);
    }
    storage.addMovie(newMovie({ title: 'Zulu' }));
    storage.addMovie(newMovie({ title: 'Heat' }));

    expect(
      storage.unclippedTitles().map(({ kind, title }) => [kind, title])
    ).toEqual([
      ['movie', 'Heat'],
      ['movie', 'Zulu'],
      ['series', 'amber'],
      ['series', 'Harbor'],
      ['series', 'Tidewater'],
    ]);
  });

  it('answers null for none, then the Stored path recorded, the show listed no more', () => {
    const { storage, id } = withHarbor([1, 1], [1, 2]);
    expect(storage.backdropClipOf('series', id)).toBeNull();

    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    expect(storage.backdropClipOf('series', id)).toBe(HARBOR_CLIP);
    expect(storage.unclippedTitles()).toEqual([]);
  });

  it('replaces the clip a series already has', () => {
    const { storage, id } = withHarbor([1, 1]);
    storage.recordBackdropClip(
      'series',
      id,
      { videoPath: 'harbor-2019/old.mkv', videoFolderId: null },
      'old/backdrop.clip.mp4'
    );

    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    expect(storage.backdropClipOf('series', id)).toBe(HARBOR_CLIP);
  });

  it('keeps the clip when a later episode or a special joins', () => {
    const { storage, id } = withHarbor([1, 1]);
    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    storage.addEpisode(id, episode(1, 2));
    storage.addEpisode(id, episode(0, 1));

    expect(storage.backdropClipOf('series', id)).toBe(HARBOR_CLIP);
    expect(storage.unclippedTitles()).toEqual([]);
  });

  it('answers null once an earlier episode joins, and lists the show with it', () => {
    const { storage, id } = withHarbor([1, 2]);
    storage.recordBackdropClip(
      'series',
      id,
      { videoPath: 'harbor-2019/s01e02.mkv', videoFolderId: null },
      HARBOR_CLIP
    );
    expect(storage.backdropClipOf('series', id)).toBe(HARBOR_CLIP);

    storage.addEpisode(id, episode(1, 1));

    expect(storage.backdropClipOf('series', id)).toBeNull();
    expect(storage.unclippedTitles()).toMatchObject([
      { kind: 'series', id, videoPath: 'harbor-2019/s01e01.mkv' },
    ]);
  });

  it('answers null once its episode is taken out, and lists the show with the next', () => {
    const { storage, id } = withHarbor([1, 1], [1, 2]);
    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);
    const pilot = storage.listEpisodes(id).find(({ number }) => number === 1);

    storage.removeEpisodes(id, [pilot?.id ?? '']);

    expect(storage.backdropClipOf('series', id)).toBeNull();
    expect(storage.unclippedTitles()).toMatchObject([
      { kind: 'series', id, videoPath: 'harbor-2019/s01e02.mkv' },
    ]);
  });

  it('takes the same path under another Library folder as another video', () => {
    const { storage, id } = withHarbor([1, 1]);
    const folder = storage.addLibraryFolder('E:\\Shows');

    storage.recordBackdropClip(
      'series',
      id,
      { ...PILOT, videoFolderId: folder.id },
      HARBOR_CLIP
    );

    expect(storage.backdropClipOf('series', id)).toBeNull();
    expect(storage.unclippedTitles().map((title) => title.id)).toEqual([id]);
  });

  it('tells no Library change listener when recorded', () => {
    const { storage, id } = withHarbor([1, 1]);
    const listener = vi.fn();
    storage.onChange(listener);

    storage.recordBackdropClip('series', id, PILOT, HARBOR_CLIP);

    expect(storage.backdropClipOf('series', id)).toBe(HARBOR_CLIP);
    expect(listener).not.toHaveBeenCalled();
  });
});
