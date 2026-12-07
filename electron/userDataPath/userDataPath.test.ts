// @vitest-environment node
//
// 84, End-to-end tests, Phase 1 (issue #785): the `userData` seam. An
// **Unpackaged run**'s `userData` can be moved by `FAMILYFLIX_USER_DATA`, so
// each **End-to-end spec** gets its own profile and its own single-instance
// lock; the **Installed app**'s never can. `userDataPath` is pure: from the
// **Shell mode**, the environment and Electron's `appData` it answers the path
// main hands `app.setPath('userData', ...)`, or `null` to leave Electron's own.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { userDataPath } from './userDataPath';

const APP_DATA = join('C:', 'Users', 'someone', 'AppData', 'Roaming');
const DEV_DEFAULT = join(APP_DATA, 'FamilyFlix (dev)');
const SANDBOX = join('C:', 'Temp', 'familyflix-e2e-abc123', 'userData');

describe('userDataPath: the Installed app', () => {
  it('answers null when the variable is unset', () => {
    expect(userDataPath('installed', {}, APP_DATA)).toBeNull();
  });

  it('answers null when the variable is set', () => {
    expect(
      userDataPath('installed', { FAMILYFLIX_USER_DATA: SANDBOX }, APP_DATA)
    ).toBeNull();
  });
});

describe.each(['dev', 'start'] as const)(
  'userDataPath: an Unpackaged run (%s)',
  (mode) => {
    it('answers the variable when it is set', () => {
      expect(
        userDataPath(mode, { FAMILYFLIX_USER_DATA: SANDBOX }, APP_DATA)
      ).toBe(SANDBOX);
    });

    it('answers FamilyFlix (dev) under appData when the variable is unset', () => {
      expect(userDataPath(mode, {}, APP_DATA)).toBe(DEV_DEFAULT);
    });

    it('answers FamilyFlix (dev) under appData when the variable is empty', () => {
      expect(userDataPath(mode, { FAMILYFLIX_USER_DATA: '' }, APP_DATA)).toBe(
        DEV_DEFAULT
      );
    });
  }
);
