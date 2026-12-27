// @vitest-environment node

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import type { StoredLibraryFolder } from '../../library';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import type { StoredVideo } from '@/types';
import { editedVideo } from './editedVideo';

const HEAT = 'Heat (1995)/Heat.mp4';
const BETTER = 'Heat 4K (1995)/Heat.4K.mp4';

/** One listed folder holding both of Heat's videos and a note. */
function rig() {
  const root = sandboxRoot('familyflix-edited-video-');
  const films = join(root, 'Films');
  for (const file of [
    join(films, HEAT),
    join(films, BETTER),
    join(films, 'Heat (1995)/notes.txt'),
    join(root, 'Downloads/Heat.mp4'),
  ]) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'bytes');
  }
  const folder: StoredLibraryFolder = {
    id: 'films',
    path: films,
    titleCount: 1,
    scannedAt: null,
  };
  const playback = createPlayback(join(root, 'media'), fixedSlot(null), (id) =>
    id === folder.id ? films : null
  );
  return {
    root,
    films,
    read: (held: StoredVideo | null, path: string) =>
      editedVideo([folder], playback, held, path),
  };
}

const LINKED: StoredVideo = { videoFolderId: 'films', videoPath: HEAT };

describe('editedVideo', () => {
  it('keeps the held video whose own path was sent back', () => {
    expect(rig().read(LINKED, HEAT)).toEqual({ kind: 'held' });
  });

  it('keeps a copied video whose own path was sent back', () => {
    const copied = { videoFolderId: null, videoPath: 'heat-1995/Heat.mp4' };

    expect(rig().read(copied, copied.videoPath)).toEqual({ kind: 'held' });
  });

  it('keeps the held video when its own file was picked again', () => {
    const { films, read } = rig();

    expect(read(LINKED, join(films, HEAT))).toEqual({ kind: 'held' });
  });

  it('takes a video inside a listed folder as the link it is', () => {
    const { films, read } = rig();

    expect(read(LINKED, join(films, BETTER))).toEqual({
      kind: 'picked',
      video: { videoFolderId: 'films', videoPath: BETTER },
    });
  });

  it('takes one for an episode that holds none yet', () => {
    const { films, read } = rig();

    expect(read(null, join(films, BETTER))).toMatchObject({ kind: 'picked' });
  });

  it('refuses a video outside every listed folder', () => {
    const { root, read } = rig();

    expect(read(LINKED, join(root, 'Downloads/Heat.mp4'))).toEqual({
      kind: 'refused',
      error: 'That video is not in a linked folder.',
    });
  });

  it('refuses a relative path that is not the held one', () => {
    expect(rig().read(LINKED, BETTER).kind).toBe('refused');
  });

  it('refuses a path that climbs out of the folder', () => {
    const { films, read } = rig();

    expect(read(LINKED, `${films}/../Downloads/Heat.mp4`).kind).toBe('refused');
  });

  it('refuses a file of another kind, naming it', () => {
    const { films, read } = rig();

    expect(read(LINKED, join(films, 'Heat (1995)/notes.txt'))).toEqual({
      kind: 'refused',
      error: 'Not a video file: "notes.txt"',
    });
  });

  it('refuses a video that is not there', () => {
    const { films, read } = rig();

    expect(read(LINKED, join(films, 'Heat (1995)/gone.mp4'))).toEqual({
      kind: 'refused',
      error: 'The video "gone.mp4" cannot be read.',
    });
  });
});
