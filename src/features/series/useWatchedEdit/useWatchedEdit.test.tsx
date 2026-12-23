import { useEffect } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { theme } from '@/styles/theme';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { Episode, EpisodeWatchState, SeriesDetail } from '@/types';
import { useSeriesRead } from '../useSeriesRead/useSeriesRead';
import { useWatchedEdit } from './useWatchedEdit';

/**
 * 88, Watched edit, Phase 3 (issues #825 and #826): the marks one episode's
 * button and **Episode menu** make, over the held series read. The menu's go
 * through `POST /api/series/:id/watch-marks`, and so does the button's over an
 * episode in progress; otherwise it keeps the episode's own route. Each shows
 * at once and is put back when refused. A mark through the series' route
 * raises an **Undo notice** once stored, on the real **Snackbar stack**.
 */

const START_OVER = 'Start over (clear progress)';

/** When E02 was last watched: a stamp only its old state carries. */
const JUNE_1 = '2026-06-01T00:00:00.000Z';

/**
 * Season 1: E01 watched, E02 in progress, E03 not started, and E04 watched
 * with a **Resume position** kept. Season 2: one not started.
 */
function harbor(): SeriesDetail {
  const detail = makeSeriesDetail([
    ['watched', 'in-progress', 'unwatched', 'watched'],
    ['unwatched'],
  ]);
  detail.seasons[0].episodes[1].lastWatchedAt = JUNE_1;
  detail.seasons[0].episodes[3].resumePositionSeconds = 300;
  return detail;
}

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Each write's answer, in the order sent, held open until the test gives it. */
let answers: ((response: Response) => void)[];

beforeEach(() => {
  answers = [];
  fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Promise<Response>((resolve) => answers.push(resolve))
      : Promise.resolve(okResponse(harbor()))
  );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/** The hook over the page's own read, as both pages hold it. */
function usePage() {
  const read = useSeriesRead('harbor');
  return { read, edit: useWatchedEdit(read.detail, read.editSeries) };
}

type PageState = ReturnType<typeof usePage>;

/** A page that hands its hook out, so a test can press what it offers. */
function Page({ onRender }: { onRender: (state: PageState) => void }) {
  const state = usePage();
  useEffect(() => onRender(state));
  return null;
}

async function loadEdit() {
  let held: PageState | undefined;
  const hold = (state: PageState) => {
    held = state;
  };
  const result = {
    get current(): PageState {
      if (held === undefined) throw new Error('the page never rendered');
      return held;
    },
  };
  // The stack is the app's, so it outlives the page.
  const tree = (present: boolean) => (
    <ThemeProvider theme={theme}>
      <SnackbarProvider>{present && <Page onRender={hold} />}</SnackbarProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree(true));
  await waitFor(() => expect(result.current.read.status).toBe('ready'));

  const episode = (id: string): Episode => {
    const found = result.current.read.detail?.seasons
      .flatMap((season) => season.episodes)
      .find((candidate) => candidate.id === id);
    if (found === undefined) throw new Error(`no episode ${id}`);
    return found;
  };
  const labels = (id: string) =>
    result.current.edit.menuItemsFor(id).map((item) => item.label);
  return {
    episode,
    labels,
    detail: () => result.current.read.detail,
    toggle: (id: string) => act(() => result.current.edit.toggleEpisode(id)),
    choose: (id: string, label: string) => {
      const item = result.current.edit
        .menuItemsFor(id)
        .find((candidate) => candidate.label === label);
      if (item === undefined) throw new Error(`${id} offers no "${label}"`);
      act(() => item.onSelect());
    },
    /** The page unmounting: Back, or the player. */
    leave: () => rerender(tree(false)),
  };
}

/** Every write sent, as url and parsed body. */
const writes = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(([input, init]) => ({
      url: String(input),
      body: JSON.parse(String(init?.body)) as unknown,
    }));

const answer = (index: number, response: Response) =>
  act(async () => answers[index](response));

/** The route's answer to a mark on E02: what it was. */
const E02_BEFORE: EpisodeWatchState[] = [
  {
    id: 's1e2',
    watched: false,
    resumePositionSeconds: 600,
    lastWatchedAt: JUNE_1,
  },
];

describe('useWatchedEdit: what the Episode menu offers', () => {
  it.each([
    ['not started', 's1e3', 'Mark as watched', 'Mark as unwatched'],
    ['in progress', 's1e2', 'Mark as watched', 'Mark as unwatched'],
    ['watched', 's1e1', 'Mark as unwatched', 'Mark as watched'],
  ])('offers an episode %s the one mark', async (_label, id, offered, not) => {
    const { labels } = await loadEdit();

    expect(labels(id)).toContain(offered);
    expect(labels(id)).not.toContain(not);
  });

  it('offers Start over only on an episode in progress', async () => {
    const { labels } = await loadEdit();

    expect(labels('s1e2')).toContain(START_OVER);
    // E04 is watched with a position kept: Watched, not In-progress.
    for (const id of ['s1e1', 's1e3', 's1e4', 's2e1']) {
      expect(labels(id)).not.toContain(START_OVER);
    }
  });
});

describe('useWatchedEdit: a mark from the menu', () => {
  it('marks an episode watched at once, forgetting its Resume position', async () => {
    const { choose, episode, detail } = await loadEdit();
    expect(detail()?.next?.id).toBe('s1e2');

    choose('s1e2', 'Mark as watched');

    expect(episode('s1e2')).toMatchObject({
      watched: true,
      resumePositionSeconds: 0,
      status: 'watched',
    });
    // Resume and Play follow the mark without a new read.
    expect(detail()?.next?.id).toBe('s1e3');
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e2'], as: 'watched' },
      },
    ]);
  });

  it('marks an episode unwatched at once, keeping its Resume position', async () => {
    const { choose, episode } = await loadEdit();

    choose('s1e4', 'Mark as unwatched');

    expect(episode('s1e4')).toMatchObject({
      watched: false,
      resumePositionSeconds: 300,
      status: 'in-progress',
    });
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e4'], as: 'unwatched' },
      },
    ]);
  });

  it('starts an episode over at once: unwatched, with no Resume position', async () => {
    const { choose, episode } = await loadEdit();

    choose('s1e2', START_OVER);

    expect(episode('s1e2')).toMatchObject({
      watched: false,
      resumePositionSeconds: 0,
      status: 'unwatched',
    });
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e2'], as: 'reset' },
      },
    ]);
  });

  it('keeps the mark once it is stored', async () => {
    const { choose, episode } = await loadEdit();

    choose('s1e2', 'Mark as watched');
    await answer(0, okResponse({ before: E02_BEFORE }));

    expect(episode('s1e2').status).toBe('watched');
  });

  it.each([
    ['s1e2', 'Mark as watched'],
    ['s1e4', 'Mark as unwatched'],
    ['s1e2', START_OVER],
  ])('puts %s back as it was when %s is refused', async (id, label) => {
    const { choose, detail } = await loadEdit();
    const before = detail();

    choose(id, label);
    expect(detail()).not.toEqual(before);
    await answer(0, serverErrorResponse());

    expect(detail()).toEqual(before);
  });

  it('puts back only the refused episode, not one marked since', async () => {
    const { choose, episode } = await loadEdit();
    const before = episode('s1e2');

    choose('s1e2', 'Mark as watched');
    choose('s1e3', 'Mark as watched');
    await answer(0, serverErrorResponse());

    expect(episode('s1e2')).toEqual(before);
    expect(episode('s1e3').status).toBe('watched');
  });
});

