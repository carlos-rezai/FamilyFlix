import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import PlaylistPage from './PlaylistPage';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { fakePlaylistsApi } from '@/test-support/fakePlaylistsApi/fakePlaylistsApi';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makePlaylist } from '@/test-support/makePlaylist/makePlaylist';
import { makeSeries } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { stubImage } from '@/test-support/stubImage/stubImage';
import type { Movie, PlaylistItemRef, Series } from '@/types';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';

/**
 * 89, Playlists, Phase 10 (issue #850): the **Add titles dialog** over the
 * **Playlist page**, its _Movies_ and _Series_. Its toggles act at once, one
 * save at a time, and raise no **Undo notice**. The two lists are answered as
 * their routes answer them, in the order asked for, so which side sorts is
 * free; the search is the browser's.
 */

const HEAT: PlaylistItemRef = { kind: 'movie', movieId: 'heat' };
const RONIN: PlaylistItemRef = { kind: 'movie', movieId: 'ronin' };
const AMELIE: PlaylistItemRef = { kind: 'movie', movieId: 'amelie' };
const HARBOR: PlaylistItemRef = { kind: 'series', seriesId: 'harbor' };
const SEASON_2: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 2,
};
/** A season with no episodes left: stored, and never drawn. */
const HIDDEN: PlaylistItemRef = {
  kind: 'season',
  seriesId: 'harbor',
  season: 9,
};

/** As added, newest first: not A to Z. */
const FILMS: Movie[] = [
  makeMovie({ id: 'ronin', title: 'Ronin', year: 1998, runtimeMinutes: 122 }),
  makeMovie({
    id: 'heat',
    title: 'Heat',
    year: 1995,
    runtimeMinutes: 170,
    backdropPath: 'heat/backdrop.jpg',
  }),
  makeMovie({ id: 'amelie', title: 'amelie', year: 2001, runtimeMinutes: 122 }),
];

const SHOWS: Series[] = [
  makeSeries({ id: 'tidewater', title: 'Tidewater' }),
  makeSeries({ id: 'harbor', title: 'Harbor & Vine' }),
];

const LIBRARY = {
  'movie:heat': { title: 'Heat', year: 1995, runtimeMinutes: 170 },
  'movie:ronin': { title: 'Ronin', year: 1998, runtimeMinutes: 122 },
  'movie:amelie': { title: 'amelie', year: 2001, runtimeMinutes: 122 },
  'series:harbor': { title: 'Harbor & Vine', episodeCount: 9 },
  'season:harbor:2': { title: 'Harbor & Vine', episodeCount: 8 },
  'season:harbor:9': { title: 'Harbor & Vine', episodeCount: 0 },
};

let api: ReturnType<typeof fakePlaylistsApi>;
let films: Movie[];
let shows: Series[];
/** Every read of the two lists, by url. */
let listReads: string[];

/** Stands in for the two routes' next answers, when set. */
let listAnswer: (() => Promise<Response>) | null;

/** `titles` in the order the route's `sort` puts them. */
function sorted<T extends { title: string }>(titles: T[], sort: string | null) {
  return sort === 'a-z'
    ? [...titles].sort((a, b) =>
        a.title.toLowerCase() < b.title.toLowerCase() ? -1 : 1
      )
    : titles;
}

// The page decodes its backdrop before drawing it, which jsdom can't.
stubImage();

