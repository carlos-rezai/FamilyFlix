import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  LocationProbe,
  navigationType,
  pathname,
  search,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  emptyPlaylistDetailJson,
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import {
  paintedBackgrounds,
  paintedColour,
} from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { stubImage } from '@/test-support/stubImage/stubImage';
import type { PlaylistCursor, QueueEntry } from '@/types';
import { gradientFromId } from '@/utils';

/**
 * 89, Playlists, Phase 2 (issue #837): `/playlist/:id`, a playlist with no
 * titles: its name and the empty words; or, for one that isn't there, the
 * message that leads back to the tab. Issue #839: one that holds movies lists
 * them by title. Issue #840: each row's picture, length and kind, over the
 * first title's backdrop; a row opens its title's page. Phase 5 (issue #842):
 * _Play_ runs the **Playlist queue** from the top. Phase 6 (issue #844): a
 * started playlist says _Resume_ and plays from its cursor, and the row it is
 * on says so. Phase 7 (issue #846): the **Loop** switch, and the sentence under
 * the items that says what it does. Phase 8 (issue #847): each row has its ⋯,
 * whose own suite is `PlaylistPage.edit.test.tsx`. Phase 9 (issue #848): the
 * page has a ⋯ of its own, whose suite is `PlaylistPage.rename.test.tsx`. Phase
 * 10 (issue #850): _Add titles_, whose suite is `PlaylistPage.add.test.tsx`.
 * Phase 12 (issue #853): one **Removed from Continue** still says _Resume_.
 * Issue #859: the backdrop is drawn once decoded, whose suite is
 * `PlaylistPage.warm.test.tsx`.
 */

const SUNDAY = playlistDetailJson(
  makePlaylist({
    id: 'sun',
    name: 'Sunday',
    items: ['m3', 'm1', 'm2'].map((movieId) => ({ kind: 'movie', movieId })),
  }),
  ['Ronin', 'Heat', 'Amelie']
);

/** _Mixed_: a season, a film, a whole series, and a film little is known of. */
const MIXED = {
  ...playlistDetailJson(
    makePlaylist({
      id: 'mix',
      name: 'Mixed',
      items: [
        { kind: 'season', seriesId: 's1', season: 2 },
        { kind: 'movie', movieId: 'm1' },
        { kind: 'series', seriesId: 's1' },
        { kind: 'movie', movieId: 'm2' },
      ],
    }),
    ['Harbor & Vine', 'Heat', 'Harbor & Vine', 'Ronin'],
    [
      {
        episodeCount: 8,
        runtimeMinutes: 384,
        art: {
          titleId: 's1',
          posterPath: 'harbor/s02.jpg',
          backdropPath: 'harbor/backdrop.jpg',
        },
      },
      {
        year: 1995,
        runtimeMinutes: 170,
        art: {
          titleId: 'm1',
          posterPath: 'heat/poster.jpg',
          backdropPath: 'heat/backdrop.jpg',
        },
      },
      { seasonCount: 3, episodeCount: 24, runtimeMinutes: 1152 },
      {
        art: {
          titleId: 'm2',
          posterPath: 'ronin/poster.jpg',
          backdropPath: null,
        },
      },
    ]
  ),
  runtimeMinutes: 1706,
};

// The page decodes its backdrop before drawing it, which jsdom can't.
const images = stubImage();

/** What `/api/playlists/mix` answers. */
let mixed: Omit<typeof MIXED, 'queue'> & { queue: QueueEntry[] };

beforeEach(() => {
  mixed = MIXED;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        String(input) === '/api/playlists/fri'
          ? okResponse(emptyPlaylistDetailJson('fri', 'Friday family night'))
          : String(input) === '/api/playlists/sun'
            ? okResponse(SUNDAY)
            : String(input) === '/api/playlists/mix'
              ? okResponse(mixed)
              : notFoundResponse('Playlist not found')
      )
    )
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAt(entries: string[]) {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={entries}>
        <LocationProbe />
        <SnackbarProvider>
          <Routes>
            <Route path="/" element={<span>Library</span>} />
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('PlaylistPage: an empty playlist', () => {
  it('draws its name and says it is empty', async () => {
    renderAt(['/playlist/fri']);

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Friday family night',
      })
    ).toBeDefined();
    expect(screen.getByText('Nothing in this playlist yet')).toBeDefined();
    expect(
      screen.getByText(
        'Add movies, whole series or single seasons. They play in the order you list them.'
      )
    ).toBeDefined();
  });

  it('draws no control whose mechanism is still to come', async () => {
    renderAt(['/playlist/fri']);
    await screen.findByRole('heading', { level: 1 });

    expect(
      screen
        .getAllByRole('button')
        .map((button) => button.title || button.textContent)
    ).toEqual([
      'Back to playlists',
      'More for this playlist',
      'Loop: start over after the last title',
      'Add titles',
      'Add titles',
    ]);
  });

  it('goes back to the tab when it was opened by its address', async () => {
    renderAt(['/playlist/fri']);
    await screen.findByRole('heading', { level: 1 });
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Back to playlists' })
    );
    await user.keyboard('{Enter}');

    await waitFor(() => expect(url()).toBe('/?tab=playlists'));
  });
});

