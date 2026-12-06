import { describe, it, expect, afterEach } from 'vitest';

import { STAR_PATH, drawnStars, starFilled, starFills } from './drawnStars';

function star(id: string, first: string, second: string, d = STAR_PATH) {
  return `<svg><defs><linearGradient id="${id}"><stop offset="${first}"></stop><stop offset="${second}"></stop></linearGradient></defs><path d="${d}" fill="url(#${id})"></path></svg>`;
}

function build(html: string): HTMLElement {
  document.body.innerHTML = html;
  return document.body;
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('drawnStars', () => {
  it('finds the SVGs that draw the star, and no other SVG', () => {
    const root = build(
      star(':a:', '100%', '100%') +
        '<svg><path d="M0 0h24"></path></svg>' +
        star(':b:', '0%', '0%')
    );

    expect(drawnStars(root)).toHaveLength(2);
  });
});

describe('starFilled', () => {
  it('reads the offset both stops share, as a percent', () => {
    const root = build(star(':a:', '70%', '70%'));

    expect(starFilled(drawnStars(root)[0])).toBe(70);
  });

  it('reads a fractional offset as a percent too', () => {
    const root = build(star(':a:', '0.5', '0.5'));

    expect(starFilled(drawnStars(root)[0])).toBe(50);
  });

  it('refuses stops that sit apart, which draw a blend, not a split', () => {
    const root = build(star(':a:', '40%', '60%'));

    expect(() => starFilled(drawnStars(root)[0])).toThrow(/apart/);
  });

  it('refuses a star whose fill points at no gradient of its own', () => {
    const root = build(
      `<svg><path d="${STAR_PATH}" fill="url(#elsewhere)"></path></svg>`
    );

    expect(() => starFilled(drawnStars(root)[0])).toThrow(/no gradient/);
  });
});

describe('starFills', () => {
  it('reads each star left to right', () => {
    const root = build(
      star(':a:', '100%', '100%') +
        star(':b:', '50%', '50%') +
        star(':c:', '0%', '0%')
    );

    expect(starFills(root)).toEqual([100, 50, 0]);
  });
});
