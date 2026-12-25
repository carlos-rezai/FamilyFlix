import { describe, it, expect, vi, afterEach } from 'vitest';

import { prefersReducedMotion, REDUCED_MOTION_QUERY } from '@/utils';

/**
 * 92, Moving backdrop, Phase 2 (issue #892): whether the system asks for
 * reduced motion, shared by the **Welcome splash** and the **Backdrop clip**.
 */
describe('prefersReducedMotion', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function answerWith(matches: boolean) {
    const matchMedia = vi.fn((query: string) => ({ matches, media: query }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
  }

  it.each([true, false])('answers what the system says, %s', (matches) => {
    const matchMedia = answerWith(matches);

    expect(prefersReducedMotion()).toBe(matches);
    expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)');
  });

  it('exports the media query it asks', () => {
    expect(REDUCED_MOTION_QUERY).toBe('(prefers-reduced-motion: reduce)');
  });

  it('is a no where there is no matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined);

    expect(prefersReducedMotion()).toBe(false);
  });
});