describe('PlaylistPage: a playlist of movies', () => {
  it('lists them by title, in the playlist’s order', async () => {
    renderAt(['/playlist/sun']);

    const ronin = await screen.findByText('Ronin');
    const heat = screen.getByText('Heat');
    expect(comesBefore(ronin, heat)).toBe(true);
    expect(comesBefore(heat, screen.getByText('Amelie'))).toBe(true);
    expect(screen.queryByText('Nothing in this playlist yet')).toBeNull();
  });
});

describe('PlaylistPage: the rows', () => {
  /** The rows' names, by which each is found: its title, then its kind. */
  const SEASON = /Harbor & Vine.*Season 2/;
  const HEAT = /Heat.*Movie/;
  const SERIES = /Harbor & Vine.*Series/;
  const RONIN = /Ronin.*Movie/;

  const row = (name: RegExp) => screen.getByRole('button', { name });

  async function renderMixed() {
    const view = renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1, name: 'Mixed' });
    return view;
  }

  it('numbers them in playing order, each with its line and kind', async () => {
    await renderMixed();

    const rows = [SEASON, HEAT, SERIES, RONIN].map(row);
    rows.slice(1).forEach((each, i) => {
      expect(comesBefore(rows[i], each)).toBe(true);
    });
    const [season, heat, series, ronin] = rows.map((each) => within(each));
    expect(season.getByText('1')).toBeDefined();
    expect(season.getByText('8 episodes · 6h 24m')).toBeDefined();
    expect(season.getByText('Season 2')).toBeDefined();
    expect(heat.getByText('2')).toBeDefined();
    expect(heat.getByText('1995 · 2h 50m')).toBeDefined();
    expect(heat.getByText('Movie')).toBeDefined();
    expect(series.getByText('3')).toBeDefined();
    expect(series.getByText('3 seasons · 24 episodes · 19h 12m')).toBeDefined();
    expect(series.getByText('Series')).toBeDefined();
    expect(ronin.getByText('4')).toBeDefined();
  });

  it('leaves what isn’t known out of a row’s line', async () => {
    mixed = {
      ...MIXED,
      items: [
        { ...MIXED.items[0], episodeCount: 1, runtimeMinutes: null },
        { ...MIXED.items[1], runtimeMinutes: null },
        { ...MIXED.items[2], seasonCount: 1, runtimeMinutes: null },
        { ...MIXED.items[3], runtimeMinutes: 122 },
      ],
    };
    await renderMixed();

    expect(within(row(SEASON)).getByText('1 episode')).toBeDefined();
    expect(within(row(HEAT)).getByText('1995')).toBeDefined();
    expect(
      within(row(SERIES)).getByText('1 season · 24 episodes')
    ).toBeDefined();
    expect(within(row(RONIN)).getByText('2h 2m')).toBeDefined();
  });

  it('draws each title’s backdrop, or its gradient, never its poster', async () => {
    await renderMixed();

    const pictures = (name: RegExp) =>
      Array.from(row(name).querySelectorAll('img')).map((img) =>
        img.getAttribute('src')
      );
    expect(pictures(SEASON)).toEqual(['/api/images/harbor/backdrop.jpg']);
    expect(pictures(HEAT)).toEqual(['/api/images/heat/backdrop.jpg']);
    expect(pictures(RONIN)).toEqual([]);
    expect(paintedBackgrounds(row(RONIN)).join('\n')).toContain(
      paintedColour(gradientFromId('m2').g1)
    );
  });

  it('says how long the playlist is under its name', async () => {
    await renderMixed();

    expect(screen.getByText('4 titles · 28h 26m')).toBeDefined();
  });

  it.each([
    ['a movie', HEAT, '/movie/m1'],
    ['a series', SERIES, '/series/s1'],
    ['a season', SEASON, '/series/s1/season/2'],
  ])('opens %s’s own page from its row', async (_, name, path) => {
    await renderMixed();

    await userEvent.click(row(name));

    await waitFor(() => expect(url()).toBe(path));
    expect(navigationType()).toBe('PUSH');
  });

  it('reaches Back, the page’s ⋯, Loop, Add titles, then each row and its ⋯ in order, by Tab, and opens one on Enter', async () => {
    await renderMixed();
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Back to playlists' })
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'More for this playlist' })
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Loop' })
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Add titles' })
    );
    for (const name of [SEASON, HEAT, SERIES, RONIN]) {
      await user.tab();
      expect(document.activeElement).toBe(row(name));
      await user.tab();
      expect(document.activeElement?.getAttribute('aria-label')).toMatch(
        /^More for /
      );
    }
    await user.tab({ shift: true });
    expect(document.activeElement).toBe(row(RONIN));
    await user.keyboard('{Enter}');

    await waitFor(() => expect(url()).toBe('/movie/m2'));
  });
});

