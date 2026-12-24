import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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
  type SentWrite,
} from '@/test-support/continueRemoval/continueRemoval';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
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
 * server gave. A press plays the title the card names, in the playlist. Issue
 * #853: **Continue edit** takes a playlist's card off the row too, through the
 * playlist's own route, with an _Undo_.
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

const FILM_ROW = { genre: 'Drama', count: 2, movies: FILMS };
const SHOWS = EPISODES.map(({ series }) => series);
const SHOW_ROW = { genre: 'Drama', count: 2, series: SHOWS };

interface Body {
  body: string;
  rowView: RowView;
  tab: string;
  /** The payload with nothing else in the library. */
  bare: Record<string, unknown>;
  /** The payload with the two titles in it, wherever the body lists titles. */
  listed: Record<string, unknown>;
  /** The two titles in progress, and what their cards are called. */
  started: unknown[];
  cards: [string, string];
  /** Where the first one's removal is saved. */
  route: string;
}

const FILM_CARDS: [string, string] = ['Alpha', 'Bravo'];
const EPISODE_CARDS: [string, string] = ['Alpha · S02E04', 'Bravo · S02E04'];

const BODIES: Body[] = [
  {
    body: 'movies by genre',
    rowView: 'genre',
    tab: '/',
    bare: { rows: [], favorites: [], other: null },
    listed: { rows: [FILM_ROW], favorites: [], other: null },
    started: FILMS,
    cards: FILM_CARDS,
    route: '/api/movies/alpha/continue-removed',
  },
  {
    body: 'all movies',
    rowView: 'all',
    tab: '/',
    bare: { movies: [] },
    listed: { movies: FILMS },
    started: FILMS,
    cards: FILM_CARDS,
    route: '/api/movies/alpha/continue-removed',
  },
  {
    body: 'all series',
    rowView: 'all',
    tab: '/?tab=series',
    bare: { series: [], episodeCount: 0 },
    listed: { series: SHOWS, episodeCount: 8 },
    started: EPISODES,
    cards: EPISODE_CARDS,
    route: '/api/series/alpha/continue-removed',
  },
  {
    body: 'series by genre',
    rowView: 'genre',
    tab: '/?tab=series',
    bare: { rows: [], favorites: [], other: null },
    listed: { rows: [SHOW_ROW], favorites: [], other: null },
    started: EPISODES,
    cards: EPISODE_CARDS,
    route: '/api/series/alpha/continue-removed',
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

/** The Continue Watching row, as a payload holds it. */
interface Row {
  continuePlaylists: PlaylistContinueEntry[];
  continueWatching?: unknown[];
}

/** One body over a payload; every write is echoed. */
function renderBody({ rowView, tab, bare }: Body, row: Row, entry = tab) {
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
  return mount(rowView, entry);
}

/** The body under a **Row view**, over whatever `fetchMock` answers. */
function mount(rowView: RowView, entry: string) {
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

/**
 * One body over a server that remembers what is **Removed from Continue**: a
 * read leaves it out of the row, and holds the rest in its order. `refusing`
 * refuses every write. Answers the writes, and how many reads there were.
 */
function renderServed(
  { rowView, tab, bare, listed }: Body,
  { continuePlaylists, continueWatching = [] }: Row,
  { refusing = false } = {}
) {
  const writes: SentWrite[] = [];
  const removed = new Set<string>();
  const reads = { count: 0 };
  const kind = tab === '/' ? 'movies' : 'series';
  const titleId = (entry: unknown) =>
    kind === 'movies'
      ? (entry as { id: string }).id
      : (entry as { series: { id: string } }).series.id;
  fetchMock.mockImplementation((input, init) => {
    if (init?.body === undefined) {
      reads.count += 1;
      return Promise.resolve(
        okResponse({
          ...(continueWatching.length === 0 ? bare : listed),
          continuePlaylists: continuePlaylists.filter(
            ({ id }) => !removed.has(`/api/playlists/${id}/continue-removed`)
          ),
          continueWatching: continueWatching.filter(
            (entry) =>
              !removed.has(`/api/${kind}/${titleId(entry)}/continue-removed`)
          ),
        })
      );
    }
    const to = String(input);
    const body = JSON.parse(String(init.body)) as { value: boolean };
    writes.push({ url: to, body });
    if (refusing) {
      return Promise.resolve(serverErrorResponse());
    }
    if (body.value) {
      removed.add(to);
    } else {
      removed.delete(to);
    }
    return Promise.resolve(okResponse(body));
  });
  mount(rowView, tab);
  return { writes, reads };
}

const card = (name: string) => screen.findByRole('button', { name });

const removeOf = (title: string) =>
  screen.getByRole('button', {
    name: `Remove “${title}” from Continue Watching`,
  });

/** Every _Remove_ in the row, in the order drawn. */
const removes = () =>
  screen
    .queryAllByRole('button', { name: /^Remove “/ })
    .map((button) => button.getAttribute('aria-label'));

const removeNames = (...titles: string[]) =>
  titles.map((title) => `Remove “${title}” from Continue Watching`);

const removedLine = (title: string) =>
  `Removed “${title}” from Continue Watching.`;

const edit = () =>
  screen.findByRole('button', { name: 'Edit Continue Watching' });

/** Presses _Undo_ on the notice naming `title`, once it is up. */
async function undo(title: string) {
  await screen.findByText(removedLine(title));
  const notice = screen
    .getAllByRole('status')
    .find((status) => within(status).queryByText(removedLine(title)));
  fireEvent.click(within(notice!).getByRole('button', { name: 'Undo' }));
}

const FRIDAY_ROUTE = '/api/playlists/fri/continue-removed';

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

  it('says Nothing here under a search that leaves no playlist either', async () => {
    const joint = body.tab.includes('?') ? '&' : '?';
    renderBody(body, { continuePlaylists: [] }, `${body.tab}${joint}q=zebra`);

    expect(await screen.findByText('Nothing here')).toBeDefined();
  });

  it('gives every card a Remove that names it in Continue edit, and no press', async () => {
    renderBody(body, row);

    fireEvent.click(await edit());

    expect(removes()).toEqual(
      removeNames('Sunday', 'Friday family night', ...body.cards)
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

describe.each(BODIES)('Removing a playlist from Continue: $body', (body) => {
  const row = {
    continuePlaylists: [SUNDAY, FRIDAY],
    continueWatching: body.started,
  };

  it('takes the card out at once, saves it to the playlist’s route and reads again', async () => {
    const { writes, reads } = renderServed(body, row);

    await removeFromContinue('Friday family night');

    const left = removeNames('Sunday', ...body.cards);
    expect(removes()).toEqual(left);
    expect(
      await screen.findByText(removedLine('Friday family night'))
    ).toBeDefined();
    expect(writes).toEqual([{ url: FRIDAY_ROUTE, body: { value: true } }]);
    await waitFor(() => expect(reads.count).toBe(2));
    expect(removes()).toEqual(left);
    expect(url()).toBe(body.tab);
  });

  it('puts it back in its place on Undo, through the same route', async () => {
    const { writes } = renderServed(body, row);

    await removeFromContinue('Friday family night');
    await undo('Friday family night');

    await waitFor(() =>
      expect(removes()).toEqual(
        removeNames('Sunday', 'Friday family night', ...body.cards)
      )
    );
    expect(writes).toEqual([
      { url: FRIDAY_ROUTE, body: { value: true } },
      { url: FRIDAY_ROUTE, body: { value: false } },
    ]);
  });

  it('puts it back in its place when the save is refused, and says nothing', async () => {
    const { writes, reads } = renderServed(body, row, { refusing: true });

    await removeFromContinue('Friday family night');
    expect(removes()).toEqual(removeNames('Sunday', ...body.cards));

    await waitFor(() =>
      expect(removes()).toEqual(
        removeNames('Sunday', 'Friday family night', ...body.cards)
      )
    );
    expect(writes).toHaveLength(1);
    expect(reads.count).toBe(1);
    expect(screen.queryByText(/^Removed “/)).toBeNull();
  });

  it('is told apart from a title’s: each Undo brings back its own', async () => {
    const { writes } = renderServed(body, row);
    const [title, other] = body.cards;

    await removeFromContinue('Sunday');
    fireEvent.click(removeOf(title));
    expect(removes()).toEqual(removeNames('Friday family night', other));

    await screen.findByText(removedLine('Sunday'));
    await undo(title);

    await waitFor(() =>
      expect(removes()).toEqual(
        removeNames('Friday family night', title, other)
      )
    );
    expect(writes).toEqual([
      { url: '/api/playlists/sun/continue-removed', body: { value: true } },
      { url: body.route, body: { value: true } },
      { url: body.route, body: { value: false } },
    ]);
  });

  it('is offered over playlists alone', async () => {
    renderServed(body, { continuePlaylists: [SUNDAY, FRIDAY] });

    fireEvent.click(await edit());

    expect(removes()).toEqual(removeNames('Sunday', 'Friday family night'));
  });

  it('empties the row, and Undo brings the card back still being edited', async () => {
    renderServed(body, { continuePlaylists: [FRIDAY] });

    await removeFromContinue('Friday family night');
    expect(
      screen.queryByRole('region', { name: 'Continue Watching' })
    ).toBeNull();

    await undo('Friday family night');

    await waitFor(() =>
      expect(removes()).toEqual(removeNames('Friday family night'))
    );
    expect(
      screen.getByRole('button', { name: 'Done editing Continue Watching' })
    ).toBeDefined();
  });

  it('stays in Continue edit when the last title goes, the focus on the last playlist', async () => {
    renderServed(body, {
      continuePlaylists: [SUNDAY],
      continueWatching: [body.started[0]],
    });

    await removeFromContinue(body.cards[0]);

    expect(removes()).toEqual(removeNames('Sunday'));
    expect(document.activeElement).toBe(removeOf('Sunday'));
    await screen.findByText(removedLine(body.cards[0]));
    expect(removes()).toEqual(removeNames('Sunday'));
  });

  it.each([
    ['the next playlist', 'Sunday', 'Friday family night'],
    ['the first title, after the last playlist', 'Friday family night', null],
  ])('hands the focus to %s', async (_heir, removed, heir) => {
    renderServed(body, row);

    await removeFromContinue(removed);

    expect(document.activeElement).toBe(removeOf(heir ?? body.cards[0]));
    await screen.findByText(removedLine(removed));
  });

  it('is done from the keyboard: Tab from Done, then Enter', async () => {
    const { writes } = renderServed(body, row);
    (await edit()).focus();
    await userEvent.keyboard('{Enter}');

    await userEvent.tab();
    expect(document.activeElement).toBe(removeOf('Sunday'));
    await userEvent.keyboard('{Enter}');

    expect(document.activeElement).toBe(removeOf('Friday family night'));
    await screen.findByText(removedLine('Sunday'));
    expect(writes).toEqual([
      { url: '/api/playlists/sun/continue-removed', body: { value: true } },
    ]);
    expect(url()).toBe(body.tab);
  });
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
