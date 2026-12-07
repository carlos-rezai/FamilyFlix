// @vitest-environment node
//
// 84, End-to-end tests, Phase 1 (issue #785): main moves `userData` only from
// `userDataPath`'s answer. `main.ts` is wiring, so the check reads its source:
// it asks the unit with the **Shell mode**, the environment and `appData`,
// calls `app.setPath('userData', ...)` only when the answer is a path, and does
// so before `shellPaths` reads `userData` and before the single-instance lock
// (which follows `userData`) is asked for. The dev default lives in the unit
// alone.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const MAIN = readFileSync(
  fileURLToPath(new URL('./main.ts', import.meta.url)),
  'utf8'
);

describe('main.ts: userData comes from userDataPath', () => {
  it('imports userDataPath from its unit', () => {
    expect(MAIN).toMatch(
      /import \{[^}]*\buserDataPath\b[^}]*\} from '\.\/userDataPath\/userDataPath';/
    );
  });

  it("asks it with the mode, the environment and Electron's appData", () => {
    expect(MAIN).toMatch(
      /userDataPath\(\s*mode,\s*process\.env,\s*app\.getPath\('appData'\)\s*\)/
    );
  });

  it('no longer spells the dev default itself', () => {
    expect(MAIN).not.toContain('FamilyFlix (dev)');
  });

  it('sets userData once, guarded by the answer, not by the mode', () => {
    const sets = MAIN.match(/app\.setPath\(\s*'userData'/g) ?? [];
    expect(sets).toHaveLength(1);
    expect(MAIN).not.toMatch(
      /if \(mode !== 'installed'\) \{\s*app\.setPath\(\s*'userData'/
    );
  });

  it('sets userData before shellPaths reads it and before the lock', () => {
    const set = MAIN.indexOf("app.setPath('userData'");
    const paths = MAIN.indexOf('shellPaths(mode');
    const lock = MAIN.indexOf('app.requestSingleInstanceLock()');
    const ask = MAIN.indexOf('userDataPath(mode');
    expect(ask).not.toBe(-1);
    expect(set).not.toBe(-1);
    expect(paths).not.toBe(-1);
    expect(lock).not.toBe(-1);
    expect(ask).toBeLessThan(set);
    expect(set).toBeLessThan(paths);
    expect(set).toBeLessThan(lock);
  });
});
