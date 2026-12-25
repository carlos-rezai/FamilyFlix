import { describe, it, expect, afterEach } from 'vitest';

import { layerOf } from './layerOf';

afterEach(() => {
  document.body.innerHTML = '';
});

/** The element marked `data-it`, in `html`. */
function within(html: string): Element {
  document.body.innerHTML = html;
  const found = document.querySelector('[data-it]');
  if (found === null) {
    throw new Error('nothing marked data-it');
  }
  return found;
}

describe('layerOf', () => {
  it('is the element’s own layer', () => {
    expect(layerOf(within('<p data-it style="z-index: 40"></p>'))).toBe(40);
  });

  it('is the layer of what holds it, whatever its own', () => {
    expect(
      layerOf(
        within(
          '<div style="z-index: 20"><p data-it style="z-index: 50"></p></div>'
        )
      )
    ).toBe(20);
  });

  it('is 0 where nothing sets one', () => {
    expect(layerOf(within('<div><p data-it></p></div>'))).toBe(0);
  });
});
