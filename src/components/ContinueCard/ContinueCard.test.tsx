import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ContinueCard } from './ContinueCard';
import { theme } from '@/styles/theme';
import type { ContinueCardMovie } from '@/types';
import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { makeContinueCardMovie } from '@/test-support/makeContinueCardMovie/makeContinueCardMovie';

const movie = makeContinueCardMovie();

function renderCard(
  overrides: { onOpen?: () => void; movie?: ContinueCardMovie } = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <ContinueCard
        movie={overrides.movie ?? movie}
        onOpen={overrides.onOpen ?? (() => undefined)}
      />
    </ThemeProvider>
  );
}

describe('ContinueCard', () => {
  it('shows the movie title', () => {
    const { getByText } = renderCard();

    expect(getByText('Comet Season')).toBeTruthy();
  });

  it('shows the resume label exactly as the mapper built it', () => {
    const { getByText } = renderCard();

    expect(getByText('Resume · 1:13 of 1:55')).toBeTruthy();
  });

  it('fills the progress track to the model percent', () => {
    const { getByRole } = renderCard();

    expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('64');
  });

  it('clamps a percent past the end of the movie to 100', () => {
    const { getByRole } = renderCard({ movie: { ...movie, progress: 150 } });

    expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('clamps a negative percent to an empty track', () => {
    const { getByRole } = renderCard({ movie: { ...movie, progress: -20 } });

    expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });

  it('calls onOpen when the tile is clicked', () => {
    const onOpen = vi.fn();
    const { container } = renderCard({ onOpen });

    fireEvent.click(container.firstChild as Element);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('offers no favorite control anywhere on the tile', () => {
    const { queryByTitle, queryByLabelText } = renderCard();

    expect(queryByTitle('Favorite')).toBeNull();
    expect(queryByLabelText(/favorite/i)).toBeNull();
  });
});

describe('ContinueCard — opening it without a mouse', () => {
  it('exposes a control named for the movie', () => {
    renderCard();

    expect(screen.getByRole('button', { name: 'Comet Season' })).toBeTruthy();
  });

  it('gives that control a tab stop, so it can be reached at all', () => {
    renderCard();
    const tile = screen.getByRole('button', { name: 'Comet Season' });

    tile.focus();

    // jsdom only moves focus to an element the focus rules say is focusable, so
    // this fails for a bare div exactly as tabbing to one would.
    expect(document.activeElement).toBe(tile);
  });

  // Continue edit (issue #815): the card is about to hold a Remove button, and
  // a button can't hold a button, so the root carries the role by hand.
  it('is no native button, so it can hold one', () => {
    renderCard();

    expect(
      screen.getByRole('button', { name: 'Comet Season' }).closest('button')
    ).toBeNull();
  });

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])('opens the movie on %s, without scrolling the page', (_name, key) => {
    const onOpen = vi.fn();
    renderCard({ onOpen });

    const defaultRuns = fireEvent.keyDown(
      screen.getByRole('button', { name: 'Comet Season' }),
      { key }
    );

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(defaultRuns).toBe(false);
  });
});

/**
 * 21 — Motion & interaction states, Phase 5 (issue #185): the Continue card on
 * the same Card fragments as the poster, so it grows, sinks and outlines
 * exactly as a poster does (issue #901), and no longer fades.
 *
 * jsdom computes no `:hover`, `:active` or `:focus-visible`, so each state is
 * what the injected stylesheet resolves to for the element in that state — the
 * cascade run by `resolvedStyle` — never a computed style.
 */
describe('ContinueCard — hover, press and keyboard focus', () => {
  const c = theme.colors;

  function card(): HTMLElement {
    return screen.getByRole('button', { name: movie.title });
  }

  /** The 16:10 tile, the card's one child. */
  function tile(): Element {
    const first = card().firstElementChild;
    if (first === null) throw new Error('the card has no tile');
    return first;
  }

  /** What inside the frame zooms while the card is in `within`. */
  function zoomed(within: StyleState['within']): Element[] {
    return Array.from(tile().querySelectorAll('*')).filter(
      (element) =>
        resolvedStyle(element, { within }).transform === 'scale(1.07)'
    );
  }

  const RAISED = normCss(
    `0 24px 48px -12px rgba(0,0,0,.75), 0 0 0 1px ${c.accentLine}`
  );

  it('rests the frame on the Card shadow, easing at durHover on easeOut', () => {
    renderCard();

    const resting = resolvedStyle(tile());
    expect(resting['box-shadow']).toBe(normCss('0 6px 20px rgba(0,0,0,.35)'));
    expect(resting.transition).toContain(
      normCss(`transform ${theme.motion.durHover} ${theme.motion.easeOut}`)
    );
  });

  it.each([
    ['the pointer is anywhere on the card', { hover: true }],
    ['the keyboard is on it', { focusVisible: true }],
  ])(
    'grows the tile, shines, rings it and zooms its art while %s',
    (_, state) => {
      renderCard({ movie: { ...movie, posterUrl: '/api/images/comet.jpg' } });

      const within = { element: card(), ...state };
      const raised = resolvedStyle(tile(), { within });
      expect(raised.transform).toBe('scale(1.035)');
      expect(raised['box-shadow']).toBe(RAISED);
      expect(resolvedStyle(tile(), { within, pseudo: 'after' }).opacity).toBe(
        '1'
      );
      expect(resolvedStyle(card(), state)['z-index']).toBe('2');
      const art = zoomed(within);
      expect(art).toHaveLength(1);
      expect(art[0].querySelector('img')).not.toBeNull();
    }
  );

  it('sinks the frame to scale(.985) on press, in durInstant', () => {
    renderCard();

    const press = resolvedStyle(tile(), {
      within: { element: card(), hover: true, active: true },
    });
    expect(press.transform).toBe('scale(.985)');
    expect(press['transition-duration']).toBe(theme.motion.durInstant);
  });

  it('zooms a started playlist’s collage whole', () => {
    renderCard({
      movie: {
        ...movie,
        collage: [
          { posterUrl: '/api/images/a.jpg', g1: '#111', g2: '#222' },
          { posterUrl: '/api/images/b.jpg', g1: '#333', g2: '#444' },
        ],
      },
    });

    const art = zoomed({ element: card(), hover: true });
    expect(art).toHaveLength(1);
    expect(art[0].querySelectorAll('img')).toHaveLength(2);
  });

  it('no longer fades on hover', () => {
    renderCard();

    expect(resolvedStyle(card(), { hover: true }).opacity).toBeUndefined();
    expect(resolvedStyle(tile(), { hover: true }).opacity).toBeUndefined();
  });

  it('draws the card outline clear of the tile under Tab, on the tile’s radius', () => {
    renderCard();

    const focus = resolvedStyle(card(), { focusVisible: true });
    expect(focus.outline).toBe(normCss(`2px solid ${c.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
    expect(focus['border-radius']).toBe(theme.radius.md);
  });
});

/**
 * 28 — Default poster, Phase 3 (issue #256): the card draws the film's own
 * poster, cropped to the key art at `center 25%` under the existing scrim, and
 * the **Default poster** when there is none — matching its card in the rows.
 */
describe('ContinueCard — the poster on the tile', () => {
  const POSTER_URL = '/api/images/solo/poster.jpg';

  /** The art layer — the tile's first child, under the scrim. */
  function art(): Element {
    const tile = screen.getByRole('button', {
      name: movie.title,
    }).firstElementChild;
    const layer = tile?.firstElementChild ?? null;
    if (layer === null) throw new Error('the tile has no art layer');
    return layer;
  }

  it('holds the movie’s poster in its art layer', () => {
    renderCard({ movie: { ...movie, posterUrl: POSTER_URL } });

    expect(art().querySelector(`img[src="${POSTER_URL}"]`)).not.toBeNull();
  });

  it('is never a Lazy poster: its <img> carries no loading or decoding attribute', () => {
    renderCard({ movie: { ...movie, posterUrl: POSTER_URL } });

    const img = art().querySelector(`img[src="${POSTER_URL}"]`);
    if (img === null) throw new Error('the art layer draws no poster <img>');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(img.hasAttribute('decoding')).toBe(false);
  });

  it('crops that poster to the key art, covering the tile at center 25%', () => {
    renderCard({ movie: { ...movie, posterUrl: POSTER_URL } });

    const img = art().querySelector('img');
    if (img === null) throw new Error('the art layer draws no poster <img>');
    const poster = resolvedStyle(img);
    expect(poster['object-position']).toBe(normCss('center 25%'));
    expect(poster['object-fit']).toBe('cover');
  });

  it('draws no Wordmark over a real poster', () => {
    renderCard({ movie: { ...movie, posterUrl: POSTER_URL } });

    expect(screen.queryByText('Flix')).toBeNull();
  });

  it('draws the Wordmark on a movie with no poster, hidden from the accessibility tree', () => {
    renderCard({ movie: { ...movie, posterUrl: null } });

    expect(screen.getByText('Flix')).toBeTruthy();
    expect(screen.getByText('Flix').closest('[aria-hidden="true"]')).not.toBe(
      null
    );
    expect(screen.getByRole('button', { name: 'Comet Season' })).toBeTruthy();
  });

  it('keeps the title and the resume label over a real poster', () => {
    renderCard({ movie: { ...movie, posterUrl: POSTER_URL } });

    expect(screen.getByText('Comet Season')).toBeTruthy();
    expect(screen.getByText('Resume · 1:13 of 1:55')).toBeTruthy();
  });

  it('keeps the title and the resume label over the Default poster', () => {
    renderCard({ movie: { ...movie, posterUrl: null } });

    expect(screen.getByText('Comet Season')).toBeTruthy();
    expect(screen.getByText('Resume · 1:13 of 1:55')).toBeTruthy();
  });
});

/**
 * Library audit (issue #464): a tile whose `posterUrl` names a file that no
 * longer exists used to draw an empty gradient. A poster that fails to load
 * now falls back to the same **Default poster** a poster-less tile draws.
 */
describe('ContinueCard: a poster that fails to load', () => {
  const MISSING_POSTER = '/api/images/solo/poster.jpg';
  const missing: ContinueCardMovie = { ...movie, posterUrl: MISSING_POSTER };

  /** Fails the tile's poster the way the browser does when the file is gone. */
  function failPoster(container: HTMLElement) {
    const img = container.querySelector(`img[src="${MISSING_POSTER}"]`);
    if (img === null) {
      throw new Error('the tile loads no <img> of its poster to fail');
    }
    fireEvent.error(img);
  }

  it('draws the Wordmark, hidden from the accessibility tree, once its poster fails', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    expect(screen.getByText('Flix').closest('[aria-hidden="true"]')).not.toBe(
      null
    );
    expect(screen.getByRole('button', { name: 'Comet Season' })).toBeTruthy();
  });

  it('paints the gradient, not the missing file, behind the stand-in', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    const backgrounds = Array.from(container.querySelectorAll('*')).map(
      (element) => window.getComputedStyle(element).backgroundImage
    );
    expect(backgrounds.some((bg) => bg.includes('linear-gradient'))).toBe(true);
    expect(backgrounds.some((bg) => bg.includes(MISSING_POSTER))).toBe(false);
    expect(container.querySelector(`img[src="${MISSING_POSTER}"]`)).toBeNull();
  });
});

/**
 * 87, Continue edit, Phase 2 (issue #816): while its row is edited the card is
 * inert, and _Remove_, in the play badge's place, is its only control.
 */
describe('ContinueCard: while its row is edited', () => {
  function renderEditing({ onOpen = vi.fn(), onRemove = vi.fn() } = {}) {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <ContinueCard
          movie={movie}
          onOpen={onOpen}
          editing
          onRemove={onRemove}
        />
      </ThemeProvider>
    );
    const root = container.firstElementChild;
    if (root === null) throw new Error('the card draws nothing');
    return { root, onOpen, onRemove };
  }

  const remove = () =>
    screen.getByRole('button', {
      name: 'Remove “Comet Season” from Continue Watching',
    });

  it('has Remove as its only control', () => {
    const { root } = renderEditing();

    expect(screen.getAllByRole('button')).toEqual([remove()]);
    expect(remove().getAttribute('title')).toBe(
      'Remove from Continue Watching'
    );
    expect(root.hasAttribute('role')).toBe(false);
    expect(root.hasAttribute('tabindex')).toBe(false);
    expect(root.hasAttribute('aria-label')).toBe(false);
  });

  it('opens nothing by press or by key', () => {
    const { root, onOpen } = renderEditing();
    expect(remove()).toBeTruthy();

    fireEvent.click(root);
    fireEvent.click(screen.getByText('Comet Season'));
    fireEvent.keyDown(root, { key: 'Enter' });
    fireEvent.keyDown(root, { key: ' ' });

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('calls only onRemove when Remove is pressed', () => {
    const { onOpen, onRemove } = renderEditing();

    fireEvent.click(remove());

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('gives its poster no pointer, so it never lifts, and Remove its own', () => {
    const { root } = renderEditing();
    const tile = root.firstElementChild;
    if (tile === null) throw new Error('the card has no tile');

    expect(resolvedStyle(tile)['pointer-events']).toBe('none');
    expect(resolvedStyle(remove())['pointer-events']).toBe('auto');
  });

  it('stands still on its resting shadow while Remove answers', () => {
    // Out of the edit mode the same card grows.
    const { unmount } = renderCard();
    const opening = screen.getByRole('button', { name: movie.title });
    expect(
      resolvedStyle(opening.firstElementChild as Element, {
        within: { element: opening, hover: true },
      }).transform
    ).toBe('scale(1.035)');
    unmount();

    const { root } = renderEditing();
    const tile = root.firstElementChild;
    if (tile === null) throw new Error('the card has no tile');

    const within = { element: root, hover: true, active: true };
    for (const state of [{ within }, { within, hover: true }]) {
      const still = resolvedStyle(tile, state);
      expect([undefined, 'none']).toContain(still.transform);
      expect(still['box-shadow']).toBe(normCss('0 6px 20px rgba(0,0,0,.35)'));
      expect([undefined, '0']).toContain(
        resolvedStyle(tile, { ...state, pseudo: 'after' }).opacity
      );
    }
    for (const element of tile.querySelectorAll('*')) {
      expect(resolvedStyle(element, { within }).transform).not.toBe(
        'scale(1.07)'
      );
    }
    expect(resolvedStyle(remove(), { within, hover: true }).background).toBe(
      normCss(theme.colors.danger)
    );
  });

  it('still shows the title, the resume label and the progress', () => {
    renderEditing();

    expect(remove()).toBeTruthy();
    expect(screen.getByText('Comet Season')).toBeTruthy();
    expect(screen.getByText('Resume · 1:13 of 1:55')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      '64'
    );
  });

  it('ignores a repeated Enter on Remove, so a held key removes one title', () => {
    renderEditing();

    // The browser makes the button's click of a keydown nobody prevented, and
    // `fireEvent` answers whether it was left alone.
    expect(fireEvent.keyDown(remove(), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(remove(), { key: 'Enter', repeat: true })).toBe(
      false
    );
  });
});
