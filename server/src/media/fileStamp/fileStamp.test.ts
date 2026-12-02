// @vitest-environment node
//
// 79, Replaced art, refactor (issue #747): the File stamp, read in one place.
//
// `fileStamp(path)` answers a file's **File stamp**, its size and `mtimeMs`
// as one `stat` reads them, or `null` for a path no file is at.
// `sameStamp(a, b)` is the change test: both size and `mtimeMs` agree.

import { describe, expect, it } from 'vitest';
import { statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { fileStamp, sameStamp } from './fileStamp';

describe('fileStamp', () => {
  it('answers a file’s size and mtimeMs as stat reads them', async () => {
    const root = sandboxRoot('familyflix-stamp-');
    const file = join(root, 'poster.jpg');
    writeFileSync(file, 'poster bytes');
    const { size, mtimeMs } = statSync(file);

    expect(await fileStamp(file)).toEqual({ size, mtimeMs });
    expect(size).toBe('poster bytes'.length);
  });

  it('answers null for a path no file is at', async () => {
    const root = sandboxRoot('familyflix-stamp-');

    expect(await fileStamp(join(root, 'poster.jpg'))).toBeNull();
  });
});

describe('sameStamp', () => {
  const stamp = { size: 12, mtimeMs: 1_700_000_000_000 };

  it('answers true when size and mtimeMs both agree', () => {
    expect(sameStamp(stamp, { ...stamp })).toBe(true);
  });

  it('answers false when only the size differs', () => {
    expect(sameStamp(stamp, { ...stamp, size: 13 })).toBe(false);
  });

  it('answers false when only the mtimeMs differs', () => {
    expect(sameStamp(stamp, { ...stamp, mtimeMs: stamp.mtimeMs + 1 })).toBe(
      false
    );
  });
});
