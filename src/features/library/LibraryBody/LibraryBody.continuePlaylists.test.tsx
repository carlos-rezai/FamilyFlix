import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { LibraryBody } from './LibraryBody';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import type { PlaylistContinueEntry, RowView } from '@/types';
import {
  continueRow,
  removeFromContinue,
} from '@/test-support/continueRemoval/continueRemoval';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { LocationProbe, url } from '@/test-support/LocationProbe/LocationProbe';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeEpisodeContinueEntry } from '@/test-support/makeEpisodeContinueEntry/makeEpisodeContinueEntry';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';

/**
 * 89, Playlists, Phase 12 (issue #852): the started playlists' cards, first in
 * the **Continue Watching row** in each of the four bodies, in the order the
 * server gave. A press plays the title the card names, in the playlist. Taking
 * one off the row is issue #853's: until then its card has no _Remove_.
 */

/** Third of nine, a quarter of the way into S01E04. */
const FRIDAY: PlaylistContinueEntry = {
  id: 'fri',
  name: 'Friday family night',
  collage: [{ titleId: 'harbor', posterPath: null, backdropPath: null }],
  current: episodeEntry('series:harbor', 1, 4, {
    resumePositionSeconds: 600,
    runtimeMinutes: 40,
  }),
  position: 3,
  total: 9,
};

/** Second of three, half of the way into the film. */
const SUNDAY: PlaylistContinueEntry = {
  id: 'sun',
  name: 'Sunday',
  collage: [{ titleId: 'comet', posterPath: null, backdropPath: null }],
  current: movieEntry('comet', 'Comet Season', {
    resumePositionSeconds: 3000,
    runtimeMinutes: 100,
  }),
  position: 2,
  total: 3,
};

const FILMS = ['Alpha', 'Bravo'].map((title) =>
  makeMovie({
    id: title.toLowerCase(),
    title,
    resumePositionSeconds: 600,
    status: 'in-progress',
  })
);
const EPISODES = ['Alpha', 'Bravo'].map((title) =>
  makeEpisodeContinueEntry(
    { id: `${title.toLowerCase()}-e4` },
    { id: title.toLowerCase(), title }
  )
);

interface Body {
  body: string;
  rowView: RowView;
  tab: string;
  /** The payload with nothing else in the library. */
  bare: Record<string, unknown>;
  /** The two titles in progress, and what their cards are called. */
  started: unknown[];
  cards: [string, string];
}

const FILM_CARDS: [string, string] = ['Alpha', 'Bravo'];
const EPISODE_CARDS: [string, string] = ['Alpha · S02E04', 'Bravo · S02E04'];

const BODIES: Body[] = [
  {
    body: 'movies by genre',
    rowView: 'genre',
    tab: '/',
    bare: { rows: [], favorites: [], other: null },
    started: FILMS,
    cards: FILM_CARDS,
  },
  {
    body: 'all movies',
    rowView: 'all',
    tab: '/',
    bare: { movies: [] },
    started: FILMS,
    cards: FILM_CARDS,
  },
  {
    body: 'all series',
    rowView: 'all',
    tab: '/?tab=series',
    bare: { series: [], episodeCount: 0 },
    started: EPISODES,
    cards: EPISODE_CARDS,
  },
  {
    body: 'series by genre',
    rowView: 'genre',
    tab: '/?tab=series',
    bare: { rows: [], favorites: [], other: null },
    started: EPISODES,
    cards: EPISODE_CARDS,
  },
];

