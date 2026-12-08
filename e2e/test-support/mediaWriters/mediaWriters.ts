import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const run = promisify(execFile);

/** FFmpeg's quiet start: no banner, errors only. */
const QUIET = ['-hide_banner', '-loglevel', 'error'];

/**
 * Writes a short, real H.264/AAC clip at `path` with `ffmpeg`, over any file
 * already there. The committed fixture video is a 128-byte stub with no
 * tracks, enough for the importer's suites but not for a `<video>` to play;
 * a spec writes the clip over its **Spec sandbox**'s copy, so the fixture
 * itself is never touched.
 */
export async function writePlayableClip(
  ffmpeg: string,
  path: string
): Promise<void> {
  await run(ffmpeg, [
    ...QUIET,
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=30:size=320x240:rate=25',
    '-f',
    'lavfi',
    '-i',
    'sine=duration=30',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    path,
  ]);
}

/**
 * A tiny real JPEG's bytes, written by `ffmpeg` to its stdout: art a **Fake
 * TMDB server** can answer for every path its script names.
 */
export async function tinyJpeg(ffmpeg: string): Promise<Buffer> {
  const { stdout } = await run(
    ffmpeg,
    [
      ...QUIET,
      '-f',
      'lavfi',
      '-i',
      'color=c=steelblue:s=200x300',
      '-frames:v',
      '1',
      '-c:v',
      'mjpeg',
      '-f',
      'image2pipe',
      '-',
    ],
    { encoding: 'buffer' }
  );
  return stdout;
}
