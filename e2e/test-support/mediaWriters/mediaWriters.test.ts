// @vitest-environment node
//
// 84, End-to-end tests, the refactor (issue #792): the media writers, the
// harness's FFmpeg-made media. The committed fixtures hold a 128-byte stub
// video and no art, so a spec that plays a film or serves a poster asks the
// bundled FFmpeg for real ones. `writePlayableClip(ffmpeg, path)` writes a
// short H.264/AAC MP4 at `path`; `tinyJpeg(ffmpeg)` answers a small JPEG's
// bytes. Proved by what they write, with no FFprobe: an MP4 opens on its
// `ftyp` box, a JPEG starts `FF D8` and ends `FF D9`.
//
// `e2e/` imports nothing of the app: the bundled FFmpeg is found by path.

import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { bundledFfmpeg } from '../specSandbox/specSandbox';
import { tinyJpeg, writePlayableClip } from './mediaWriters';

/** The committed fixture's size: what a playable clip must outgrow. */
const STUB_BYTES = 128;

const dirs: string[] = [];

afterEach(async () => {
  await Promise.all(
    dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true }))
  );
});

async function scratch(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'familyflix-media-writers-'));
  dirs.push(dir);
  return dir;
}

describe('writePlayableClip: a real MP4 where the stub was', () => {
  it('writes an MP4, opening on its ftyp box, larger than the stub', async () => {
    const path = join(await scratch(), 'video.mp4');

    await writePlayableClip(bundledFfmpeg, path);

    const bytes = await readFile(path);
    expect(bytes.subarray(4, 8).toString('latin1')).toBe('ftyp');
    expect(bytes.length).toBeGreaterThan(STUB_BYTES);
  });

  it('writes over a file already at the path', async () => {
    const path = join(await scratch(), 'video.mp4');
    await writeFile(path, Buffer.alloc(STUB_BYTES));

    await writePlayableClip(bundledFfmpeg, path);

    const bytes = await readFile(path);
    expect(bytes.subarray(4, 8).toString('latin1')).toBe('ftyp');
    expect(bytes.length).toBeGreaterThan(STUB_BYTES);
  });
}, 60_000);

describe("tinyJpeg: a small JPEG's bytes", () => {
  it('starts FF D8 and ends FF D9', async () => {
    const bytes = await tinyJpeg(bundledFfmpeg);

    expect([...bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);
    expect([...bytes.subarray(-2)]).toEqual([0xff, 0xd9]);
  });
}, 60_000);
