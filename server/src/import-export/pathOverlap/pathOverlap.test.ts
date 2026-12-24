// @vitest-environment node
//
// 90, Drive handover, the refactor (issue #877): what keeps a path off the
// **Library folders**, one rule for the two ways onto the list, the folder add
// and a **Relocate**.
//
// `pathOverlap(storage, path, mediaPath)`: a path that is, is inside or holds
// a listed folder answers that folder's clash; one that does so to the
// **Managed media directory** answers the `media` refusal; a listed folder is
// asked first; a path clear of both answers `null`.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { pathOverlap } from './pathOverlap';

/** A library with one folder listed, `Drive/Movies`, and a media directory. */
function sandbox() {
  const root = sandboxRoot('familyflix-overlap-');
  const storage = freshStorage();
  const movies = join(root, 'Drive', 'Movies');
  storage.addLibraryFolder(movies);
  return { root, storage, movies, media: join(root, 'App', 'media') };
}

describe('pathOverlap: a listed folder', () => {
  it.each([
    ['is', 'same', ['Drive', 'Movies']],
    ['is inside', 'inside', ['Drive', 'Movies', 'Heat (1995)']],
    ['holds', 'contains', ['Drive']],
  ])('is the clash of a path that %s it', (_case, overlap, path) => {
    const { root, storage, movies, media } = sandbox();

    expect(pathOverlap(storage, join(root, ...path), media)).toEqual({
      kind: 'clash',
      clash: { overlap, folder: movies },
    });
  });
});

describe('pathOverlap: the Managed media directory', () => {
  it.each([
    ['is', ['App', 'media']],
    ['is inside', ['App', 'media', 'movies']],
    ['holds', ['App']],
  ])('refuses a path that %s it', (_case, path) => {
    const { root, storage, media } = sandbox();

    expect(pathOverlap(storage, join(root, ...path), media)).toEqual({
      kind: 'refused',
      refusal: 'media',
    });
  });

  it('is asked after the listed folders', () => {
    const { root, storage, movies, media } = sandbox();

    expect(pathOverlap(storage, root, media)).toEqual({
      kind: 'clash',
      clash: { overlap: 'contains', folder: movies },
    });
  });
});

describe('pathOverlap: a path clear of both', () => {
  it('is null', () => {
    const { root, storage, media } = sandbox();

    expect(pathOverlap(storage, join(root, 'Drive', 'Shows'), media)).toBe(
      null
    );
  });
});