const fetchMock =
  vi.fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>();

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** One body over a payload; every write is echoed. */
function renderBody(
  { rowView, tab, bare }: Body,
  row: {
    continuePlaylists: PlaylistContinueEntry[];
    continueWatching?: unknown[];
  },
  entry = tab
) {
  // A body that lists its titles holds those in progress too.
  const { continueWatching = [] } = row;
  const listed = { ...bare };
  if ('movies' in bare) {
    listed.movies = continueWatching;
  }
  fetchMock.mockImplementation((_input, init) =>
    Promise.resolve(
      okResponse(
        init?.body === undefined
          ? { ...listed, ...row, continueWatching }
          : JSON.parse(String(init.body))
      )
    )
  );
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <DisplayPreferenceContext.Provider
            value={makeDisplayPreferenceApi({
              movieRowView: rowView,
              seriesRowView: rowView,
            })}
          >
            <LibraryBody />
          </DisplayPreferenceContext.Provider>
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

const card = (name: string) => screen.findByRole('button', { name });

const removeOf = (title: string) =>
  screen.getByRole('button', {
    name: `Remove “${title}” from Continue Watching`,
  });

describe.each(BODIES)('Continue Watching’s playlists: $body', (body) => {
  const row = {
    continuePlaylists: [SUNDAY, FRIDAY],
    continueWatching: body.started,
  };

  it('draws them first, in the order given, then the titles in progress', async () => {
    renderBody(body, row);

    await screen.findByRole('region', { name: 'Continue Watching' });
    const names = continueRow()
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))
      .filter((name) => name !== 'Edit Continue Watching');
    expect(names).toEqual(['Sunday', 'Friday family night', ...body.cards]);
  });

  it('plays the title the card names, in the playlist', async () => {
    renderBody(body, row);

    fireEvent.click(await card('Friday family night'));

    expect(url()).toBe('/episode/s1e4/play?playlist=fri&item=series%3Aharbor');
  });

  it('plays a film the same way, from the keyboard', async () => {
    renderBody(body, row);
    const sunday = await card('Sunday');

    sunday.focus();
    expect(document.activeElement).toBe(sunday);
    fireEvent.keyDown(sunday, { key: 'Enter' });

    expect(url()).toBe('/movie/comet/play?playlist=sun&item=movie%3Acomet');
  });

  it.each([
    ['with nothing else in the library', ''],
    ['under a search only its name matches', 'q=friday'],
  ])('draws a playlist %s', async (_when, search) => {
    const joint = body.tab.includes('?') ? '&' : '?';
    renderBody(
      body,
      { continuePlaylists: [FRIDAY] },
      search === '' ? body.tab : `${body.tab}${joint}${search}`
    );

    expect(await card('Friday family night')).toBeDefined();
  });

  it('says Nothing here below a playlist only its name brought up', async () => {
    const joint = body.tab.includes('?') ? '&' : '?';
    renderBody(
      body,
      { continuePlaylists: [FRIDAY] },
      `${body.tab}${joint}q=friday`
    );

    const friday = await card('Friday family night');
    expect(comesBefore(friday, screen.getByText('Nothing here'))).toBe(true);
  });

  it('says what an empty library says below a playlist', async () => {
    renderBody(body, { continuePlaylists: [FRIDAY] });

    const friday = await card('Friday family night');
    const said = screen.getByText(
      body.tab === '/' ? 'Your library is empty' : '0 series · 0 episodes'
    );
    expect(comesBefore(friday, said)).toBe(true);
  });

  it('draws no Edit over playlists alone', async () => {
    renderBody(body, { continuePlaylists: [SUNDAY, FRIDAY] });

    await card('Sunday');
    expect(
      screen.queryByRole('button', { name: /editing|Edit Continue/i })
    ).toBeNull();
  });

  it('ends Continue edit when the last title goes', async () => {
    renderBody(body, {
      continuePlaylists: [SUNDAY],
      continueWatching: [body.started[0]],
    });
    await removeFromContinue(body.cards[0]);

    // The playlist's card opens again, and nothing offers to edit it.
    expect(await card('Sunday')).toBeDefined();
    expect(screen.queryByText(/^Remove titles from this row/)).toBeNull();
    expect(
      screen.queryByRole('button', { name: /editing|Edit Continue/i })
    ).toBeNull();
    await screen.findByText(
      `Removed “${body.cards[0]}” from Continue Watching.`
    );
  });

  it('says Nothing here under a search that leaves no playlist either', async () => {
    const joint = body.tab.includes('?') ? '&' : '?';
    renderBody(body, { continuePlaylists: [] }, `${body.tab}${joint}q=zebra`);

    expect(await screen.findByText('Nothing here')).toBeDefined();
  });

  it('gives a playlist’s card no Remove in Continue edit, and no press', async () => {
    renderBody(body, row);
    await card('Sunday');

    fireEvent.click(
      screen.getByRole('button', { name: 'Edit Continue Watching' })
    );

    expect(
      screen
        .getAllByRole('button', { name: /^Remove “/ })
        .map((button) => button.getAttribute('aria-label'))
    ).toEqual(
      body.cards.map((title) => `Remove “${title}” from Continue Watching`)
    );
    fireEvent.click(continueRow().getByText('Sunday'));
    expect(url()).toBe(body.tab);
  });

  it.each([
    ['the next card', 0, 1],
    ['the previous one, after the last', 1, 0],
  ])(
    'still hands the focus after a removal to %s',
    async (_heir, removed, heir) => {
      renderBody(body, row);
      await card('Sunday');

      await removeFromContinue(body.cards[removed]);

      expect(document.activeElement).toBe(removeOf(body.cards[heir]));
      expect(continueRow().getByText('Sunday')).toBeDefined();
      await screen.findByText(
        `Removed “${body.cards[removed]}” from Continue Watching.`
      );
    }
  );
});

