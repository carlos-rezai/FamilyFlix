// @vitest-environment node
//
// The second PC of a **Drive handover** spec: an environment of its own inside
// the **Spec sandbox**, sharing only the bundled FFmpeg with the first.

import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { isAbsolute, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { specSandbox, type SpecSandbox } from '../specSandbox/specSandbox';
import { anotherPc } from './anotherPc';

const made: SpecSandbox[] = [];

afterEach(async () => {
  for (const sandbox of made.splice(0)) {
    await rm(sandbox.root, { recursive: true, force: true });
  }
});

function isInside(root: string, path: string): boolean {
  const rel = relative(root, path);
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
}

describe('anotherPc', () => {
  it('shares only the bundled FFmpeg with the first PC, inside the sandbox', async () => {
    const sandbox = await specSandbox();
    made.push(sandbox);

    const { FAMILYFLIX_FFMPEG_PATH, ...own } = await anotherPc(
      sandbox,
      'their-pc'
    );

    expect(FAMILYFLIX_FFMPEG_PATH).toBe(sandbox.env.FAMILYFLIX_FFMPEG_PATH);
    const firstPaths = Object.values(sandbox.env);
    for (const [key, path] of Object.entries(own)) {
      expect(isInside(sandbox.root, path), `${key} = ${path}`).toBe(true);
      expect(firstPaths).not.toContain(path);
    }
    expect(existsSync(own.FAMILYFLIX_USER_DATA)).toBe(true);
  });
});
