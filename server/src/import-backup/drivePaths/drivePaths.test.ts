// @vitest-environment node
//
// 90, Drive handover, Phase 6 (issue #870): where a drive may be now.
//
// `drivePaths(path, platform)`: the same path under every other drive letter.
// None for a network path, which has no letter, and none off Windows.

import { describe, expect, it } from 'vitest';

import { drivePaths } from './drivePaths';

/** Every drive letter but the one given. */
const lettersBut = (letter: string): string[] =>
  [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].filter((other) => other !== letter);

const sorted = (paths: readonly string[]): string[] => [...paths].sort();

describe('drivePaths on Windows', () => {
  it('gives a folder on a drive under every other letter', () => {
    expect(sorted(drivePaths('E:\\Family\\Movies', 'win32'))).toEqual(
      lettersBut('E').map((letter) => `${letter}:\\Family\\Movies`)
    );
  });

  it("gives a drive's root as every other drive's root", () => {
    expect(sorted(drivePaths('E:\\', 'win32'))).toEqual(
      lettersBut('E').map((letter) => `${letter}:\\`)
    );
  });

  it('leaves out its own letter when listed in lower case', () => {
    expect(sorted(drivePaths('e:\\Movies', 'win32'))).toEqual(
      lettersBut('E').map((letter) => `${letter}:\\Movies`)
    );
  });

  it('gives none for a network path', () => {
    expect(drivePaths('\\\\nas\\films\\Movies', 'win32')).toEqual([]);
  });
});

describe('drivePaths off Windows', () => {
  it('gives none', () => {
    expect(drivePaths('/media/family/Movies', 'linux')).toEqual([]);
    expect(drivePaths('E:\\Movies', 'linux')).toEqual([]);
  });
});
