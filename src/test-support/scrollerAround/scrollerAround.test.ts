import { describe, it, expect, afterEach } from 'vitest';

import { gutterAround, scrollerAround } from './scrollerAround';

afterEach(() => {
  document.body.replaceChildren();
});

/** A box inside `parent`, with `css` as its own style. */
function box(css: string, parent: HTMLElement = document.body): HTMLElement {
  const element = document.createElement('div');
  element.setAttribute('style', css);
  parent.append(element);
  return element;
}

describe('scrollerAround', () => {
  it('answers the nearest vertical scroller, not one further out', () => {
    const page = box('overflow-y: auto');
    const list = box('overflow-y: scroll', page);

    expect(scrollerAround(box('', list))).toBe(list);
    expect(scrollerAround(list)).toBe(list);
    expect(scrollerAround(box('', page))).toBe(page);
  });

  it('throws when nothing around the element scrolls', () => {
    expect(() => scrollerAround(box(''))).toThrow('No vertical scroller');
  });
});

describe('gutterAround', () => {
  it('answers no gutter for a scroller that holds none', () => {
    expect(gutterAround(box('overflow-y: auto'))).toBe('');
  });
});
