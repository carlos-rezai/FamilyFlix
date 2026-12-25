// @vitest-environment node
//
// 92, Moving backdrop, Phase 2 (issue #891): the backdrop clips repository,
// `backdrop_clips`' one reader and writer, through the `LibraryStorage` it is
// part of. Movies only: a series' **Clip source** is issue #893's.
//
// - `unclippedTitles()`: every movie with no **Backdrop clip** of its **Clip
//   source**, A to Z;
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
