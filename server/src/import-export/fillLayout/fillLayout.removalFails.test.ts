// @vitest-environment node
//
// Issue #749: a **Replaced art** write whose old-file removal fails.
//
// A source with a new extension lands under its own name (`poster.png`) and
// the slot's old image (`poster.jpg`) goes. Once the new file is renamed into
// place the write counts as written: its **Fill record** in `recorded`, its
// `↓` line and its path in `written`, so the **Library sheet** follows. An old
// image whose removal fails stays on disk and keeps its record (records are
// only ever added), costing one Warning line that names the file,
// `⚠ Could not remove <path>`, and no `⚠ Could not write to <dir>`. The next
// fill still reads the slot as replaceable and removes it.
//
// Over a sandboxed Library folder and a real `createMedia`; `node:fs/promises`
// is wrapped only to refuse the `unlink` of a chosen file, as Windows does
// for one held open by another program.

import {
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { FileStamp } from '../../library';
import { createMedia } from '../../media/createMedia/createMedia';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { fillLayout, type HeldTitleFiles } from './fillLayout';

/** Files whose `unlink` is refused, by resolved path. */
const locked = new Set<string>();

vi.mock('node:fs/promises', async (importOriginal) => {
  const actual = await importOriginal<typeof import('node:fs/promises')>();
  const unlink: typeof actual.unlink = async (path) => {
    if (locked.has(resolve(String(path)))) {
      throw Object.assign(
        new Error(`EPERM: operation not permitted, unlink '${String(path)}'`),
        { code: 'EPERM' }
      );
    }
    return actual.unlink(path);
  };
  const wrapped = { ...actual, unlink };
  return { ...wrapped, default: wrapped };
});

beforeEach(() => {
  locked.clear();
});

const FILM = 'Heat (1995)';
const FIRST = 'heat-1995/poster.jpg';
const AGAIN = 'heat-1995/poster-2.png';

/** A file's File stamp as `stat` reads it. */
function stampOf(path: string): FileStamp {
  const { size, mtimeMs } = statSync(path);
  return { size, mtimeMs };
}

/** The film holding only its poster, from `stored`. */
const posterOnly = (stored: string): HeldTitleFiles => ({
  folder: FILM,
  poster: stored,
  backdrop: null,
  subtitles: [],
  seasons: [],
});

/**
 * The film's `poster.jpg` filled once and recorded, then its poster chosen
 * again as a `.png` and filled with the old file's removal refused.
 */
async function replacedWithRemovalRefused() {
  const sandbox = sandboxRoot('familyflix-layout-fill-removal-');
  const root = join(sandbox, 'Library');
  const mediaRoot = join(sandbox, 'media');
  for (const [stored, bytes] of [
    [FIRST, 'heat poster'],
    [AGAIN, 'heat poster, chosen again as png'],
  ]) {
    const file = join(mediaRoot, ...stored.split('/'));
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
  const images = join(root, FILM, 'Images');
  mkdirSync(join(root, FILM), { recursive: true });
  const media = createMedia(mediaRoot, unfittedArt());
  const first = await fillLayout(media, root, posterOnly(FIRST), []);
  const jpg = join(images, 'poster.jpg');
  const png = join(images, 'poster.png');
  locked.add(resolve(jpg));

  const outcome = await fillLayout(
    media,
    root,
    posterOnly(AGAIN),
    first.recorded
  );

  return { root, mediaRoot, media, images, jpg, png, first, outcome };
}

describe('fillLayout: a replace whose old-file removal fails', () => {
  it('answers poster.png as written: its record, its ↓ line and its path', async () => {
    const { mediaRoot, jpg, png, outcome } = await replacedWithRemovalRefused();

    expect(readFileSync(png, 'utf8')).toBe('heat poster, chosen again as png');
    expect(readFileSync(jpg, 'utf8')).toBe('heat poster');
    expect(outcome.written).toEqual([png]);
    expect(outcome.recorded).toEqual([
      {
        path: `${FILM}/Images/poster.png`,
        stored: AGAIN,
        source: stampOf(join(mediaRoot, 'heat-1995', 'poster-2.png')),
        written: stampOf(png),
      },
    ]);
    expect(outcome.lines).toContainEqual({
      text: `↓ poster.png  →  ${png}`,
      kind: 'scan',
    });
  });

  it('logs one Warning naming the old file, and none for the folder', async () => {
    const { jpg, outcome } = await replacedWithRemovalRefused();

    expect(outcome.lines.filter((line) => line.kind === 'warning')).toEqual([
      { text: `⚠ Could not remove ${jpg}`, kind: 'warning' },
    ]);
  });

  it('removes poster.jpg at the next fill, once removal works, from the record it kept', async () => {
    const { root, mediaRoot, media, images, png, first, outcome } =
      await replacedWithRemovalRefused();
    locked.clear();

    const next = await fillLayout(media, root, posterOnly(AGAIN), [
      ...first.recorded,
      ...outcome.recorded,
    ]);

    expect(readdirSync(images).sort()).toEqual(['poster.png']);
    expect(readFileSync(png, 'utf8')).toBe('heat poster, chosen again as png');
    expect(next.lines.filter((line) => line.kind === 'warning')).toEqual([]);
    expect(next.recorded).toEqual([
      {
        path: `${FILM}/Images/poster.png`,
        stored: AGAIN,
        source: stampOf(join(mediaRoot, 'heat-1995', 'poster-2.png')),
        written: stampOf(png),
      },
    ]);
  });
});
