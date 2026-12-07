import { join } from 'node:path';

import type { ShellMode } from '../shellMode/shellMode';

/** The environment the path is read from: the one override. */
export interface UserDataPathEnv {
  /** A **Spec sandbox**'s profile; honoured only by an **Unpackaged run**. */
  FAMILYFLIX_USER_DATA?: string;
}

/**
 * Pure: where this run's `userData` lives, for main to hand
 * `app.setPath('userData', ...)`, or `null` to keep Electron's own.
 *
 * - The **Installed app**: `null`, whatever the environment says.
 * - An **Unpackaged run**: `FAMILYFLIX_USER_DATA` when it is set and not
 *   empty, so each **End-to-end spec** gets its own profile and its own
 *   single-instance lock; otherwise `FamilyFlix (dev)` under `appData`.
 */
export function userDataPath(
  mode: ShellMode,
  env: UserDataPathEnv,
  appData: string
): string | null {
  if (mode === 'installed') return null;
  const override = env.FAMILYFLIX_USER_DATA;
  if (override) return override;
  return join(appData, 'FamilyFlix (dev)');
}