describe('PlaylistPage: Play', () => {
  const playButton = () => screen.queryByRole('button', { name: 'Play' });

  async function renderWith(queue: QueueEntry[]) {
    mixed = { ...MIXED, queue };
    renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1, name: 'Mixed' });
  }

  it.each([
    [
      'a movie',
      movieEntry('m1', 'Heat'),
      '/movie/m1/play',
      { playlist: 'mix', item: 'movie:m1' },
    ],
    [
      'an episode',
      episodeEntry('season:s1:2', 2, 1),
      '/episode/s2e1/play',
      { playlist: 'mix', item: 'season:s1:2' },
    ],
  ])(
    'plays the first of the queue, %s, on its own play route',
    async (_, first, path, query) => {
      await renderWith([first, movieEntry('m2', 'Ronin')]);

      await userEvent.click(screen.getByRole('button', { name: 'Play' }));

      await waitFor(() => expect(pathname()).toBe(path));
      expect(Object.fromEntries(new URLSearchParams(search() ?? ''))).toEqual(
        query
      );
      expect(navigationType()).toBe('PUSH');
    }
  );

  it('isn’t drawn when the titles hold nothing to play', async () => {
    await renderWith([]);

    expect(screen.getByRole('button', { name: /^Ronin/ })).toBeDefined();
    expect(playButton()).toBeNull();
  });
});

