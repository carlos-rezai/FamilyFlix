import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PosterCollage } from './PosterCollage';
import { theme } from '@/styles/theme';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';

/**
 * 89, Playlists, Phase 3 (issue #840): the **Poster collage**, a playlist's
 * first one to four titles' posters as one picture. A title without a poster
 * draws its gradient, and no Wordmark. How the tiles are laid out is checked
 * in the running app: jsdom lays nothing out.
 */

const poster = (n: number) => `/api/images/film-${n}/poster.jpg`;

/** Title `n`'s tile, its gradient's first stop `rgb(n, n, n)`. */
const tile = (n: number, posterUrl: string | null = poster(n)) => ({
  posterUrl,
  g1: `rgb(${n}, ${n}, ${n})`,
  g2: 'rgb(90, 90, 90)',
});

function draw(tiles: Array<ReturnType<typeof tile>>): HTMLElement {
  return render(
    <ThemeProvider theme={theme}>
      <PosterCollage tiles={tiles} />
    </ThemeProvider>
  ).container;
}

const posters = (root: HTMLElement) =>
  Array.from(root.querySelectorAll('img')).map((img) =>
    img.getAttribute('src')
  );

/** The first stop of every gradient painted, in order. */
const gradients = (root: HTMLElement) =>
  paintedBackgrounds(root).flatMap(
    (painted) =>
      /linear-gradient\([^,]*, (rgb\([^)]*\))/.exec(painted)?.[1] ?? []
  );

describe('PosterCollage', () => {
  it.each([1, 2, 3, 4])('draws %i posters, in order', (count) => {
    const numbers = [1, 2, 3, 4].slice(0, count);

    const root = draw(numbers.map((n) => tile(n)));

    expect(posters(root)).toEqual(numbers.map(poster));
  });

  it('draws the gradient of a title without a poster, in its place', () => {
    const root = draw([tile(1), tile(2, null), tile(3)]);

    expect(posters(root)).toEqual([poster(1), poster(3)]);
    expect(gradients(root)).toContain('rgb(2, 2, 2)');
  });

  it('draws every gradient, and no Wordmark, when none has a poster', () => {
    const root = draw([1, 2, 3, 4].map((n) => tile(n, null)));

    expect(gradients(root)).toEqual([
      'rgb(1, 1, 1)',
      'rgb(2, 2, 2)',
      'rgb(3, 3, 3)',
      'rgb(4, 4, 4)',
    ]);
    expect(root.textContent).toBe('');
  });
});
