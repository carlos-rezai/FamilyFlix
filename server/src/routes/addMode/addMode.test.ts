// @vitest-environment node
//
// 94, Library sync, Phase 13 (issue #925): an import only links, so the choice
// between Link and Copy is the two add routes' own, read off their `mode`.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { LINK_REFUSAL } from '../../import-export/placeFoundVideo/placeFoundVideo';
import type { StoredLibraryFolder } from '../../library';
import { addModeOf, placeAddVideos } from './addMode';

const ROOT = join('/', 'films');
const FOLDERS: StoredLibraryFolder[] = [
  { id: 'films', path: ROOT, titleCount: 0, scannedAt: null },
];
const INSIDE = join(ROOT, 'Heat (1995)', 'heat.mkv');
const OUTSIDE = join('/', 'downloads', 'heat.mkv');

describe('addModeOf', () => {
  it.each(['link', 'copy'])('reads mode %s', (mode) => {
    expect(addModeOf(mode)).toEqual({ ok: true, value: mode });
  });

  it.each([
    ['no mode', undefined],
    ['a null mode', null],
    ['an unknown mode', 'move'],
    ['a mode in capitals', 'Link'],
    ['a mode that is not a string', 1],
  ])('refuses %s in a sentence', (_name, mode) => {
    expect(addModeOf(mode)).toEqual({
      ok: false,
      error: 'Mode must be link or copy.',
    });
  });
});

describe('placeAddVideos', () => {
  it('links a found video in link, and refuses one under no listed folder', () => {
    expect(placeAddVideos(FOLDERS, [undefined, INSIDE], 'link')).toEqual({
      kind: 'placed',
      placed: [
        null,
        { videoPath: 'Heat (1995)/heat.mkv', videoFolderId: 'films' },
      ],
    });
    expect(placeAddVideos(FOLDERS, [OUTSIDE], 'link')).toEqual({
      kind: 'refused',
      error: LINK_REFUSAL,
    });
  });

  it('answers every null in copy, inside a listed folder or out', () => {
    expect(
      placeAddVideos(FOLDERS, [INSIDE, OUTSIDE, undefined], 'copy')
    ).toEqual({ kind: 'placed', placed: [null, null, null] });
  });
});
