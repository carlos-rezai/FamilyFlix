// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { idleLayoutFill } from './idleLayoutFill';

describe('idleLayoutFill', () => {
  it('writes nothing and logs nothing for any title', async () => {
    await expect(idleLayoutFill().fill('any-title')).resolves.toEqual({
      written: [],
      lines: [],
    });
  });

  // 78, Reset round trip, Phase 1 (issue #736): the **Touched fill**'s two
  // methods, doing nothing.
  it('notes a touch and does nothing with it', () => {
    expect(() => idleLayoutFill().touch(['any-title'])).not.toThrow();
  });

  it('flushes at once, filling nothing', async () => {
    const fill = idleLayoutFill();
    fill.touch(['any-title']);

    await expect(fill.flush()).resolves.toBeUndefined();
  });
});
