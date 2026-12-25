import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { SeasonCard } from './SeasonCard';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 22 — Series (TV), Phase 2 (issue #192): `mol.SeasonCard` 1:1.
 *
 * A 2:3 tile in the series' gradient, the season's `S02` numeral on it, the
 * StatusBadge top-right when every episode is watched and a ProgressBar along
 * the bottom when some are; under it _Season 2_ over "8 episodes" or
 * "3 of 8 watched". The whole card is one button that calls `onOpen`, and it
 * is a **Card**: its tile answers the whole button's hover.
 */

type Season = ComponentProps<typeof SeasonCard>['season'];

const G1 = '#1f2a3a';
const G2 = '#3a6a8a';

function makeSeason(overrides: Partial<Season> = {}): Season {
  return {
    number: 2,
    episodeCount: 8,
    watchedCount: 0,
    g1: G1,
    g2: G2,
    ...overrides,
  };
}

function renderCard(
  overrides: { season?: Partial<Season>; onOpen?: () => void } = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <SeasonCard
        season={makeSeason(overrides.season)}
        onOpen={overrides.onOpen ?? (() => undefined)}
      />
    </ThemeProvider>
  );
}

/** The card — one button, named for its season. */
function card(name = /\bSeason 2\b/): HTMLElement {
  return screen.getByRole('button', { name });
}

/** The 2:3 tile — the button's first child. */
function tile(): Element {
  const first = card().firstElementChild;
  if (first === null) throw new Error('the card has no tile');
  return first;
}

/** Every painted background under the tile, the tile's own included. */
function backgroundsUnder(root: Element): string[] {
  return [root, ...Array.from(root.querySelectorAll('*'))].map((element) => {
    const computed = window.getComputedStyle(element);
    return `${computed.backgroundImage} ${computed.background}`;
  });
}

describe('SeasonCard — the tile', () => {
  it('draws the season’s numeral on the tile, two digits at least', () => {
    renderCard();

    expect(within(tile() as HTMLElement).getByText('S02')).toBeDefined();
  });

  it('pads a single-digit season and leaves a two-digit one alone', () => {
    renderCard({ season: { number: 12 } });

    expect(screen.getByText('S12')).toBeDefined();
  });

  it('is a 2:3 tile on the poster’s radius', () => {
    renderCard();

    const style = resolvedStyle(tile());
    expect(style['aspect-ratio']).toBe(normCss('2 / 3'));
    expect(style['border-radius']).toBe(theme.radius.md);
  });

  it('paints the series’ gradient under the numeral', () => {
    renderCard();

    expect(
      backgroundsUnder(tile()).some((bg) => bg.includes('linear-gradient'))
    ).toBe(true);
  });
});

describe('SeasonCard — the two lines', () => {
  it('reads Season N over the episode count for a season nobody has started', () => {
    renderCard({ season: { number: 2, episodeCount: 8, watchedCount: 0 } });

    expect(screen.getByText('Season 2')).toBeDefined();
    expect(screen.getByText('8 episodes')).toBeDefined();
  });

  it('writes one episode in the singular', () => {
    renderCard({ season: { episodeCount: 1, watchedCount: 0 } });

    expect(screen.getByText('1 episode')).toBeDefined();
  });

  it('reads N of M watched for a season part-way through', () => {
    renderCard({ season: { episodeCount: 8, watchedCount: 3 } });

    expect(screen.getByText('3 of 8 watched')).toBeDefined();
    expect(screen.queryByText('8 episodes')).toBeNull();
  });

  it('goes back to the episode count once the season is finished', () => {
    renderCard({ season: { episodeCount: 8, watchedCount: 8 } });

    expect(screen.getByText('8 episodes')).toBeDefined();
    expect(screen.queryByText(/of 8 watched/)).toBeNull();
  });

  it('reads a label in place of Season N when it is given one', () => {
    renderCard({ season: { number: 2, label: 'Specials' } });

    expect(screen.getByText('Specials')).toBeDefined();
    expect(screen.queryByText('Season 2')).toBeNull();
  });
});

