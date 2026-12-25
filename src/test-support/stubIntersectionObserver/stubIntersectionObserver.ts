import { act } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';

export interface IntersectionStub {
  /** How much of every watched element is in view, 0 to 1. Starts at 1. */
  inView: (ratio: number) => void;
  /** The elements being watched now. */
  watched: () => Element[];
}

/** One live observer: what it watches, and the last threshold told of each. */
interface Watcher {
  tell: () => void;
  targets: Map<Element, number>;
}

/**
 * jsdom does no layout and has no `IntersectionObserver`. This stands in for
 * the global one, and the suite says how much is in view.
 *
 * It answers as Chromium does: once when an element is first watched, then
 * only when a threshold is crossed, and `isIntersecting` is false below the
 * lowest one. The first answer comes at once, where a browser's comes a frame
 * later.
 *
 * `stubResizeObserver`'s shape: call it inside the `describe` that needs it.
 */
export function stubIntersectionObserver(): IntersectionStub {
  const watchers = new Set<Watcher>();
  let ratio = 1;

  beforeEach(() => {
    ratio = 1;
    watchers.clear();
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        private readonly targets = new Map<Element, number>();
        private readonly thresholds: number[];
        private readonly watcher: Watcher;

        constructor(
          private readonly callback: IntersectionObserverCallback,
          { threshold = 0 }: IntersectionObserverInit = {}
        ) {
          this.thresholds = [threshold].flat().sort((a, b) => a - b);
          this.watcher = { tell: () => this.tell(), targets: this.targets };
          watchers.add(this.watcher);
        }

        private tell() {
          const crossed =
            ratio === 0
              ? 0
              : this.thresholds.filter((threshold) => threshold <= ratio)
                  .length;
          const entries = [...this.targets]
            .filter(([, last]) => last !== crossed)
            .map(([target]) => {
              this.targets.set(target, crossed);
              return {
                target,
                intersectionRatio: ratio,
                isIntersecting: crossed > 0,
              } as IntersectionObserverEntry;
            });
          if (entries.length > 0) {
            this.callback(entries, this as unknown as IntersectionObserver);
          }
        }

        observe(target: Element) {
          if (this.targets.has(target)) return;
          this.targets.set(target, -1);
          this.tell();
        }
        unobserve(target: Element) {
          this.targets.delete(target);
        }
        disconnect() {
          this.targets.clear();
        }
      }
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  return {
    inView: (next) => {
      ratio = next;
      act(() => watchers.forEach(({ tell }) => tell()));
    },
    watched: () => [...watchers].flatMap(({ targets }) => [...targets.keys()]),
  };
}
