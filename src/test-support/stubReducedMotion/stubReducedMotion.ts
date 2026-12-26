import { vi } from 'vitest';

import { REDUCED_MOTION_QUERY } from '@/utils';

/**
 * A system that asks for **Reduced motion**: a `matchMedia` that says yes to
 * that query and no to every other. Called inside the test, or the
 * `beforeEach`, that needs it.
 *
 * The caller restores the real one (`vi.unstubAllGlobals()`).
 */
export function stubReducedMotion(): void {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === REDUCED_MOTION_QUERY,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }))
  );
}
