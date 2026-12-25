// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { idleClipSweep } from './idleClipSweep';

describe('idleClipSweep', () => {
  it('is done starting and stopping at once', async () => {
    const sweep = idleClipSweep();

    await expect(sweep.start()).resolves.toBeUndefined();
    await expect(sweep.stop()).resolves.toBeUndefined();
  });
});
