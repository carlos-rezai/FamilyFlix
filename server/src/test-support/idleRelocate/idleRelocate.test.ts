// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { idleRelocate } from './idleRelocate';

describe('idleRelocate', () => {
  it('is done looking at once', async () => {
    await expect(idleRelocate().lookForMoved()).resolves.toBeUndefined();
  });
});
