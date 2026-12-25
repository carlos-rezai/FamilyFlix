import { describe, it, expect } from 'vitest';

import { stubIntersectionObserver } from './stubIntersectionObserver';

describe('stubIntersectionObserver: inside its block', () => {
  const view = stubIntersectionObserver();

  /** Watches the body at 15%, and answers what each report said. */
  function watchBody() {
    const reports: boolean[] = [];
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => reports.push(e.isIntersecting)),
      { threshold: 0.15 }
    );
    observer.observe(document.body);
    return { observer, reports };
  }

  it('reports once on watching, then only as the threshold is crossed', () => {
    const { reports } = watchBody();
    expect(reports).toEqual([true]);

    view.inView(0.5);
    expect(reports).toEqual([true]);

    view.inView(0.1);
    view.inView(0);
    expect(reports).toEqual([true, false]);

    view.inView(0.15);
    expect(reports).toEqual([true, false, true]);
  });

  it('reports an element out of view when it is first watched', () => {
    view.inView(0.1);

    expect(watchBody().reports).toEqual([false]);
  });

  it('names what is watched, and nothing once disconnected', () => {
    const { observer, reports } = watchBody();
    expect(view.watched()).toEqual([document.body]);

    observer.disconnect();
    view.inView(0);

    expect(view.watched()).toEqual([]);
    expect(reports).toEqual([true]);
  });
});

describe('stubIntersectionObserver: outside it', () => {
  it('leaves the global as jsdom has it', () => {
    expect('IntersectionObserver' in globalThis).toBe(false);
  });
});