describe('PlaylistPage: where the playlist is', () => {
  const SEASON_2 = 'season:s1:2';
  const SERIES = 'series:s1';

  /**
   * _Mixed_'s queue, by place: S02E01, _Heat_, S02E01 again, S03E04, _Ronin_.
   */
  const ENTRIES: QueueEntry[] = [
    episodeEntry(SEASON_2, 2, 1),
    movieEntry('m1', 'Heat'),
    episodeEntry(SERIES, 2, 1),
    episodeEntry(SERIES, 3, 4),
    movieEntry('m2', 'Ronin'),
  ];

  /** The queue with `place`, counted from 1, left at 11:00. */
  const leftAt = (place: number) =>
    ENTRIES.map((entry, i) =>
      i === place - 1 ? { ...entry, resumePositionSeconds: 660 } : entry
    );

  async function renderOn(cursor: PlaylistCursor | null, queue = ENTRIES) {
    mixed = { ...MIXED, playlist: { ...MIXED.playlist, cursor }, queue };
    renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1, name: 'Mixed' });
  }

  const plays = () =>
    screen
      .queryAllByRole('button', { name: /^(Play|Resume)/ })
      .map((button) => button.textContent);

  /** Every row's current line, `null` for a row with none. */
  const lines = () =>
    screen
      .getAllByRole('listitem')
      .map(
        (row) =>
          within(row).queryByText(/^(Resume|Up next)/)?.textContent ?? null
      );

  const FILM: PlaylistCursor = { itemKey: 'movie:m1', episodeId: null };
  const IN_SERIES: PlaylistCursor = { itemKey: SERIES, episodeId: 's3e4' };

  it('still says Resume once Removed from Continue', async () => {
    mixed = {
      ...MIXED,
      playlist: {
        ...MIXED.playlist,
        cursor: FILM,
        lastPlayedAt: '2026-12-10T20:00:00.000Z',
        continueRemovedAt: '2026-12-11T09:00:00.000Z',
      },
      queue: leftAt(2),
    };
    renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1, name: 'Mixed' });

    expect(plays()).toEqual(['Resume · 2 of 5']);
    expect(lines()).toEqual([null, 'Resume', null, null]);
  });

  it.each<[string, PlaylistCursor, string, string, object]>([
    [
      'a film',
      FILM,
      'Resume · 2 of 5',
      '/movie/m1/play',
      { playlist: 'mix', item: 'movie:m1' },
    ],
    [
      'an episode',
      IN_SERIES,
      'Resume · 4 of 5',
      '/episode/s3e4/play',
      { playlist: 'mix', item: SERIES },
    ],
    [
      'an episode the queue holds twice',
      { itemKey: SERIES, episodeId: 's2e1' },
      'Resume · 3 of 5',
      '/episode/s2e1/play',
      { playlist: 'mix', item: SERIES },
    ],
  ])(
    'resumes %s from the button, which counts its place',
    async (_, cursor, label, path, query) => {
      await renderOn(cursor);
      expect(plays()).toEqual([label]);

      await userEvent.click(screen.getByRole('button', { name: label }));

      await waitFor(() => expect(pathname()).toBe(path));
      expect(Object.fromEntries(new URLSearchParams(search() ?? ''))).toEqual(
        query
      );
      expect(navigationType()).toBe('PUSH');
    }
  );

  it.each<
    [string, PlaylistCursor, QueueEntry[] | undefined, Array<string | null>]
  >([
    ['a film under way', FILM, leftAt(2), [null, 'Resume', null, null]],
    ['a film to start', FILM, undefined, [null, 'Up next', null, null]],
    [
      'a series’ episode under way',
      IN_SERIES,
      leftAt(4),
      [null, null, 'Resume · S03E04', null],
    ],
    [
      'a series’ episode to start',
      IN_SERIES,
      undefined,
      [null, null, 'Up next · S03E04', null],
    ],
    [
      'a season’s episode, held by a series too',
      { itemKey: SEASON_2, episodeId: 's2e1' },
      leftAt(1),
      ['Resume · S02E01', null, null, null],
    ],
  ])(
    'says so on the row of %s, and on no other',
    async (_, cursor, queue, expected) => {
      await renderOn(cursor, queue);

      expect(lines()).toEqual(expected);
    }
  );

  /** Cursors that name nothing in the queue: a playlist not started. */
  const NOT_STARTED: [string, PlaylistCursor | null][] = [
    ['no cursor', null],
    ['a title taken out', { itemKey: 'movie:gone', episodeId: null }],
    ['an episode that is gone', { itemKey: SERIES, episodeId: 'gone' }],
    [
      'an episode held by another title alone',
      { itemKey: SEASON_2, episodeId: 's3e4' },
    ],
  ];

  it.each(NOT_STARTED)(
    'reads as not started on %s: Play, from the first',
    async (_, cursor) => {
      await renderOn(cursor, leftAt(1));

      expect(plays()).toEqual(['Play']);
      expect(lines()).toEqual(['Up next', null, null, null]);
      await userEvent.click(screen.getByRole('button', { name: 'Play' }));
      await waitFor(() => expect(pathname()).toBe('/episode/s2e1/play'));
      expect(new URLSearchParams(search() ?? '').get('item')).toBe(SEASON_2);
    }
  );

  it('says Up next on the first row that has something to play', async () => {
    await renderOn(null, ENTRIES.slice(1));

    expect(lines()).toEqual([null, 'Up next', null, null]);
  });

  it('says nothing on any row when the titles hold nothing to play', async () => {
    await renderOn(FILM, []);

    expect(plays()).toEqual([]);
    expect(lines()).toEqual([null, null, null, null]);
  });
});

