// @vitest-environment node
//
// 84, End-to-end tests, Phase 1 (issue #785): the start shape sets no
// database, media or slot path, so the **Server process** inherits them from
// the launching environment; an **End-to-end spec** points them into its
// **Spec sandbox** that way. Nothing in `serverLaunch` changes, only its
// docblock says so; the check reads the source. Only the word is pinned, the
// sentence is the maintainer's.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SOURCE = readFileSync(
  fileURLToPath(new URL('./serverLaunch.ts', import.meta.url)),
  'utf8'
);

/** The docblock directly above `export function serverLaunch`. */
function docblock(): string {
  const fn = SOURCE.indexOf('export function serverLaunch(');
  expect(fn).not.toBe(-1);
  const end = SOURCE.lastIndexOf('*/', fn);
  const start = SOURCE.lastIndexOf('/**', end);
  expect(start).not.toBe(-1);
  return SOURCE.slice(start, end);
}

describe("serverLaunch's docblock: the start shape inherits its paths", () => {
  it('says the unset paths are inherited from the launching environment', () => {
    expect(docblock()).toMatch(/inherit/i);
    expect(docblock()).toMatch(/launching environment/i);
  });
});