describe('useWatchedEdit: the Watched button', () => {
  it.each([
    ['s1e3', true, 'watched'],
    ['s1e4', false, 'in-progress'],
  ])(
    'flips %s at once, through the episode’s own route',
    async (id, value, status) => {
      const { toggle, episode } = await loadEdit();

      toggle(id);

      expect(episode(id).status).toBe(status);
      expect(writes()).toEqual([
        { url: `/api/episodes/${id}/watched`, body: { value } },
      ]);
    }
  );

  it('marks an episode in progress the menu’s way, through the marks route', async () => {
    const { toggle, episode } = await loadEdit();

    toggle('s1e2');

    expect(episode('s1e2')).toMatchObject({
      status: 'watched',
      resumePositionSeconds: 0,
    });
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e2'], as: 'watched' },
      },
    ]);
  });

  it('puts the episode back when the save is refused', async () => {
    const { toggle, detail } = await loadEdit();
    const before = detail();

    toggle('s1e2');
    expect(detail()).not.toEqual(before);
    await answer(0, serverErrorResponse());

    expect(detail()).toEqual(before);
  });
});

/** What every notice on the stack says, each heard as a `status`. */
const notices = () =>
  screen
    .queryAllByRole('status')
    .map((card) => within(card).getByText(/\.$/).textContent);

/** One earlier **Watch state**, for a mark's answer. */
const stateOf = (id: string): EpisodeWatchState => ({
  id,
  watched: false,
  resumePositionSeconds: 0,
  lastWatchedAt: null,
});

const MARKED = 'Marked 1 episode watched.';

/** The page with E02 marked watched, stored, and its notice up. */
async function markedE02() {
  const page = await loadEdit();
  page.choose('s1e2', 'Mark as watched');
  await answer(0, okResponse({ before: E02_BEFORE }));
  expect(notices()).toEqual([MARKED]);
  return page;
}

const pressUndo = () =>
  fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