beforeEach(() => {
  films = FILMS;
  shows = SHOWS;
  listReads = [];
  listAnswer = null;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const { pathname, searchParams } = new URL(
        String(input),
        'http://localhost'
      );
      const sort = searchParams.get('sort');
      if (listAnswer !== null && /^\/api\/(movies|series)$/.test(pathname)) {
        return listAnswer();
      }
      if (pathname === '/api/movies') {
        listReads.push(String(input));
        return Promise.resolve(
          okResponse({ movies: sorted(films, sort), continueWatching: [] })
        );
      }
      if (pathname === '/api/series') {
        listReads.push(String(input));
        return Promise.resolve(
          okResponse({
            series: sorted(shows, sort),
            episodeCount: 0,
            continueWatching: [],
          })
        );
      }
      return api.fetch(input, init);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Opens _Friday_ holding `items`. */
async function openFriday(items: PlaylistItemRef[]) {
  api = fakePlaylistsApi(
    [makePlaylist({ id: 'fri', name: 'Friday', items })],
    {},
    LIBRARY
  );
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={['/playlist/fri']}>
        <SnackbarProvider>
          <Routes>
            <Route path="/playlist/:id" element={<PlaylistPage />} />
          </Routes>
        </SnackbarProvider>
      </MemoryRouter>
    </ThemeProvider>
  );
  await screen.findByRole('heading', { level: 1, name: 'Friday' });
}

const addTitles = () => screen.getAllByRole('button', { name: 'Add titles' });
const dialog = () =>
  screen.getByRole('dialog', { name: 'Add titles to “Friday”' });
const inDialog = () => within(dialog());

const TOGGLE = /^(?:Add|Remove) (.+) (?:to|from) Friday$/;

/** The titles listed, top to bottom, read off their toggles. */
const listed = () =>
  inDialog()
    .queryAllByRole('button', { name: TOGGLE })
    .map((button) => TOGGLE.exec(button.getAttribute('aria-label') ?? '')?.[1]);

const toggle = (title: string) =>
  inDialog().getByRole('button', {
    name: (name) => TOGGLE.exec(name)?.[1] === title,
  });

/** What a title's toggle says, to the eye and to a screen reader. */
const said = (title: string) => [
  toggle(title).textContent,
  toggle(title).getAttribute('aria-pressed'),
];
const ADDED = ['✓ Added', 'true'];
const NOT_ADDED = ['Add', 'false'];

const searchField = () => inDialog().getByRole('textbox');
const tab = (label: string) => inDialog().getByRole('button', { name: label });
const showMore = () => inDialog().queryByRole('button', { name: /^Show / });
const done = () => inDialog().getByText('Done', { selector: 'button, span' });

/** Opens the dialog, and waits for its movies. */
async function openDialog() {
  await userEvent.click(addTitles()[0]);
  await waitFor(() => expect(listed().length).toBeGreaterThan(0));
}

async function openSeries() {
  await openDialog();
  await userEvent.click(tab('Series'));
  await waitFor(() => expect(listed()).toContain('Tidewater'));
}

async function closeDialog() {
  await userEvent.click(done());
  expect(screen.queryByRole('dialog')).toBeNull();
}

/** The page's rows, top to bottom, with the dialog closed. */
const rows = () =>
  screen.queryAllByRole('listitem').map((row) => row.textContent ?? '');

const undos = () => screen.queryAllByRole('button', { name: 'Undo' });
const stored = () => api.stored('fri')?.items;

/** Nothing was said of an edit, by a notice or an alert. */
function expectSilence() {
  expect(screen.queryAllByRole('status')).toEqual([]);
  expect(screen.queryAllByRole('alert')).toEqual([]);
}

describe('PlaylistPage: Add titles', () => {
  it('is offered by an empty playlist, which has no Play', async () => {
    await openFriday([]);

    const empty = screen.getByText('Nothing in this playlist yet');
    const under = addTitles().filter(
      (button) =>
        empty.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    expect(under).toHaveLength(1);
    expect(screen.queryByRole('button', { name: /^(Play|Resume)/ })).toBeNull();

    await userEvent.click(under[0]);
    expect(dialog()).toBeDefined();
  });

  it('is offered once by a playlist that holds titles, and opens the dialog', async () => {
    await openFriday([HEAT]);

    expect(addTitles()).toHaveLength(1);
    await userEvent.click(addTitles()[0]);

    expect(dialog().getAttribute('aria-modal')).toBe('true');
  });

  it('offers Movies, Series and Folders, opening on Movies', async () => {
    await openFriday([]);
    await openDialog();

    const tabs = within(
      inDialog().getByRole('group', { name: 'Add from' })
    ).getAllByRole('button');
    expect(
      tabs.map((each) => [each.textContent, each.getAttribute('aria-pressed')])
    ).toEqual([
      ['Movies', 'true'],
      ['Series', 'false'],
      ['Folders', 'false'],
    ]);
  });

  it('says on Movies and on Series that a season is added from its own page', async () => {
    await openFriday([]);
    await openDialog();
    const sentence = 'A season is added from its own page.';

    expect(inDialog().getByText(sentence)).toBeDefined();
    await userEvent.click(tab('Series'));
    expect(inDialog().getByText(sentence)).toBeDefined();
  });
});

describe('PlaylistPage: the Add titles lists', () => {
  /** `count` titles, _Film 01_ on, the last first. */
  const numbered = (count: number, word: string) =>
    Array.from({ length: count }, (_, i) => {
      const n = String(count - i).padStart(2, '0');
      return { id: `${word}${n}`, title: `${word} ${n}` };
    });

  it('list every movie and every series, A to Z whatever the case', async () => {
    await openFriday([]);
    await openDialog();
    expect(listed()).toEqual(['amelie', 'Heat', 'Ronin']);

    await userEvent.click(tab('Series'));

    await waitFor(() =>
      expect(listed()).toEqual(['Harbor & Vine', 'Tidewater'])
    );
  });

  it('draw a movie’s year, length and backdrop', async () => {
    await openFriday([]);
    await openDialog();

    expect(inDialog().getByText('1995 · 2h 50m')).toBeDefined();
    expect(
      Array.from(dialog().querySelectorAll('img')).map((img) =>
        img.getAttribute('src')
      )
    ).toEqual(['/api/images/heat/backdrop.jpg']);
  });

  it.each([
    ['Movies', 'Search your movies', ' HEA ', ['Heat']],
    ['Series', 'Search your series', 'vine', ['Harbor & Vine']],
  ])(
    'narrow %s by title in the browser',
    async (label, placeholder, typed, left) => {
      await openFriday([]);
      await openSeries();
      await userEvent.click(tab(label));
      await waitFor(() => expect(listed().length).toBeGreaterThan(1));
      const reads = [...listReads];

      const field = inDialog().getByRole('textbox', { name: placeholder });
      await userEvent.type(field, typed);

      expect(listed()).toEqual(left);
      expect(listReads).toEqual(reads);
    }
  );

  it('say so when nothing matches, and come back when the search is cleared', async () => {
    await openFriday([]);
    await openDialog();

    await userEvent.type(searchField(), 'zz');
    expect(inDialog().getByText('Nothing matches “zz”.')).toBeDefined();
    expect(listed()).toEqual([]);

    await userEvent.clear(searchField());
    expect(listed()).toEqual(['amelie', 'Heat', 'Ronin']);
    expect(inDialog().queryByText(/^Nothing matches/)).toBeNull();
  });

  it('start over on the other tab, and when the dialog is opened again', async () => {
    await openFriday([]);
    await openDialog();
    await userEvent.type(searchField(), 'heat');

    await userEvent.click(tab('Series'));
    await waitFor(() =>
      expect(listed()).toEqual(['Harbor & Vine', 'Tidewater'])
    );
    expect((searchField() as HTMLInputElement).value).toBe('');

    await userEvent.type(searchField(), 'tide');
    await closeDialog();
    await openDialog();
    expect(tab('Movies').getAttribute('aria-pressed')).toBe('true');
    expect((searchField() as HTMLInputElement).value).toBe('');
    expect(listed()).toEqual(['amelie', 'Heat', 'Ronin']);
  });

  it.each(['Movies', 'Series'])(
    'open %s at 25 rows, then show 50 more a press',
    async (label) => {
      films = numbered(80, 'Title').map((each) => makeMovie(each));
      shows = numbered(80, 'Title').map((each) => makeSeries(each));
      await openFriday([]);
      await openDialog();
      await userEvent.click(tab(label));
      await waitFor(() => expect(listed()).toHaveLength(25));

      expect(listed()[0]).toBe('Title 01');
      expect(listed()[24]).toBe('Title 25');
      expect(showMore()?.textContent).toContain('Show 50 more');
      expect(inDialog().getByText('55 left')).toBeDefined();

      await userEvent.click(showMore()!);
      expect(listed()).toHaveLength(75);
      expect(showMore()?.textContent).toContain('Show 5 more');
      expect(inDialog().getByText('5 left')).toBeDefined();

      await userEvent.click(showMore()!);
      expect(listed()).toHaveLength(80);
      expect(showMore()).toBeNull();
    }
  );

  it('offer no more at 25 titles', async () => {
    films = numbered(25, 'Title').map((each) => makeMovie(each));
    await openFriday([]);
    await openDialog();

    expect(listed()).toHaveLength(25);
    expect(showMore()).toBeNull();
  });

  it('search every title, not the 25 drawn, and open a search at 25 again', async () => {
    films = [
      ...numbered(80, 'Title').map((each) => makeMovie(each)),
      makeMovie({ id: 'zulu', title: 'Zulu' }),
    ];
    await openFriday([]);
    await openDialog();
    await userEvent.click(showMore()!);
    expect(listed()).toHaveLength(75);

    await userEvent.type(searchField(), 'title');
    expect(listed()).toHaveLength(25);

    await userEvent.clear(searchField());
    await userEvent.type(searchField(), 'zulu');
    expect(listed()).toEqual(['Zulu']);
  });
});

describe('PlaylistPage: an Add titles list with nothing to draw', () => {
  it('draws nothing while its read is out', async () => {
    let land: () => void = () => undefined;
    listAnswer = () =>
      new Promise((resolve) => {
        land = () =>
          resolve(okResponse({ movies: FILMS, continueWatching: [] }));
      });
    await openFriday([]);
    await userEvent.click(addTitles()[0]);
    await userEvent.type(searchField(), 'heat');

    expect(listed()).toEqual([]);
    expect(inDialog().queryByText(/^Nothing matches/)).toBeNull();
    expect(inDialog().queryByRole('status')).toBeNull();
    expect(inDialog().queryByRole('progressbar')).toBeNull();

    land();
    await waitFor(() => expect(listed()).toEqual(['Heat']));
  });

  it.each([
    [
      'Movies',
      'Couldn’t load your library',
      'Something went wrong reading your movies.',
    ],
    [
      'Series',
      'Couldn’t load your series',
      'Something went wrong reading your series.',
    ],
  ])(
    'says %s could not be read, and Retry reads again',
    async (label, title, body) => {
      listAnswer = () => Promise.resolve(serverErrorResponse());
      await openFriday([]);
      await userEvent.click(addTitles()[0]);
      await userEvent.click(tab(label));

      expect(await inDialog().findByText(title)).toBeDefined();
      expect(inDialog().getByText(body)).toBeDefined();

      listAnswer = null;
      await userEvent.click(inDialog().getByRole('button', { name: 'Retry' }));
      await waitFor(() => expect(listed().length).toBeGreaterThan(0));
      expect(inDialog().queryByText(title)).toBeNull();
    }
  );

  it.each([
    [
      'Movies',
      'Your library is empty',
      'Add a movie to start filling your shelves.',
    ],
    ['Series', 'All series', '0 series · 0 episodes'],
  ])('words an empty library as %s does', async (label, title, body) => {
    films = [];
    shows = [];
    await openFriday([]);
    await userEvent.click(addTitles()[0]);
    await userEvent.click(tab(label));

    expect(await inDialog().findByText(title)).toBeDefined();
    expect(inDialog().getByText(body)).toBeDefined();
    await userEvent.type(searchField(), 'zz');
    expect(inDialog().getByText(title)).toBeDefined();
    expect(inDialog().queryByText(/^Nothing matches/)).toBeNull();
  });
});

describe('PlaylistPage: an Add toggle', () => {
  it('names its title and the playlist, and says whether it is in', async () => {
    await openFriday([HEAT]);
    await openDialog();

    expect(said('Heat')).toEqual(ADDED);
    expect(toggle('Heat').getAttribute('aria-label')).toBe(
      'Remove Heat from Friday'
    );
    expect(said('Ronin')).toEqual(NOT_ADDED);
    expect(toggle('Ronin').getAttribute('aria-label')).toBe(
      'Add Ronin to Friday'
    );
  });

  it('adds at once, at the end, and takes out on a second press', async () => {
    await openFriday([RONIN, HIDDEN]);
    await openDialog();
    api.hold();

    await userEvent.click(toggle('Heat'));
    expect(said('Heat')).toEqual(ADDED);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(said('Heat')).toEqual(ADDED);
    expect(stored()).toEqual([RONIN, HIDDEN, HEAT]);

    await userEvent.click(toggle('Heat'));
    expect(said('Heat')).toEqual(NOT_ADDED);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(said('Heat')).toEqual(NOT_ADDED);
    expect(stored()).toEqual([RONIN, HIDDEN]);
  });

  it('takes its title out when pressed again before the add is saved', async () => {
    await openFriday([RONIN]);
    await openDialog();
    api.hold();

    await userEvent.click(toggle('Heat'));
    await userEvent.click(toggle('Heat'));

    expect(said('Heat')).toEqual(NOT_ADDED);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(said('Heat')).toEqual(NOT_ADDED);
    expect(stored()).toEqual([RONIN]);
  });

  it('adds a whole series beside one of its seasons', async () => {
    await openFriday([SEASON_2]);
    await openSeries();
    expect(said('Harbor & Vine')).toEqual(NOT_ADDED);

    await userEvent.click(toggle('Harbor & Vine'));

    expect(said('Harbor & Vine')).toEqual(ADDED);
    await waitFor(() => expect(stored()).toEqual([SEASON_2, HARBOR]));
  });

  it('counts its title in the dialog’s heading at once', async () => {
    await openFriday([]);
    await openDialog();
    expect(inDialog().getByText('Empty')).toBeDefined();
    api.hold();

    await userEvent.click(toggle('Heat'));

    expect(inDialog().getByText('1 title · 2h 50m')).toBeDefined();
  });

  it('keeps three titles pressed quickly, in the order pressed', async () => {
    await openFriday([]);
    await openDialog();
    api.hold();

    await userEvent.click(toggle('Ronin'));
    await userEvent.click(toggle('Heat'));
    await userEvent.click(toggle('amelie'));

    expect([said('Ronin'), said('Heat'), said('amelie')]).toEqual([
      ADDED,
      ADDED,
      ADDED,
    ]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(api.saves.map(({ items }) => items)).toEqual([
      [RONIN],
      [RONIN, HEAT],
      [RONIN, HEAT, AMELIE],
    ]);
    expect([said('Ronin'), said('Heat'), said('amelie')]).toEqual([
      ADDED,
      ADDED,
      ADDED,
    ]);
  });

  it('is put back in silence when refused, and costs the others nothing', async () => {
    await openFriday([]);
    await openDialog();
    api.hold();
    await userEvent.click(toggle('Ronin'));
    await userEvent.click(toggle('Heat'));
    await userEvent.click(toggle('amelie'));

    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.held[0].accept();
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.held[0].refuse();

    expect([said('Ronin'), said('Heat'), said('amelie')]).toEqual([
      ADDED,
      NOT_ADDED,
      ADDED,
    ]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(stored()).toEqual([RONIN, AMELIE]);
    expect([said('Ronin'), said('Heat'), said('amelie')]).toEqual([
      ADDED,
      NOT_ADDED,
      ADDED,
    ]);
    expectSilence();
  });

  it('raises no Undo, adding or taking out', async () => {
    await openFriday([RONIN]);
    await openDialog();

    await userEvent.click(toggle('Heat'));
    await waitFor(() => expect(stored()).toEqual([RONIN, HEAT]));
    await userEvent.click(toggle('Ronin'));
    await waitFor(() => expect(stored()).toEqual([HEAT]));
    await closeDialog();

    expect(undos()).toEqual([]);
    expectSilence();
  });

  it('takes a standing Undo off at once', async () => {
    await openFriday([HEAT, RONIN]);
    await userEvent.click(
      screen.getByRole('button', { name: 'More for Heat' })
    );
    await userEvent.click(
      screen.getByRole('menuitem', { name: 'Remove from playlist' })
    );
    await screen.findByRole('button', { name: 'Undo' });
    await openDialog();
    expect(undos()).toHaveLength(1);
    api.hold();

    await userEvent.click(toggle('amelie'));

    expect(undos()).toEqual([]);
    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(undos()).toEqual([]);
  });
});

describe('PlaylistPage: the page behind the Add titles dialog', () => {
  it('shows the titles when it closes, before they are saved and after', async () => {
    await openFriday([]);
    await openDialog();
    api.hold();
    await userEvent.click(toggle('Ronin'));
    await userEvent.click(toggle('Heat'));
    await userEvent.click(tab('Series'));
    await waitFor(() => expect(listed()).toContain('Harbor & Vine'));
    await userEvent.click(toggle('Harbor & Vine'));

    await closeDialog();

    const expected = [
      /Ronin.*1998 · 2h 2m.*Movie/,
      /Heat.*1995 · 2h 50m.*Movie/,
      /Harbor & Vine.*Series/,
    ].map((row) => expect.stringMatching(row) as string);
    expect(rows()).toEqual(expected);
    expect(screen.queryByText('Nothing in this playlist yet')).toBeNull();

    await waitFor(() => expect(api.held).toHaveLength(1));
    await api.acceptAll();
    expect(rows()).toEqual(expected);
    expect(stored()).toEqual([RONIN, HEAT, HARBOR]);
    expect(screen.getByRole('button', { name: 'Play' })).toBeDefined();
  });
});

describe('PlaylistPage: the Add titles dialog’s size', () => {
  const size = () => {
    const { width, height } = resolvedStyle(dialog());
    return { width, height, maxHeight: resolvedStyle(dialog())['max-height'] };
  };
  const PICKER = { width: '640px', height: '620px', maxHeight: '100%' };

  it('is the picker’s between tabs and searches', async () => {
    await openFriday([]);
    await openDialog();
    expect(size()).toEqual(PICKER);

    await userEvent.type(searchField(), 'zz');
    expect(size()).toEqual(PICKER);
    await userEvent.click(tab('Series'));
    await waitFor(() => expect(listed()).toHaveLength(2));
    expect(size()).toEqual(PICKER);
  });

  it('scrolls the list inside it, the search and Done staying put', async () => {
    await openFriday([]);
    await openDialog();

    /** The scrolling boxes around `element`, inside the dialog. */
    const scrollers = (element: HTMLElement) => {
      const found: Element[] = [];
      for (
        let box = element.parentElement;
        box !== null && dialog().contains(box);
        box = box.parentElement
      ) {
        const style = resolvedStyle(box);
        if ((style['overflow-y'] ?? style.overflow) === 'auto') found.push(box);
      }
      return found;
    };
    expect(scrollers(toggle('Heat'))).toHaveLength(1);
    expect(scrollers(searchField())).toEqual([]);
    expect(scrollers(done())).toEqual([]);
  });

  it('keeps the list’s gutter, so a search moves no row sideways', async () => {
    await openFriday([]);
    await openDialog();

    expect(gutterAround(toggle('Heat'))).toBe('stable');
  });
});

describe('PlaylistPage: the Add titles dialog by keyboard', () => {
  it('is opened, used and closed, focus going back to Add titles', async () => {
    await openFriday([RONIN]);
    const user = userEvent.setup();
    screen.getByRole('button', { name: 'Loop' }).focus();
    await user.tab();
    expect(document.activeElement).toBe(addTitles()[0]);
    await user.keyboard('{Enter}');
    await waitFor(() => expect(listed()).toHaveLength(3));
    expect(dialog().contains(document.activeElement)).toBe(true);

    const reached: Array<Element | null> = [document.activeElement];
    for (let i = 0; i < 9 && document.activeElement !== toggle('Heat'); i++) {
      await user.tab();
      reached.push(document.activeElement);
    }
    expect(reached).toEqual(
      expect.arrayContaining([
        searchField(),
        tab('Movies'),
        tab('Series'),
        toggle('amelie'),
        toggle('Heat'),
      ])
    );
    await user.keyboard(' ');
    expect(said('Heat')).toEqual(ADDED);
    expect(document.activeElement).toBe(toggle('Heat'));
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(addTitles()[0]);
    await waitFor(() => expect(stored()).toEqual([RONIN, HEAT]));
  });

  it('gives focus back to Add titles though the one pressed is gone', async () => {
    await openFriday([]);
    const [, under] = addTitles();
    under.focus();
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(listed()).toHaveLength(3));
    await userEvent.click(toggle('Heat'));

    await userEvent.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(addTitles()).toHaveLength(1);
    expect(document.activeElement).toBe(addTitles()[0]);
  });

  it('is closed by its ✕ as by Done', async () => {
    await openFriday([]);
    await openDialog();

    const ways = inDialog().getAllByRole('button', { name: /^(Close|Done)$/ });
    expect(ways).toHaveLength(2);
    await userEvent.click(ways[0]);

    expect(screen.queryByRole('dialog')).toBeNull();
    await openDialog();
    await closeDialog();
  });
});
