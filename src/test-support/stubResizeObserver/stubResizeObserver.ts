import { afterEach, beforeEach, vi } from 'vitest';

/**
 * jsdom does no layout and has no `ResizeObserver`, so a component that watches
 * its own size throws as it mounts. This stands in for the global one and never
 * reports a size: what a suite says of the layout, it says itself.
 *
 * `stubImage`'s shape: call it inside the `describe` (or at the top of the
 * file) that needs it, and for the length of that block `ResizeObserver` is
 * the stub.
 */
export function stubResizeObserver(): void {
  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {
          return undefined;
        }
        unobserve() {
          return undefined;
        }
        disconnect() {
          return undefined;
        }
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });
}
