// @vitest-environment node
//
// 92 — Moving backdrop, Phase 2: "the cut" (issue #890).
//
// `spawn(args, options?)` takes an options object: `input`, handed in as its
// stdin, and `background`, which runs the process below normal priority so a
// film being played or converted goes first. Every other spawn keeps the
// priority of the server that started it.
//
// No FFmpeg here: Node itself stands in for the binary, and says what priority
// it was given and what it read off its stdin.

import { constants, getPriority } from 'node:os';
import { join } from 'node:path';
import type { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';

import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';

import { ffmpegComponent, type PlaybackComponent } from './ffmpegComponent';

const componentOver = (binary: string): PlaybackComponent =>
  ffmpegComponent(
    { ffmpeg: binary, ffprobe: binary },
    { encoders: () => null, decoders: () => null, runs: () => false }
  );

const node = () => componentOver(process.execPath);

/**
 * Prints the priority it runs at: at once when it is below normal, else after
 * half a second, since the priority is set on a process already started.
 */
const PRINT_PRIORITY = [
  '-e',
  `const { getPriority } = require('node:os');
   const started = Date.now();
   const look = () => {
     const priority = getPriority();
     if (priority > 0 || Date.now() - started > 500) {
       process.stdout.write(String(priority));
     } else {
       setTimeout(look, 20);
     }
   };
   look();`,
];

/** Writes back whatever it is handed. */
const ECHO = ['-e', 'process.stdin.pipe(process.stdout)'];

async function textOf(stream: Readable): Promise<string> {
  let text = '';
  for await (const chunk of stream) {
    text += String(chunk);
  }
  return text;
}

describe('ffmpegComponent.spawn: its options', () => {
  it('runs a background process below normal priority', async () => {
    const running = node().spawn(PRINT_PRIORITY, { background: true });

    expect(Number(await textOf(running.stdout))).toBe(
      constants.priority.PRIORITY_BELOW_NORMAL
    );
    expect(await running.exited).toBe(0);
  }, 30_000);

  it('leaves every other spawn at the priority of the server', async () => {
    const plain = node().spawn(PRINT_PRIORITY);
    const fit = node().spawn(PRINT_PRIORITY, { input: Buffer.from('art') });

    expect(Number(await textOf(plain.stdout))).toBe(getPriority());
    expect(Number(await textOf(fit.stdout))).toBe(getPriority());
  }, 30_000);

  it('hands the input in as its stdin', async () => {
    const running = node().spawn(ECHO, { input: Buffer.from('a picture') });

    expect(await textOf(running.stdout)).toBe('a picture');
    expect(await running.exited).toBe(0);
  }, 30_000);

  it('does not throw for a background binary that will not start', async () => {
    const gone = join(sandboxRoot('familyflix-spawn-'), 'no-ffmpeg-here');

    const running = componentOver(gone).spawn([], { background: true });

    expect(await running.exited).toBeNull();
  }, 30_000);
});