describe('PlaylistPage: Loop', () => {
  const STOPS = 'It plays top to bottom and stops after the last title.';
  const STARTS_AGAIN =
    'Loop is on: after the last title it starts again from the first.';

  const loopPill = () => screen.getByRole('button', { name: 'Loop' });

  /** The switch says whether it is on, and so does the one sentence drawn. */
  function expectLoop(on: boolean) {
    expect(loopPill().getAttribute('aria-pressed')).toBe(String(on));
    expect(loopPill().title).toBe(
      on
        ? 'Looping: starts over after the last title'
        : 'Loop: start over after the last title'
    );
    expect(screen.queryByText(on ? STARTS_AGAIN : STOPS)).not.toBeNull();
    expect(screen.queryByText(on ? STOPS : STARTS_AGAIN)).toBeNull();
  }

  /** Every write so far, as sent. */
  const written = () =>
    vi
      .mocked(fetch)
      .mock.calls.filter(([, init]) => (init?.method ?? 'GET') !== 'GET')
      .map(([input, init]) => ({
        method: init?.method,
        to: String(input),
        body: JSON.parse(String(init?.body)) as unknown,
      }));

  /** Opens _Mixed_, looping or not, whose next write waits for `answer`. */
  async function renderLooping(loop: boolean) {
    mixed = { ...MIXED, playlist: { ...MIXED.playlist, loop } };
    let answer: (response: Response) => void = () => undefined;
    const reads = vi.mocked(fetch).getMockImplementation()!;
    vi.mocked(fetch).mockImplementation((input, init) =>
      (init?.method ?? 'GET') === 'GET'
        ? reads(input, init)
        : new Promise<Response>((resolve) => {
            answer = resolve;
          })
    );
    renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1, name: 'Mixed' });
    return {
      answer: async (response: Response) => {
        await act(async () => {
          answer(response);
          await new Promise((resolve) => setTimeout(resolve, 0));
        });
      },
    };
  }

  it.each([
    ['off', false],
    ['on', true],
  ])('says it is %s, under the last row too', async (_, loop) => {
    await renderLooping(loop);

    expectLoop(loop);
    const rows = screen.getAllByRole('listitem');
    expect(
      comesBefore(
        rows[rows.length - 1],
        screen.getByText(loop ? STARTS_AGAIN : STOPS)
      )
    ).toBe(true);
  });

  it.each([
    ['on', false],
    ['off', true],
  ])('turns %s at once, and stays so when saved', async (_, loop) => {
    const { answer } = await renderLooping(loop);

    await userEvent.click(loopPill());

    expectLoop(!loop);
    expect(written()).toEqual([
      {
        method: 'POST',
        to: '/api/playlists/mix/loop',
        body: { value: !loop },
      },
    ]);
    await answer(okResponse({ value: !loop }));
    expectLoop(!loop);
  });

  it.each([
    ['on', false],
    ['off', true],
  ])('is put back when turning it %s is refused', async (_, loop) => {
    const { answer } = await renderLooping(loop);
    await userEvent.click(loopPill());
    expectLoop(!loop);

    await answer(serverErrorResponse());

    expectLoop(loop);
  });

  it.each(['{Enter}', ' '])(
    'turns on from the keyboard on "%s"',
    async (key) => {
      await renderLooping(false);

      act(() => loopPill().focus());
      await userEvent.keyboard(key);

      expectLoop(true);
    }
  );

  it('is drawn on an empty playlist, with no sentence', async () => {
    renderAt(['/playlist/fri']);
    await screen.findByRole('heading', { level: 1 });

    expect(loopPill().getAttribute('aria-pressed')).toBe('false');
    expect(screen.queryByText(STOPS)).toBeNull();
    expect(screen.queryByText(STARTS_AGAIN)).toBeNull();
  });
});

describe('PlaylistPage: the backdrop', () => {
  /** Every background painted outside the rows and the page's controls. */
  function behind(container: HTMLElement): string {
    return Array.from(container.querySelectorAll('[aria-hidden="true"]'))
      .filter((layer) => layer.closest('[role="button"], button, li') === null)
      .flatMap(paintedBackgrounds)
      .join('\n');
  }

  it('draws the first title’s backdrop behind the page, and no other’s', async () => {
    // `warmArt` keeps what it warmed, or is warming, for the life of the page,
    // so the test names a backdrop of its own.
    const [season, ...others] = MIXED.items;
    const art = { ...season.art, backdropPath: 'behind/backdrop.jpg' };
    mixed = { ...MIXED, items: [{ ...season, art }, ...others] };
    const { container } = renderAt(['/playlist/mix']);
    await screen.findByRole('heading', { level: 1 });
    await images.decode('/api/images/behind/backdrop.jpg');

    expect(behind(container)).toContain('/api/images/behind/backdrop.jpg');
    expect(behind(container)).not.toContain('/api/images/heat/backdrop.jpg');
  });

  it('draws the first title’s gradient when it has no backdrop', async () => {
    const { container } = renderAt(['/playlist/sun']);
    await screen.findByRole('heading', { level: 1 });

    expect(behind(container)).toContain(paintedColour(gradientFromId('m3').g1));
  });
});

describe('PlaylistPage: a playlist that isn’t there', () => {
  it('says so and leads back to the tab', async () => {
    renderAt(['/playlist/gone']);

    expect(await screen.findByText('That playlist isn’t here')).toBeDefined();
    expect(screen.queryByText('Nothing in this playlist yet')).toBeNull();

    await userEvent.click(
      screen.getByRole('link', { name: 'Back to playlists' })
    );

    await waitFor(() => expect(url()).toBe('/?tab=playlists'));
  });
});
