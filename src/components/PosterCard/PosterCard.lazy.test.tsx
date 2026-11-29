// 77 — Instant posters, Phase 2: "the lazy card" (issue #731).
//
// Every **Poster card** asks for its poster only once it nears the viewport,
// down a grid or along a row: its `<img>` carries `loading="lazy"` and no
// `decoding` hint. Nothing it draws changes; the art, quality tag and warm
// suites beside this one prove that.

import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PosterCard } from './PosterCard';
import { theme } from '@/styles/theme';
import { makePosterCardMovie } from '@/test-support/makePosterCardMovie/makePosterCardMovie';

const POSTER_URL = '/api/images/comet-season/poster.jpg';

function renderCard() {
  return render(
    <ThemeProvider theme={theme}>
      <PosterCard
        movie={makePosterCardMovie({ posterUrl: POSTER_URL })}
        onOpen={() => undefined}
        onToggleFavorite={() => undefined}
      />
    </ThemeProvider>
  );
}

/** The card's poster `<img>`. */
function posterImage(): HTMLImageElement {
  const card = screen.getByRole('button', { name: 'Comet Season' });
  const img = card.querySelector<HTMLImageElement>(`img[src="${POSTER_URL}"]`);
  if (img === null) throw new Error('the card draws no poster <img>');
  return img;
}

describe('PosterCard — the Lazy poster', () => {
  it('asks for its poster only once it nears the viewport', () => {
    renderCard();

    expect(posterImage().getAttribute('loading')).toBe('lazy');
  });

  it('writes no decoding hint', () => {
    renderCard();

    expect(posterImage().hasAttribute('decoding')).toBe(false);
  });
});
