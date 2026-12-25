import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PosterCard } from './PosterCard';
import { theme } from '@/styles/theme';
import type { PosterCardMovie } from '@/types';
import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { drawnStars } from '@/test-support/drawnStars/drawnStars';

const movie: PosterCardMovie = {
  id: 'm1',
  title: 'Comet Season',
  posterUrl: null,
  g1: '#1f2a3a',
  g2: '#3a6a8a',
  rating: 80,
  ratingSource: 'household',
  watched: false,
  progress: 0,
  favorite: false,
  quality: null,
  backdropUrl: null,
  scoreScale: 'points',
};

function renderCard(
  handlers: {
    onOpen?: () => void;
    onToggleFavorite?: () => void;
    movie?: PosterCardMovie;
  } = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <PosterCard
        movie={handlers.movie ?? movie}
        onOpen={handlers.onOpen ?? (() => undefined)}
        onToggleFavorite={handlers.onToggleFavorite ?? (() => undefined)}
      />
    </ThemeProvider>
  );
}

describe('PosterCard', () => {
  it('calls onOpen when the card is clicked', () => {
    const onOpen = vi.fn();
    const { container } = renderCard({ onOpen });

    fireEvent.click(container.firstChild as Element);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('calls onToggleFavorite when the favorite heart is clicked', () => {
    const onToggleFavorite = vi.fn();
    const { getByTitle } = renderCard({ onToggleFavorite });

    fireEvent.click(getByTitle('Favorite'));

    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
  });

  it('does not also open the card when the favorite heart is clicked (propagation stopped)', () => {
    const onOpen = vi.fn();
    const onToggleFavorite = vi.fn();
    const { getByTitle } = renderCard({ onOpen, onToggleFavorite });

    fireEvent.click(getByTitle('Favorite'));

    expect(onToggleFavorite).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('reports an unfavorited movie as an unpressed heart', () => {
    const { getByTitle } = renderCard();

    expect(getByTitle('Favorite').getAttribute('aria-pressed')).toBe('false');
  });

  it('reports a favorited movie as a pressed heart', () => {
    const { getByTitle } = renderCard({
      movie: { ...movie, favorite: true },
    });

    expect(getByTitle('Favorite').getAttribute('aria-pressed')).toBe('true');
  });
});

describe('PosterCard — opening it without a mouse', () => {
  /** The card's own control, as distinct from the heart sitting inside it. */
  const cardControl = () =>
    screen.getByRole('button', { name: 'Comet Season' });

  it('exposes a control named for the movie', () => {
    renderCard();

    expect(cardControl()).toBeTruthy();
  });

  it('gives that control a tab stop, so it can be reached at all', () => {
    renderCard();
    const card = cardControl();

    card.focus();

    expect(document.activeElement).toBe(card);
  });

  it('opens the movie when Enter is pressed on the card', () => {
    const onOpen = vi.fn();
    renderCard({ onOpen });

    fireEvent.keyDown(cardControl(), { key: 'Enter' });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('opens the movie when Space is pressed on the card', () => {
    const onOpen = vi.fn();
    renderCard({ onOpen });

    fireEvent.keyDown(cardControl(), { key: ' ' });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('ignores keys that are not activation keys', () => {
    const onOpen = vi.fn();
    renderCard({ onOpen });

    fireEvent.keyDown(cardControl(), { key: 'ArrowRight' });

    // Arrow keys scroll the carousel this card sits in — the card must not
    // swallow them by treating every key as "open".
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('keeps the favorite heart separately reachable', () => {
    const { getByTitle } = renderCard();
    const heart = getByTitle('Favorite');

    heart.focus();

    expect(document.activeElement).toBe(heart);
  });

  it('does not open the card when Enter is pressed on the favorite heart', () => {
    const onOpen = vi.fn();
    const { getByTitle } = renderCard({ onOpen });

    // The card's key handler sits on an ancestor of the heart, so without the
    // heart stopping the key too, favouriting from the keyboard would also open
    // the movie — the exact bug the click handler already guards against.
    fireEvent.keyDown(getByTitle('Favorite'), { key: 'Enter' });

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does not open the card when Space is pressed on the favorite heart', () => {
    const onOpen = vi.fn();
    const { getByTitle } = renderCard({ onOpen });

    fireEvent.keyDown(getByTitle('Favorite'), { key: ' ' });

    expect(onOpen).not.toHaveBeenCalled();
  });
});

/**
 * The card offers the heart and nothing else, on purpose. Ten **Half-star
 * segments** on a 210px tile is a mis-click hazard on the screen the parents
 * use most, so rating stays something you open a movie to do — a deliberate act
 * rather than something a scroll can trigger. The stars here are still a
 * reading, not a control.
 */
describe('PosterCard — what it deliberately does not offer', () => {
  it('holds exactly two controls: the card itself and the heart', () => {
    renderCard();

    const controls = screen
      .getAllByRole('button')
      .map((control) => control.getAttribute('title') ?? control.textContent);

    expect(controls).toHaveLength(2);
    expect(controls).toContain('Favorite');
  });

  it('draws its stars as a reading, with nothing on them to click', () => {
    renderCard({ movie: { ...movie, rating: 70 } });

    // A rating picker would put a control on every half-star; the card's row is
    // display-only, so the only button inside it is the heart.
    expect(screen.queryAllByRole('button', { name: '' })).toHaveLength(0);
  });

  // 14 — Export (issue #137): the export is the maintainer's, behind the gear.
  it('offers no export control', () => {
    renderCard();

    expect(screen.queryByRole('button', { name: /export/i })).toBeNull();
    expect(screen.queryByText(/export/i)).toBeNull();
  });
});

/**
 * The tile used to print `★★★★★ 0.0` for a movie nobody had rated, which is
 * character-for-character what it prints for a movie rated nought. The
 * ambiguity is closed by dropping the number rather than the stars: the star
 * row is fixed furniture in a fixed-height tile, and taking it away would leave
 * the cards in a carousel row sitting at different heights.
 */
describe('PosterCard — an unrated movie is not a zero-rated one', () => {
  it('shows five stars and no number for an unrated movie', () => {
    const { container } = renderCard({ movie: { ...movie, rating: null } });

    expect(drawnStars(container)).toHaveLength(5);
    expect(screen.queryByText('0.0')).toBeNull();
  });

  it('shows five stars and 0.0 for a movie genuinely rated zero', () => {
    const { container } = renderCard({ movie: { ...movie, rating: 0 } });

    expect(drawnStars(container)).toHaveLength(5);
    expect(screen.getByText('0.0')).toBeTruthy();
  });

  it('keeps the star row on an unrated card, so tiles stay the same height', () => {
    // jsdom measures nothing, so the height claim is asserted through a
    // documented proxy: the unrated card renders the same star markup as a
    // rated one, and only the numeric value differs between them.
    const unrated = renderCard({ movie: { ...movie, rating: null } });
    const rated = renderCard({ movie: { ...movie, rating: 80 } });

    const starsIn = (view: { container: HTMLElement }) =>
      drawnStars(view.container);

    expect(starsIn(unrated).length).toBeGreaterThan(0);
    expect(starsIn(unrated)).toHaveLength(starsIn(rated).length);
  });
});

/**
 * 28 — Default poster (issue #254): a title with no poster draws its own
 * Gradient fallback with the FamilyFlix **Wordmark** centred on it, plus the
 * caption the card already drew. The Wordmark is decoration — hidden from the
 * accessibility tree — so the card is still named by its title alone.
 */
/**
 * 26 — TMDB ratings (issue #370): a card whose rating is TMDB's draws
 * **TMDB-marked stars** — the `TMDB` tag after the value — and a household
 * one does not. Unrated draws as it always has.
 */
describe('PosterCard — a TMDB-sourced rating', () => {
  it('draws the TMDB tag after the value on a tmdb-sourced card', () => {
    renderCard({ movie: { ...movie, rating: 70, ratingSource: 'tmdb' } });

    expect(screen.getByText('7.0')).toBeTruthy();
    expect(screen.getByText('TMDB')).toBeTruthy();
  });

  it('draws no TMDB tag on a household-sourced card', () => {
    renderCard({ movie: { ...movie, rating: 70, ratingSource: 'household' } });

    expect(screen.getByText('7.0')).toBeTruthy();
    expect(screen.queryByText('TMDB')).toBeNull();
  });

  it('draws an unrated card as today: five stars, no number, no tag', () => {
    const { container } = renderCard({
      movie: { ...movie, rating: null, ratingSource: null },
    });

    expect(drawnStars(container)).toHaveLength(5);
    expect(screen.queryByText('0.0')).toBeNull();
    expect(screen.queryByText('TMDB')).toBeNull();
  });
});

describe('PosterCard — the Default poster', () => {
  it('draws the Wordmark on a title with no poster', () => {
    renderCard({ movie: { ...movie, posterUrl: null } });

    expect(screen.getByText('Family')).toBeTruthy();
    expect(screen.getByText('Flix')).toBeTruthy();
  });

  it('keeps the title caption on the Default poster, over the title below', () => {
    renderCard({ movie: { ...movie, posterUrl: null } });

    // One on the poster, one under it.
    expect(screen.getAllByText('Comet Season')).toHaveLength(2);
  });

  it('is still named by its title alone with the Wordmark drawn', () => {
    renderCard({ movie: { ...movie, posterUrl: null } });

    expect(screen.getByText('Flix')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Comet Season' })).toBeTruthy();
    expect(screen.getByText('Flix').closest('[aria-hidden="true"]')).not.toBe(
      null
    );
  });

  it('draws no Wordmark on a title with a poster', () => {
    renderCard({
      movie: { ...movie, posterUrl: '/api/images/comet-season/poster.jpg' },
    });

    expect(screen.queryByText('Family')).toBe(null);
    expect(screen.queryByText('Flix')).toBe(null);
  });
});

/**
 * Library audit (issue #464): a card whose `posterUrl` names a file that no
 * longer exists used to draw an empty gradient, with no Wordmark and no
 * caption. A poster that fails to load now falls back to the same **Default
 * poster** a poster-less card draws: the **Gradient fallback**, the Wordmark
 * and the title.
 */
describe('PosterCard: a poster that fails to load', () => {
  const MISSING_POSTER = '/api/images/star-wars/poster.jpg';
  const missing: PosterCardMovie = { ...movie, posterUrl: MISSING_POSTER };

  /** Fails the card's poster the way the browser does when the file is gone. */
  function failPoster(container: HTMLElement) {
    const img = container.querySelector(`img[src="${MISSING_POSTER}"]`);
    if (img === null) {
      throw new Error('the card loads no <img> of its poster to fail');
    }
    fireEvent.error(img);
  }

  it('draws the Wordmark once its poster fails to load', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    expect(screen.getByText('Family')).toBeTruthy();
    expect(screen.getByText('Flix')).toBeTruthy();
  });

  it('draws the title caption on the poster, over the title below', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    // One on the poster, one under it: as on a poster-less card.
    expect(screen.getAllByText('Comet Season')).toHaveLength(2);
  });

  it('paints the gradient, not the missing file, behind the stand-in', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    const backgrounds = Array.from(container.querySelectorAll('*')).map(
      (element) => window.getComputedStyle(element).backgroundImage
    );
    expect(backgrounds.some((bg) => bg.includes('linear-gradient'))).toBe(true);
    expect(backgrounds.some((bg) => bg.includes(MISSING_POSTER))).toBe(false);
  });

  it('is still named by its title alone with the stand-in drawn', () => {
    const { container } = renderCard({ movie: missing });

    failPoster(container);

    expect(screen.getByRole('button', { name: 'Comet Season' })).toBeTruthy();
    expect(screen.getByText('Flix').closest('[aria-hidden="true"]')).not.toBe(
      null
    );
  });
});

/**
 * 21 — Motion & interaction states, Phase 5 (issue #185): the poster on the
 * Card vocabulary, and the heart on the Control's, as `mol.PosterCard.dc.html`
 * draws them. Issue #901: the frame and the art answer the whole card's hover.
 *
 * jsdom computes no `:hover`, `:active` or `:focus-visible`, so each state is
 * what the injected stylesheet resolves to for the element in that state — the
 * cascade run by `resolvedStyle` — never a computed style.
 */
describe('PosterCard — hover, press and keyboard focus', () => {
  const c = theme.colors;

  /** The focusable root: the one element named for the movie. */
  function card(): HTMLElement {
    return screen.getByRole('button', { name: movie.title });
  }

  /** The 2:3 poster tile — the root's first child, the art's frame. */
  function tile(): Element {
    const first = card().firstElementChild;
    if (first === null) throw new Error('the card has no tile');
    return first;
  }

  function heart(): HTMLElement {
    return screen.getByRole('button', { name: 'Favorite' });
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
    'grows the poster, shines, rings it and zooms its art while %s',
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

  it('paints at once: no part of the card has an entrance, only its hover', () => {
    renderCard();

    expect(resolvedStyle(tile()).transition).toContain(theme.motion.durHover);
    for (const element of [card(), ...card().querySelectorAll('*')]) {
      const style = resolvedStyle(element);
      expect(style.animation).toBeUndefined();
      expect(style['animation-name']).toBeUndefined();
    }
  });

  it('lets the heart answer by itself on a card grown under it', () => {
    renderCard();

    const within = { element: card(), hover: true };
    expect(resolvedStyle(tile(), { within }).transform).toBe('scale(1.035)');
    expect(resolvedStyle(heart(), { within }).transform).toBeUndefined();
    expect(resolvedStyle(heart(), { within, hover: true }).transform).toBe(
      'scale(1.08)'
    );
  });

  it('draws the card outline clear of the artwork under Tab, on the poster’s radius', () => {
    renderCard();

    const focus = resolvedStyle(card(), { focusVisible: true });
    expect(focus.outline).toBe(normCss(`2px solid ${c.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
    expect(focus['border-radius']).toBe(theme.radius.md);
  });

  it('draws the control ring, not the card outline, when Tab lands on the heart', () => {
    renderCard();

    // The card's own outline is there to be told apart from…
    expect(resolvedStyle(card(), { focusVisible: true }).outline).toBe(
      normCss(`2px solid ${c.focusRing}`)
    );
    // …and the heart wears the Control's ring instead.
    const focus = resolvedStyle(heart(), { focusVisible: true });
    expect(focus['box-shadow']).toBe(normCss(`0 0 0 3px ${c.focusRing}`));
    expect(focus.outline).toBe('none');
  });

  it('grows the heart and darkens its backing on hover', () => {
    renderCard();

    const hover = resolvedStyle(heart(), { hover: true });
    expect(hover.background).toBe(normCss('rgba(18,14,10,.82)'));
    expect(hover['border-color']).toBe(normCss('rgba(255,255,255,.45)'));
    expect(hover.transform).toBe(normCss('scale(1.08)'));
  });

  it('shrinks the heart to scale(.92) on press, in 60ms', () => {
    renderCard();

    const press = resolvedStyle(heart(), { hover: true, active: true });
    expect(press.transform).toBe(normCss('scale(.92)'));
    expect(press['transition-duration']).toBe('60ms');
  });
});
