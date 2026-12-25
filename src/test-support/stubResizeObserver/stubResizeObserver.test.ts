import { describe, it, expect, vi } from 'vitest';

import { stubResizeObserver } from './stubResizeObserver';

describe('stubResizeObserver: inside its block', () => {
  stubResizeObserver();

  it('watches an element and never reports a size', () => {
    const reported = vi.fn();
    const observer = new ResizeObserver(reported);

    observer.observe(document.body);
    observer.unobserve(document.body);
    observer.disconnect();

    expect(reported).not.toHaveBeenCalled();
  });
});

describe('stubResizeObserver: outside it', () => {
  it('leaves the global as jsdom has it', () => {
    expect('ResizeObserver' in globalThis).toBe(false);
  });
});