describe('Continue Watching’s playlists: what the card says', () => {
  const [, ALL_MOVIES] = BODIES;
  const atStart = { resumePositionSeconds: 0, runtimeMinutes: 40 };

  it.each<[string, Partial<PlaylistContinueEntry>, string, string]>([
    ['an episode', {}, '3 of 9 · Resume S01E04', '25'],
    [
      'a movie',
      { current: SUNDAY.current, position: 2, total: 3 },
      '2 of 3 · Resume Comet Season',
      '50',
    ],
    [
      'an episode with no position',
      {
        current: episodeEntry('series:harbor', 1, 4, atStart),
        position: 4,
        total: 6,
      },
      '4 of 6 · Up next S01E04',
      '50',
    ],
    [
      'a movie with no position',
      {
        current: movieEntry('comet', 'Comet Season', atStart),
        position: 1,
        total: 3,
      },
      '1 of 3 · Up next Comet Season',
      '0',
    ],
  ])('on %s', async (_what, overrides, label, progress) => {
    renderBody(ALL_MOVIES, {
      continuePlaylists: [{ ...FRIDAY, ...overrides }],
    });

    await card('Friday family night');
    expect(screen.getByText(label)).toBeDefined();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe(
      progress
    );
  });

  it('draws the collage’s posters, and wears the Playlist tag', async () => {
    const { container } = renderBody(ALL_MOVIES, {
      continuePlaylists: [
        {
          ...FRIDAY,
          collage: ['a', 'b'].map((titleId) => ({
            titleId,
            posterPath: `${titleId}/poster.jpg`,
            backdropPath: null,
          })),
        },
      ],
    });

    await card('Friday family night');
    expect(
      [...container.querySelectorAll('img')].map((img) =>
        img.getAttribute('src')
      )
    ).toEqual(['/api/images/a/poster.jpg', '/api/images/b/poster.jpg']);
    expect(screen.getByText(/^playlist$/i)).toBeDefined();
  });

  it('leaves a film watched through the playlist its own card', async () => {
    renderBody(ALL_MOVIES, {
      continuePlaylists: [
        {
          ...SUNDAY,
          current: movieEntry('alpha', 'Alpha', { resumePositionSeconds: 600 }),
        },
      ],
      continueWatching: [FILMS[0]],
    });

    await card('Sunday');
    expect(continueRow().getByRole('button', { name: 'Alpha' })).toBeDefined();
    expect(continueRow().getByText('2 of 3 · Resume Alpha')).toBeDefined();
  });
});
