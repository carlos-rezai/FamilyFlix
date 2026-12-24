import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

import type { SandboxEnv, SpecSandbox } from '../specSandbox/specSandbox';

/**
 * A second PC in the same sandbox: an install of its own, with an empty
 * library, sharing nothing with the first but the bundled FFmpeg. What a drive
 * carried from one machine to the other is opened on.
 */
export async function anotherPc(
  sandbox: SpecSandbox,
  name: string
): Promise<SandboxEnv> {
  const root = join(sandbox.root, name);
  const env: SandboxEnv = {
    ...sandbox.env,
    FAMILYFLIX_USER_DATA: join(root, 'userData'),
    FAMILYFLIX_DB_PATH: join(root, 'familyflix.db'),
    FAMILYFLIX_MEDIA_PATH: join(root, 'media'),
    FAMILYFLIX_COMPONENT_PATH: join(root, 'playback-component'),
  };
  await mkdir(env.FAMILYFLIX_USER_DATA, { recursive: true });
  return env;
}