describe('useWatchedEdit: the Undo notice', () => {
  it.each([
    ['s1e2', 'Mark as watched', MARKED],
    ['s1e4', 'Mark as unwatched', 'Marked 1 episode unwatched.'],
    ['s1e2', START_OVER, 'Cleared the progress of 1 episode.'],
  ])('on %s, %s says so only once stored', async (id, label, message) => {
    const { choose } = await loadEdit();

    choose(id, label);
    expect(notices()).toEqual([]);
    await answer(0, okResponse({ before: [stateOf(id)] }));

    expect(notices()).toEqual([message]);
    expect(screen.getByRole('button', { name: 'Undo' })).toBeDefined();
  });

  it.each([
    ['s1e2', 'Mark as watched', 'Marked 2 episodes watched.'],
    ['s1e4', 'Mark as unwatched', 'Marked 2 episodes unwatched.'],
    ['s1e2', START_OVER, 'Cleared the progress of 2 episodes.'],
  ])('on %s, %s counts what the server changed', async (id, label, message) => {
    const { choose } = await loadEdit();

    choose(id, label);
    await answer(0, okResponse({ before: [stateOf(id), stateOf('s2e1')] }));

    expect(notices()).toEqual([message]);
  });

  it('rises for a press on a ring in progress', async () => {
    const { toggle } = await loadEdit();

    toggle('s1e2');
    await answer(0, okResponse({ before: E02_BEFORE }));

    expect(notices()).toEqual([MARKED]);
  });

  it('goes after 7 seconds, the mark left', async () => {
    const { choose, episode } = await loadEdit();
    vi.useFakeTimers();
    choose('s1e2', 'Mark as watched');
    await answer(0, okResponse({ before: E02_BEFORE }));

    await advanceClock(6_999);
    expect(notices()).toEqual([MARKED]);
    await advanceClock(1);

    expect(notices()).toEqual([]);
    expect(episode('s1e2').status).toBe('watched');
  });
});

describe('useWatchedEdit: Undo', () => {
  it('puts the old state back at once and posts it, reading nothing again', async () => {
    const page = await loadEdit();
    const old = page.detail();
    page.choose('s1e2', 'Mark as watched');
    await answer(0, okResponse({ before: E02_BEFORE }));

    pressUndo();

    // The position, the stamp and the **Next episode** with them.
    expect(page.detail()).toEqual(old);
    expect(page.episode('s1e2').lastWatchedAt).toBe(JUNE_1);
    expect(notices()).toEqual([]);
    expect(writes()[1]).toEqual({
      url: '/api/series/harbor/watch-states',
      body: { states: E02_BEFORE },
    });

    await answer(1, okResponse({ states: E02_BEFORE }));

    expect(page.detail()).toEqual(old);
    expect(notices()).toEqual([]);
    // The page's first read, the mark and its undo: no fourth request.
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('brings the mark back when it is refused', async () => {
    const page = await markedE02();
    const markedDetail = page.detail();

    pressUndo();
    expect(page.episode('s1e2').status).toBe('in-progress');
    await answer(1, serverErrorResponse());

    expect(page.detail()).toEqual(markedDetail);
  });
});

describe('useWatchedEdit: one Undo at a time', () => {
  it.each([
    ['an empty ring', 's1e3', true],
    ['a filled disc', 's1e1', false],
  ])(
    'a press on %s takes the standing Undo off and raises none',
    async (_label, id, value) => {
      const { toggle } = await markedE02();

      toggle(id);
      expect(notices()).toEqual([]);
      await answer(1, okResponse({ value }));

      expect(notices()).toEqual([]);
    }
  );

  it('a mark takes the standing Undo off at once, before it is stored', async () => {
    const { choose } = await markedE02();

    choose('s1e4', 'Mark as unwatched');
    expect(notices()).toEqual([]);
    await answer(1, okResponse({ before: [stateOf('s1e4')] }));

    expect(notices()).toEqual(['Marked 1 episode unwatched.']);
  });

  it('a mark answered after a newer one raises none', async () => {
    const { choose } = await loadEdit();
    choose('s1e2', 'Mark as watched');
    choose('s1e4', 'Mark as unwatched');

    await answer(1, okResponse({ before: [stateOf('s1e4')] }));
    await answer(0, okResponse({ before: E02_BEFORE }));

    expect(notices()).toEqual(['Marked 1 episode unwatched.']);
  });

  it('a mark answered after a silent press raises none', async () => {
    const { choose, toggle } = await markedE02();
    choose('s1e4', 'Mark as unwatched');
    toggle('s1e3');

    await answer(1, okResponse({ before: [stateOf('s1e4')] }));

    expect(notices()).toEqual([]);
  });

  it('a mark that changed nothing raises none', async () => {
    const { choose } = await markedE02();

    choose('s1e3', 'Mark as watched');
    await answer(1, okResponse({ before: [] }));

    expect(notices()).toEqual([]);
  });

  it('a refused mark raises none', async () => {
    const { choose } = await markedE02();

    choose('s1e3', 'Mark as watched');
    await answer(1, serverErrorResponse());

    expect(notices()).toEqual([]);
  });

  it('a mark stored after the page has gone raises none', async () => {
    const { choose, leave } = await markedE02();
    choose('s1e3', 'Mark as watched');

    leave();
    await answer(1, okResponse({ before: [stateOf('s1e3')] }));

    expect(notices()).toEqual([]);
  });
});
