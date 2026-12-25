import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';

import App from './App';
import type {
  GenrePayload,
  HomePayload,
  Movie,
  SeriesHomePayload,
} from '@/types';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeSeries,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { stubScrollMetrics } from '@/test-support/stubScrollMetrics/stubScrollMetrics';

/**
 * 93, Motion (issue #903): when the **Screen fade** plays, walked through
 * `App`. What it draws is `ContentFrame.test.tsx`'s.
 *
 * jsdom runs no animation. A browser starts one when the element that carries
 * it is mounted, so here a fade plays when the element carrying it is a new
 * one, and does not when it is the element that was already there.
 */

const NORTHWIND: Movie = makeMovie({ id: 'a1', title: 'Northwind' });
const HOLLOW_PINES: Movie = makeMovie({ id: 'a2', title: 'Hollow Pines' });

const HOME: HomePayload = {
  continuePlaylists: [],
  continueWatching: [],
  favorites: [],
  rows: [
    { genre: 'Action', count: 1, movies: [NORTHWIND] },
    { genre: 'Horror', count: 1, movies: [HOLLOW_PINES] },
  ],
  other: null,
};

const SERIES_HOME: SeriesHomePayload = {
  series: [makeSeries()],
  episodeCount: 2,
  continuePlaylists: [],
  continueWatching: [],
};

const genrePage = (genre: string, movie: Movie): GenrePayload => ({
  genre,
  total: 1,
  movies: [movie],
});

/** The wire, by path; anything else is refused, and the screens keep on. */
const WIRE: Record<string, unknown> = {
  '/api/settings': makeSettings({
    movieRowView: 'genre',
    seriesRowView: 'all',
  }),
  '/api/home': HOME,
  '/api/series': SERIES_HOME,
  '/api/series/harbor': makeSeriesDetail([['unwatched'], ['unwatched']]),
  '/api/movies/a1': NORTHWIND,
  '/api/genre/Action': genrePage('Action', NORTHWIND),
  '/api/genre/Horror': genrePage('Horror', HOLLOW_PINES),
  '/api/playlists': [],
};

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const [path] = String(input).split('?');
      return path in WIRE
        ? Promise.resolve(okResponse(WIRE[path]))
        : Promise.reject(new Error(`Unexpected request: ${String(input)}`));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

stubMediaElement();
stubScrollMetrics(6390);

/** Moves the router by hand: the browser's own Back, or a link to `to`. */
function Walk({ to }: { to: string | number }) {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      onClick={() =>
        typeof to === 'number' ? navigate(to) : navigate(String(to))
      }
    >
      walk on
    </button>
  );
}

function renderApp(entries: string[], walkTo: string | number = -1) {
  return render(
    <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
      <App />
      <LocationProbe />
      <Walk to={walkTo} />
    </MemoryRouter>
  );
}

const walkOn = () =>
  fireEvent.click(screen.getByRole('button', { name: 'walk on' }));

/** `element` and everything around it, from the inside out. */
function selfAndAround(element: Element): Element[] {
  const chain: Element[] = [];
  for (let node: Element | null = element; node; node = node.parentElement) {
    chain.push(node);
  }
  return chain;
}

/** Everything around `element` that carries the Screen fade. */
const fadesAround = (element: Element): Element[] =>
  selfAndAround(element).filter((node) =>
    /\bffScreen\b/.test(resolvedStyle(node).animation ?? '')
  );

/** The one thing that fades around `element`: its screen. */
function fadeAround(element: Element): Element {
  const fades = fadesAround(element);
  expect(fades).toHaveLength(1);
  return fades[0];
}

/** The file's first render pays for App's imports (issue #510). */
const heading = (name: string, level = 1) =>
  screen.findByRole('heading', { level, name }, { timeout: 5000 });

const banner = () => screen.findByRole('banner', undefined, { timeout: 5000 });