describe('SeasonCard — the badge and the bar', () => {
  it('draws neither for a season nobody has started', () => {
    renderCard({ season: { episodeCount: 8, watchedCount: 0 } });

    expect(screen.queryByRole('img', { name: 'Watched' })).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('draws the bar, filled to the watched share, for a season part-way through', () => {
    renderCard({ season: { episodeCount: 8, watchedCount: 3 } });

    const bar = within(tile() as HTMLElement).getByRole('progressbar');
    // 3 of 8 is 37.5%, rounded as the prototype rounds it.
    expect(bar.getAttribute('aria-valuenow')).toBe('38');
    expect(screen.queryByRole('img', { name: 'Watched' })).toBeNull();
  });

  it('draws the badge, and no bar, for a season whose every episode is watched', () => {
    renderCard({ season: { episodeCount: 8, watchedCount: 8 } });

    expect(
      within(tile() as HTMLElement).getByRole('img', { name: 'Watched' })
    ).toBeDefined();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('calls a season with no episodes neither finished nor started', () => {
    renderCard({ season: { episodeCount: 0, watchedCount: 0 } });

    expect(screen.getByText('0 episodes')).toBeDefined();
    expect(screen.queryByRole('img', { name: 'Watched' })).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });
});

/**
 * 39 — Season posters, Slice 2 (issue #322): the season gains
 * `posterUrl?: string | null`, the **Season poster**. With one, the tile
 * draws it as an `<img>` over the series' gradient (issue #464: a url that
 * fails to load drops it, below) and the numeral, the badge, the bar and the
 * caption are all still drawn. It stays a non-**Poster surface**: with none, the gradient
 * alone and never the Wordmark.
 */
describe('SeasonCard — the Season poster', () => {
  const POSTER = '/api/images/harbor-vine-2019/S02-poster.jpg';

  /** The poster's `<img>` on the tile, or `null` when it draws none. */
  const posterImage = () => tile().querySelector(`img[src="${POSTER}"]`);

  /** Whether the tile draws the poster anywhere under it. */
  const paintsPoster = () => posterImage() !== null;

  it('draws the poster on the tile’s art layer, over the gradient', () => {
    renderCard({ season: { posterUrl: POSTER } });

    const layer = posterImage()?.parentElement ?? null;
    if (layer === null) throw new Error('the tile draws no poster <img>');
    expect(window.getComputedStyle(layer).backgroundImage).toContain(
      'linear-gradient'
    );
  });

  it('is never a Lazy poster: its <img> carries no loading or decoding attribute', () => {
    renderCard({ season: { posterUrl: POSTER } });

    const img = posterImage();
    if (img === null) throw new Error('the tile draws no poster <img>');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(img.hasAttribute('decoding')).toBe(false);
  });

  it('still draws the numeral and the caption over a poster', () => {
    renderCard({
      season: { posterUrl: POSTER, episodeCount: 8, watchedCount: 0 },
    });

    expect(within(tile() as HTMLElement).getByText('S02')).toBeDefined();
    expect(screen.getByText('Season 2')).toBeDefined();
    expect(screen.getByText('8 episodes')).toBeDefined();
    expect(paintsPoster()).toBe(true);
  });

  it('still draws the bar over a poster for a season part-way through', () => {
    renderCard({
      season: { posterUrl: POSTER, episodeCount: 8, watchedCount: 3 },
    });

    expect(
      within(tile() as HTMLElement).getByRole('progressbar')
    ).toBeDefined();
    expect(screen.getByText('3 of 8 watched')).toBeDefined();
    expect(paintsPoster()).toBe(true);
  });

  it('still draws the badge over a poster for a finished season', () => {
    renderCard({
      season: { posterUrl: POSTER, episodeCount: 8, watchedCount: 8 },
    });

    expect(
      within(tile() as HTMLElement).getByRole('img', { name: 'Watched' })
    ).toBeDefined();
    expect(paintsPoster()).toBe(true);
  });

  it('paints the gradient alone, and never the Wordmark, with no poster', () => {
    renderCard({ season: { posterUrl: null } });

    const paints = backgroundsUnder(tile());
    expect(paints.some((bg) => bg.includes('linear-gradient'))).toBe(true);
    expect(paints.some((bg) => bg.includes('url('))).toBe(false);
    expect(screen.queryByText('Flix')).toBeNull();
    expect(screen.queryByText('Family')).toBeNull();
  });
});

describe('SeasonCard — opening it', () => {
  it('is a real button, so Enter and Space open the season', () => {
    renderCard();

    expect(card().tagName).toBe('BUTTON');
    expect(card().hasAttribute('disabled')).toBe(false);
  });

  it('calls onOpen when it is pressed', () => {
    const onOpen = vi.fn();
    renderCard({ onOpen });

    fireEvent.click(card());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('takes a tab stop', () => {
    renderCard();

    card().focus();

    expect(document.activeElement).toBe(card());
  });
});

/**
 * The **Card** vocabulary (issue #901), without the art's zoom, read through the cascade `resolvedStyle` runs, since jsdom computes no
 * `:hover`, `:active` or `:focus-visible`.
 */
describe('SeasonCard — hover, press and keyboard focus', () => {
  const c = theme.colors;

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
    'grows the tile, shines, rings it and zooms nothing while %s',
    (_, state) => {
      renderCard({ season: { posterUrl: '/api/images/s02.jpg' } });

      const within = { element: card(), ...state };
      const raised = resolvedStyle(tile(), { within });
      expect(raised.transform).toBe('scale(1.035)');
      expect(raised['box-shadow']).toBe(RAISED);
      expect(resolvedStyle(tile(), { within, pseudo: 'after' }).opacity).toBe(
        '1'
      );
      expect(resolvedStyle(card(), state)['z-index']).toBe('2');
      for (const element of tile().querySelectorAll('*')) {
        expect([undefined, 'none']).toContain(
          resolvedStyle(element, { within }).transform
        );
      }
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

  it('draws the card outline clear of the tile under Tab, on the tile’s radius', () => {
    renderCard();

    const focus = resolvedStyle(card(), { focusVisible: true });
    expect(focus.outline).toBe(normCss(`2px solid ${c.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
    expect(focus['border-radius']).toBe(theme.radius.md);
  });
});

/**
 * Library audit (issue #464): a tile whose **Season poster** names a file that
 * no longer exists used to draw nothing over the gradient but a broken layer.
 * A poster that fails to load now falls back to what a poster-less tile draws:
 * the gradient alone, the numeral still on it.
 */
describe('SeasonCard: a Season poster that fails to load', () => {
  const MISSING_POSTER = '/api/images/harbor-vine-2019/S02-poster.jpg';

  it('paints the gradient alone, numeral kept, once its poster fails', () => {
    const { container } = renderCard({
      season: { posterUrl: MISSING_POSTER },
    });
    const img = container.querySelector(`img[src="${MISSING_POSTER}"]`);
    if (img === null) {
      throw new Error('the tile loads no <img> of its poster to fail');
    }

    fireEvent.error(img);

    expect(container.querySelector(`img[src="${MISSING_POSTER}"]`)).toBeNull();
    const paints = backgroundsUnder(tile());
    expect(paints.some((bg) => bg.includes('linear-gradient'))).toBe(true);
    expect(paints.some((bg) => bg.includes(MISSING_POSTER))).toBe(false);
    expect(within(tile() as HTMLElement).getByText('S02')).toBeDefined();
  });
});
