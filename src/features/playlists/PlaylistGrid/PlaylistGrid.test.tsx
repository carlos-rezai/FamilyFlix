import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { PlaylistGrid } from './PlaylistGrid';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import {
  conflictResponse,
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  LocationProbe,
  navigationType,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makePlaylist,
  playlistSummaryJson,
} from '@/test-support/makePlaylist/makePlaylist';
import {
  paintedBackgrounds,
  paintedColour,
} from '@/test-support/paintedBackgrounds/paintedBackgrounds';
import { gradientFromId } from '@/utils';

/**
 * 89, Playlists, Phase 2 (issue #837): the Playlists tab's body. The cards in
 * the order made, or the empty state; and _New playlist_, whose dialog says
 * what is wrong with a name and whose made playlist opens its page.
 *
 * Issue #838: the search on the URL narrows the cards by name, and one that
 * finds none says so.
 *
 * Issue #840: a card draws its titles' posters and says how long it is.
 *
 * Issue #846: only a playlist that loops carries the loop mark.
 *
 * Issue #849: the Edit pill stands before _New playlist_; what it does is
 * `PlaylistGrid.edit.test.tsx`'s.
 */

const BLANK = 'Give the playlist a name.';
const TAKEN = 'You already have a playlist called that.';

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;
/** What `GET /api/playlists` answers. */
let listed: unknown[];
/** What `POST /api/playlists` answers. */
let answerPost: () => Response;

