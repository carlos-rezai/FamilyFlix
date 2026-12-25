// @vitest-environment node
//
// 92 — Moving backdrop, Phase 2: "the cut" (issue #890).
//
// `clipArgs(file, atSeconds)` is the argv one **Backdrop clip** is cut with,
// beside `frameArgs`: input seeking, `CLIP_SECONDS` of picture out of one
// fade more read, the last `CLIP_FADE_SECONDS` faded into the first so the
// file loops, at most 1280 wide and never enlarged, 24 frames a second, no
// audio track, always the software encoder on two threads, a fragmented MP4
// written to stdout.

import { describe, expect, it } from 'vitest';

import { CLIP_FADE_SECONDS, CLIP_SECONDS, clipArgs } from './clipArgs';

const FILE = 'D:\\Films\\Solo (2018)\\Solo.mkv';

const args = () => clipArgs(FILE, 1367.5);

/** The value handed to a flag. */
const valueOf = (argv: string[], flag: string): string =>
  argv[argv.indexOf(flag) + 1];

/** The filter graph, one entry per chain. */
const chains = (): string[] => valueOf(args(), '-filter_complex').split(';');

describe('clipArgs', () => {
  it('is ten seconds with a one-second fade', () => {
    expect(CLIP_SECONDS).toBe(10);
    expect(CLIP_FADE_SECONDS).toBe(1);
  });

  it('seeks on the input: -ss comes before -i', () => {
    const argv = args();

    expect(valueOf(argv, '-ss')).toBe('1367.5');
    expect(valueOf(argv, '-i')).toBe(FILE);
    expect(argv.indexOf('-ss')).toBeGreaterThanOrEqual(0);
    expect(argv.indexOf('-ss')).toBeLessThan(argv.indexOf('-i'));
  });

  it('reads no more than the clip and its fade, 11 seconds, of the input', () => {
    const argv = args();

    expect(valueOf(argv, '-t')).toBe('11');
    expect(argv.indexOf('-t')).toBeLessThan(argv.indexOf('-i'));
  });

  it('carries no audio and no subtitles', () => {
    const argv = args();

    expect(argv).toContain('-an');
    expect(argv).toContain('-sn');
    expect(argv).not.toContain('-c:a');
  });

  it('fades the last second into the first', () => {
    // The clip starts a second in and ends on the second it skipped, so its
    // last picture is the one just before its first.
    const head = chains().find((chain) => chain.includes('trim=end=1'));
    const body = chains().find((chain) => chain.includes('trim=start=1'));
    const fade = chains().find((chain) => chain.includes('xfade='));
    const outputOf = (chain: string | undefined): string | undefined =>
      chain?.match(/\[[^\]]+\]$/)?.[0];

    expect(outputOf(head)).toBeDefined();
    expect(outputOf(body)).toBeDefined();
    expect(fade).toContain(`${outputOf(body)}${outputOf(head)}xfade=`);
    expect(fade).toContain('duration=1');
    expect(fade).toContain('offset=9');
    expect(valueOf(args(), '-map')).toBe(outputOf(fade));
  });

  it('is 4:2:0 after the fade too, which widens it to 4:4:4 (issue #896)', () => {
    const fade = chains().find((chain) => chain.includes('xfade='));

    expect(fade).toMatch(/xfade=[^,]*,format=yuv420p\[/);
  });

  it('is 1280 wide at most, never enlarged, 24 frames a second', () => {
    const graph = valueOf(args(), '-filter_complex');

    expect(graph).toMatch(/scale=[^;]*min\(1280,iw\)/);
    expect(graph).toContain('fps=24');
  });

  it('names the software encoder, on two threads', () => {
    const argv = args();

    expect(valueOf(argv, '-c:v')).toBe('libx264');
    expect(valueOf(argv, '-threads')).toBe('2');
    // After `-i`, where it bounds the encoder and not the reading.
    expect(argv.indexOf('-threads')).toBeGreaterThan(argv.indexOf('-i'));
  });

  it('writes an MP4 a pipe can carry to stdout', () => {
    const argv = args();

    // An ordinary MP4 is finished by seeking back, which a pipe cannot do.
    expect(valueOf(argv, '-movflags')).toContain('frag_keyframe');
    expect(valueOf(argv, '-movflags')).toContain('empty_moov');
    expect(valueOf(argv, '-f')).toBe('mp4');
    expect(argv[argv.length - 1]).toBe('pipe:1');
  });
});