describe('App: the Screen fade on a new screen', () => {
  it('fades a movie in, and the library again on Back, which is at its place at once', async () => {
    renderApp(['/?tab=movies']);
    const home = await banner();
    const homeFade = fadeAround(home);
    const card = await screen.findByRole('button', { name: 'Northwind' });
    const body = home.nextElementSibling as HTMLElement;
    body.scrollTop = 1240;
    fireEvent.scroll(body);

    fireEvent.click(card);
    const movieFade = fadeAround(await heading('Northwind'));
    expect(movieFade).not.toBe(homeFade);

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));

    // Asked with nothing awaited: neither the screen nor its place waits.
    expect(pathname()).toBe('/');
    const back = screen.getByRole('banner');
    expect((back.nextElementSibling as HTMLElement).scrollTop).toBe(1240);
    expect([homeFade, movieFade]).not.toContain(fadeAround(back));
  });

  it('fades a screen once: its content landing starts nothing again', async () => {
    const { container } = renderApp(['/series/harbor']);
    const scaffold = [...container.querySelectorAll('*')].filter((node) =>
      /\bffScreen\b/.test(resolvedStyle(node).animation ?? '')
    );
    expect(scaffold).toHaveLength(1);

    expect(fadeAround(await heading('Harbor & Vine'))).toBe(scaffold[0]);
  });

  it('gives the player none, and the library it is left for its own', async () => {
    const { container } = renderApp(['/?tab=movies', '/movie/a1/play']);
    await waitFor(() =>
      expect(container.querySelector('video')).not.toBeNull()
    );
    expect(fadesAround(container.querySelector('video') as Element)).toEqual(
      []
    );

    walkOn();

    fadeAround(await banner());
  });
});

describe('App: no Screen fade where the screen is the same', () => {
  it('keeps the screen from one Season to another', async () => {
    renderApp(['/series/harbor/season/1']);
    const fade = fadeAround(await heading('Season 1'));

    fireEvent.click(screen.getByRole('button', { name: /\bSeason 2\b/ }));

    expect(fadeAround(await heading('Season 2'))).toBe(fade);
    expect(pathname()).toBe('/series/harbor/season/2');
  });

  it('keeps the screen from one Genre page to another', async () => {
    renderApp(['/genre/Action'], '/genre/Horror');
    const fade = fadeAround(await heading('Action'));

    walkOn();

    expect(fadeAround(await heading('Horror'))).toBe(fade);
  });

  it('keeps the screen, and its header, from one Tab to another', async () => {
    renderApp(['/?tab=movies']);
    const header = await banner();
    const fade = fadeAround(header);

    fireEvent.click(screen.getByRole('button', { name: 'Series' }));

    await screen.findByRole('button', { name: 'Harbor & Vine' });
    expect(screen.getByRole('banner')).toBe(header);
    expect(fadeAround(header)).toBe(fade);
  });
});

describe('App: the home under the Welcome splash', () => {
  it('runs its fade unseen, the splash still the one to fade it in', async () => {
    renderApp(['/']);
    const fade = fadeAround(await banner());

    expect(
      screen.getByRole('status', { name: 'Opening FamilyFlix' })
    ).toBeDefined();
    const unseen = selfAndAround(fade)
      .slice(1)
      .filter((node) => resolvedStyle(node).opacity === '0');
    expect(unseen).toHaveLength(1);
  });

  it('adds nothing to the splash’s own fade when the home mounts late', async () => {
    let landSettings: () => void = () => undefined;
    const answer = vi.mocked(fetch).getMockImplementation();
    vi.mocked(fetch).mockImplementation(async (input, init) => {
      if (String(input) === '/api/settings') {
        await new Promise<void>((resolve) => {
          const before = landSettings;
          landSettings = () => {
            before();
            resolve();
          };
        });
      }
      return (answer as typeof fetch)(input, init);
    });
    renderApp(['/']);
    // Skipped before it is ready: the home shows from the frame it mounts.
    fireEvent.keyDown(window, { key: 'a' });
    expect(screen.queryByRole('banner')).toBeNull();
    landSettings();

    const home = fadeAround(await banner());
    expect(resolvedStyle(home)['animation-duration']).toBe('0s');

    // Nor does it start late, the welcome over or the Tab changed.
    await waitFor(() =>
      expect(
        resolvedStyle(home.parentElement?.parentElement as Element)
      ).toEqual({})
    );
    fireEvent.click(screen.getByRole('button', { name: 'Movies' }));
    expect(resolvedStyle(home)['animation-duration']).toBe('0s');

    // The next screen, and the home on Back, have their own.
    fireEvent.click(await screen.findByRole('button', { name: 'Northwind' }));
    const movie = fadeAround(await heading('Northwind'));
    expect(resolvedStyle(movie)).not.toHaveProperty('animation-duration');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    const back = fadeAround(await banner());
    expect(resolvedStyle(back)).not.toHaveProperty('animation-duration');
  });
});