beforeEach(() => {
  listed = [];
  answerPost = () =>
    createdResponse(makePlaylist({ id: 'made', name: 'Friday' }));
  fetchMock = vi.fn<FetchFn>((input, init) => {
    if (String(input) !== '/api/playlists') {
      return Promise.reject(new Error(`Unexpected request: ${String(input)}`));
    }
    return Promise.resolve(
      init?.method === 'POST' ? answerPost() : okResponse(listed)
    );
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderGrid(entry = '/?tab=playlists') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <PlaylistGrid />
        </SnackbarProvider>
      </ThemeProvider>
      <LocationProbe />
    </MemoryRouter>
  );
}

/** The bodies posted to make a playlist, their names trimmed. */
function posted(): unknown[] {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([, init]) => {
      const body = JSON.parse(String(init?.body)) as { name: string };
      return { ...body, name: body.name.trim() };
    });
}

const cards = () => screen.getAllByRole('button', { name: /^Playlist “/ });
const field = () => screen.getByRole('textbox', { name: 'Playlist name' });

/** Opens the name dialog by its first _New playlist_. */
async function openDialog() {
  const [button] = await screen.findAllByRole('button', {
    name: 'New playlist',
  });
  await userEvent.click(button);
}

describe('PlaylistGrid: the cards', () => {
  beforeEach(() => {
    listed = [
      playlistSummaryJson('sun', 'Sunday'),
      playlistSummaryJson('fri', 'Friday family night', 3),
      playlistSummaryJson('xmas', 'Christmas', 1),
    ];
  });

  it('draws one card per playlist in the order answered, with its name and count', async () => {
    renderGrid();

    expect(
      await screen.findByRole('heading', { name: 'Playlists' })
    ).toBeDefined();
    expect(cards().map((card) => card.getAttribute('aria-label'))).toEqual([
      'Playlist “Sunday”, Empty',
      'Playlist “Friday family night”, 3 titles',
      'Playlist “Christmas”, 1 title',
    ]);
    expect(screen.getByText('3 playlists')).toBeDefined();
    expect(screen.queryByText('No playlists yet')).toBeNull();
  });

  it('draws each card’s own collage, and its length when one is known', async () => {
    const art = (id: string, posterPath: string | null) => ({
      titleId: id,
      posterPath,
      backdropPath: `${id}/backdrop.jpg`,
    });
    listed = [
      {
        ...playlistSummaryJson('fri', 'Friday family night', 3),
        runtimeMinutes: 310,
        collage: [
          art('m1', 'heat 1995/poster.jpg'),
          art('m2', null),
          art('m3', 'ronin/poster.jpg'),
        ],
      },
      {
        ...playlistSummaryJson('xmas', 'Christmas', 1),
        collage: [art('m4', 'amelie/poster.jpg')],
      },
    ];
    renderGrid();

    const friday = await screen.findByRole('button', {
      name: 'Playlist “Friday family night”, 3 titles · 5h 10m',
    });
    const christmas = screen.getByRole('button', {
      name: 'Playlist “Christmas”, 1 title',
    });
    const posters = (card: HTMLElement) =>
      Array.from(card.querySelectorAll('img')).map((img) =>
        img.getAttribute('src')
      );
    expect(posters(friday)).toEqual([
      '/api/images/heat%201995/poster.jpg',
      '/api/images/ronin/poster.jpg',
    ]);
    expect(paintedBackgrounds(friday).join('\n')).toContain(
      paintedColour(gradientFromId('m2').g1)
    );
    expect(posters(christmas)).toEqual(['/api/images/amelie/poster.jpg']);
  });

  it('marks the one that loops, and no other', async () => {
    const friday = playlistSummaryJson('fri', 'Friday family night', 3);
    listed = [
      playlistSummaryJson('sun', 'Sunday'),
      { ...friday, playlist: { ...friday.playlist, loop: true } },
      playlistSummaryJson('xmas', 'Christmas', 1),
    ];
    renderGrid();
    await screen.findByText('3 playlists');

    const marks = cards().map(
      (card) =>
        within(card)
          .getByText(/^playlist$/i)
          .parentElement?.querySelectorAll('svg').length
    );
    expect(marks).toEqual([1, 2, 1]);
  });

  it('counts a single playlist as one', async () => {
    listed = listed.slice(0, 1);
    renderGrid();

    expect(await screen.findByText('1 playlist')).toBeDefined();
  });

  it('opens a playlist’s page from its card', async () => {
    renderGrid();

    await userEvent.click(
      await screen.findByRole('button', { name: /Friday family night/ })
    );

    expect(pathname()).toBe('/playlist/fri');
    expect(navigationType()).toBe('PUSH');
  });

  it('reaches Edit, New playlist, then each card, by Tab', async () => {
    renderGrid();
    await screen.findByText('3 playlists');
    const user = userEvent.setup();

    for (const name of ['Edit Playlists', 'New playlist']) {
      await user.tab();
      expect(document.activeElement).toBe(screen.getByRole('button', { name }));
    }
    for (const card of cards()) {
      await user.tab();
      expect(document.activeElement).toBe(card);
    }
  });
});

describe('PlaylistGrid: a search', () => {
  beforeEach(() => {
    listed = [
      playlistSummaryJson('sun', 'Sunday'),
      playlistSummaryJson('fri', 'Friday family night', 3),
      playlistSummaryJson('fam', 'Family Christmas', 1),
    ];
  });

  it('narrows the cards to the names holding the term, whatever the case, in their order', async () => {
    renderGrid('/?tab=playlists&q=fAMily');

    await screen.findByRole('button', { name: /Friday family night/ });
    expect(cards().map((card) => card.getAttribute('aria-label'))).toEqual([
      'Playlist “Friday family night”, 3 titles',
      'Playlist “Family Christmas”, 1 title',
    ]);
  });

  it('says none matches, not that none is made, and still offers New playlist', async () => {
    renderGrid('/?tab=playlists&q=zebra');

    expect(await screen.findByText('Nothing here')).toBeDefined();
    expect(screen.getByText('No playlist matches “zebra”.')).toBeDefined();
    expect(screen.queryByRole('button', { name: /^Playlist “/ })).toBeNull();
    expect(screen.queryByText('No playlists yet')).toBeNull();
    expect(screen.getByRole('button', { name: 'New playlist' })).toBeDefined();
  });

  it('with none made, says that none is made rather than that none matches', async () => {
    listed = [];
    renderGrid('/?tab=playlists&q=zebra');

    expect(await screen.findByText('No playlists yet')).toBeDefined();
    expect(screen.queryByText(/No playlist matches/)).toBeNull();
  });
});

describe('PlaylistGrid: none made', () => {
  it('says what a playlist is and offers New playlist', async () => {
    renderGrid();

    expect(await screen.findByText('No playlists yet')).toBeDefined();
    expect(
      screen.getByText(
        'A playlist plays movies, whole series and single seasons one after another, in the order you choose, and can loop.'
      )
    ).toBeDefined();
    expect(
      screen.getAllByRole('button', { name: 'New playlist' }).length
    ).toBeGreaterThan(0);
  });

  it('says nothing of the kind until the read lands', () => {
    fetchMock.mockImplementation(() => new Promise(() => undefined));
    renderGrid();

    expect(fetchMock).toHaveBeenCalled();
    expect(screen.queryByText('No playlists yet')).toBeNull();
  });

  it('opens the dialog from every New playlist drawn', async () => {
    renderGrid();
    const { length } = await screen.findAllByRole('button', {
      name: 'New playlist',
    });

    for (let i = 0; i < length; i += 1) {
      await userEvent.click(
        screen.getAllByRole('button', { name: 'New playlist' })[i]
      );
      expect(
        screen.getByRole('dialog', { name: 'New playlist' })
      ).toBeDefined();
      await userEvent.keyboard('{Escape}');
      expect(screen.queryByRole('dialog')).toBeNull();
    }
  });
});

describe('PlaylistGrid: New playlist', () => {
  it('makes an empty playlist by its name and opens its page', async () => {
    renderGrid();
    await openDialog();

    expect(document.activeElement).toBe(field());
    await userEvent.keyboard('  Friday {Enter}');

    await waitFor(() => expect(pathname()).toBe('/playlist/made'));
    expect(navigationType()).toBe('PUSH');
    expect(posted()).toEqual([{ name: 'Friday', items: [] }]);
  });

  it.each(['', '   '])(
    'says a name is missing for "%s", and asks for nothing',
    async (name) => {
      renderGrid();
      await openDialog();

      await userEvent.keyboard(`${name}{Enter}`);

      const sentence = await screen.findByText(BLANK);
      expect(sentence.closest('[aria-live]')).not.toBeNull();
      expect(posted()).toEqual([]);
      expect(screen.getByRole('dialog')).toBeDefined();
    }
  );

  it('says a name is taken when the server refuses it, and stays', async () => {
    answerPost = () => conflictResponse(TAKEN);
    renderGrid();
    await openDialog();

    await userEvent.keyboard('Friday{Enter}');

    const sentence = await screen.findByText(TAKEN);
    expect(sentence.closest('[aria-live]')).not.toBeNull();
    expect(screen.getByRole('dialog')).toBeDefined();
    expect(pathname()).toBe('/');
  });

  it('accepts another name after a refusal', async () => {
    renderGrid();
    await openDialog();
    await userEvent.keyboard('{Enter}');
    await screen.findByText(BLANK);

    await userEvent.type(field(), 'Friday{Enter}');

    await waitFor(() => expect(pathname()).toBe('/playlist/made'));
  });

  it('makes nothing on Escape', async () => {
    renderGrid();
    await openDialog();

    await userEvent.keyboard('Friday{Escape}');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(posted()).toEqual([]);
    expect(pathname()).toBe('/');
  });
});
