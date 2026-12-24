// @vitest-environment node
//
// 90, Drive handover, Phase 5 (issue #868): the proof of a **Moved folder**.
//
// `isMovedFolder(path, linkedVideos)`: whether more than half of up to 20 of a
// folder's **Linked videos**, spread evenly over them, lie under `path` at the
// same relative paths. No Linked videos is a no.
//
// Real files under a real temporary folder.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { isMovedFolder } from './isMovedFolder';

/** `count` Linked videos' relative paths, in order. */
const films = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => {
    const name = `Film ${String(index + 1).padStart(3, '0')}`;
    return `${name} (2001)/${name}.mkv`;
  });

/** A real folder holding a file at each relative path given. */
function folderHolding(videos: readonly string[]): string {
  const root = sandboxRoot('familyflix-moved-');
  for (const video of videos) {
    const file = join(root, video);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, 'a film');
  }
  return root;
}

describe('isMovedFolder: up to 20 Linked videos', () => {
  it('is a yes with all of them there', async () => {
    const linked = films(4);

    expect(await isMovedFolder(folderHolding(linked), linked)).toBe(true);
  });

  it('is a yes with the only one there', async () => {
    const linked = films(1);

    expect(await isMovedFolder(folderHolding(linked), linked)).toBe(true);
  });

  it('is a no with exactly half of them there', async () => {
    const linked = films(4);
    const root = folderHolding(linked.slice(0, 2));

    expect(await isMovedFolder(root, linked)).toBe(false);
  });

  it('is a yes with just over half of them there', async () => {
    const linked = films(5);
    const root = folderHolding(linked.slice(0, 3));

    expect(await isMovedFolder(root, linked)).toBe(true);
  });

  it('is a no with none of them there', async () => {
    const root = folderHolding(['Other (2010)/Other.mkv']);

    expect(await isMovedFolder(root, films(3))).toBe(false);
  });

  it('is a no with no Linked videos to go by', async () => {
    const root = folderHolding(films(3));

    expect(await isMovedFolder(root, [])).toBe(false);
  });

  it('is a no for a path nothing is at', async () => {
    const root = join(sandboxRoot('familyflix-moved-'), 'Nowhere');

    expect(await isMovedFolder(root, films(3))).toBe(false);
  });
});

describe('isMovedFolder: more than 20 Linked videos', () => {
  it('is a yes with all of them there', async () => {
    const linked = films(100);

    expect(await isMovedFolder(folderHolding(linked), linked)).toBe(true);
  });

  it('is a no when only the first 30 of 100 are there', async () => {
    const linked = films(100);
    const root = folderHolding(linked.slice(0, 30));

    expect(await isMovedFolder(root, linked)).toBe(false);
  });

  it('is a no when only the last 30 of 100 are there', async () => {
    const linked = films(100);
    const root = folderHolding(linked.slice(-30));

    expect(await isMovedFolder(root, linked)).toBe(false);
  });

  it('is a yes when the first 30 of 100 are the ones gone', async () => {
    const linked = films(100);
    const root = folderHolding(linked.slice(30));

    expect(await isMovedFolder(root, linked)).toBe(true);
  });
});
