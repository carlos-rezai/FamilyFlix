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
import {
  makeEpisode,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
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
 *
 * Phase 4 (issue #827): _Mark everything up to here as watched_, the menu's
 * one mark over many episodes. Which episodes are **Up to here** is
 * `episodesUpTo`'s suite's to prove.
 */

const START_OVER = 'Start over (clear progress)';
const UP_TO_HERE = 'Mark everything up to here as watched';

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

/** The read the page is served; {@link harbor} unless `loadEdit` is given one. */
let served: SeriesDetail;

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** Each write's answer, in the order sent, held open until the test gives it. */
let answers: ((response: Response) => void)[];

beforeEach(() => {
  answers = [];
  served = harbor();
  fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
    init?.method === 'POST'
      ? new Promise<Response>((resolve) => answers.push(resolve))
      : Promise.resolve(okResponse(served))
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

async function loadEdit(detail: SeriesDetail = harbor()) {
  served = detail;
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
    markAll: (season?: number) =>
      act(() => result.current.edit.markAll(season)),
    resetAll: (season?: number) =>
      act(() => result.current.edit.resetAll(season)),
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

  it('puts a separator in a count over a thousand', async () => {
    const { markAll } = await loadEdit();

    markAll();
    const before = Array.from({ length: 1_500 }, (_, at) => stateOf(`e${at}`));
    await answer(0, okResponse({ before }));

    expect(notices()).toEqual(['Marked 1,500 episodes watched.']);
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

/** When S02E01 was last watched. */
const JUNE_2 = '2026-06-02T00:00:00.000Z';

/**
 * {@link harbor} with S02E01 in progress and one not started after it, and a
 * Season 0: one special watched, one in progress, one not started.
 */
function longHarbor(): SeriesDetail {
  const detail = harbor();
  const [, seasonTwo] = detail.seasons;
  const returning: Episode = {
    ...makeEpisode(2, 1, 'in-progress'),
    lastWatchedAt: JUNE_2,
  };
  seasonTwo.episodes = [returning, makeEpisode(2, 2)];
  seasonTwo.next = returning;
  const specials = [
    makeEpisode(0, 1, 'watched'),
    makeEpisode(0, 2, 'in-progress'),
    makeEpisode(0, 3),
  ];
  detail.seasons.unshift({
    number: 0,
    episodes: specials,
    next: specials[1],
    posterPath: null,
  });
  detail.next = specials[1];
  return detail;
}

/** The route's answer to everything up to S02E01: what the three were. */
const UP_TO_S02E01_BEFORE: EpisodeWatchState[] = [
  ...E02_BEFORE,
  stateOf('s1e3'),
  {
    id: 's2e1',
    watched: false,
    resumePositionSeconds: 600,
    lastWatchedAt: JUNE_2,
  },
];

const NOTHING_UP_TO_HERE = 'Everything up to here is already watched.';

describe('useWatchedEdit: everything up to here', () => {
  it('is offered on every episode, a special included, after its own mark', async () => {
    const { labels } = await loadEdit(longHarbor());

    expect(labels('s1e1')).toEqual(['Mark as unwatched', UP_TO_HERE]);
    expect(labels('s1e2')).toEqual(['Mark as watched', UP_TO_HERE, START_OVER]);
    expect(labels('s1e3')).toEqual(['Mark as watched', UP_TO_HERE]);
    expect(labels('s2e2')).toEqual(['Mark as watched', UP_TO_HERE]);
    expect(labels('s0e1')).toEqual(['Mark as unwatched', UP_TO_HERE]);
    expect(labels('s0e3')).toEqual(['Mark as watched', UP_TO_HERE]);
  });

  it('marks back across seasons at once, its own episode included', async () => {
    const { choose, episode } = await loadEdit(longHarbor());

    choose('s2e1', UP_TO_HERE);

    for (const id of ['s1e2', 's1e3', 's2e1']) {
      expect(episode(id)).toMatchObject({
        status: 'watched',
        resumePositionSeconds: 0,
      });
    }
    expect(episode('s2e2').status).toBe('unwatched');
    expect(episode('s0e2').status).toBe('in-progress');
    expect(episode('s0e3').status).toBe('unwatched');
  });

  it('leaves a Watched episode alone, its Resume position kept, and never sends it', async () => {
    const { choose, episode } = await loadEdit(longHarbor());
    const secondViewing = episode('s1e4');

    choose('s2e1', UP_TO_HERE);

    expect(episode('s1e4')).toEqual(secondViewing);
    expect(episode('s1e4').resumePositionSeconds).toBe(300);
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e2', 's1e3', 's2e1'], as: 'watched' },
      },
    ]);
  });

  it('marks only the specials up to it from a special', async () => {
    const { choose, episode } = await loadEdit(longHarbor());

    choose('s0e3', UP_TO_HERE);

    expect(episode('s0e2').status).toBe('watched');
    expect(episode('s0e3').status).toBe('watched');
    expect(episode('s1e2').status).toBe('in-progress');
    expect(writes().map((write) => write.body)).toEqual([
      { ids: ['s0e2', 's0e3'], as: 'watched' },
    ]);
  });

  it('counts what changed once it is stored', async () => {
    const { choose } = await loadEdit(longHarbor());

    choose('s2e1', UP_TO_HERE);
    expect(notices()).toEqual([]);
    await answer(0, okResponse({ before: UP_TO_S02E01_BEFORE }));

    expect(notices()).toEqual(['Marked 3 episodes watched.']);
  });

  it('puts every episode back when it is refused, and says nothing', async () => {
    const { choose, detail } = await loadEdit(longHarbor());
    const before = detail();

    choose('s2e1', UP_TO_HERE);
    expect(detail()).not.toEqual(before);
    await answer(0, serverErrorResponse());

    expect(detail()).toEqual(before);
    expect(notices()).toEqual([]);
  });

  it('brings back every position and stamp, across seasons, on Undo', async () => {
    const { choose, detail, episode } = await loadEdit(longHarbor());
    const old = detail();
    choose('s2e1', UP_TO_HERE);
    await answer(0, okResponse({ before: UP_TO_S02E01_BEFORE }));

    pressUndo();

    expect(detail()).toEqual(old);
    expect(episode('s1e2')).toMatchObject({
      resumePositionSeconds: 600,
      lastWatchedAt: JUNE_1,
    });
    expect(episode('s2e1')).toMatchObject({
      resumePositionSeconds: 600,
      lastWatchedAt: JUNE_2,
    });
    expect(writes()[1]).toEqual({
      url: '/api/series/harbor/watch-states',
      body: { states: UP_TO_S02E01_BEFORE },
    });
  });

  it('brings every mark back when its Undo is refused', async () => {
    const { choose, detail } = await loadEdit(longHarbor());
    choose('s2e1', UP_TO_HERE);
    await answer(0, okResponse({ before: UP_TO_S02E01_BEFORE }));
    const markedDetail = detail();

    pressUndo();
    expect(detail()).not.toEqual(markedDetail);
    await answer(1, serverErrorResponse());

    expect(detail()).toEqual(markedDetail);
  });
});

describe('useWatchedEdit: nothing up to here to mark', () => {
  it.each([
    ['a regular episode', 's1e1'],
    ['a special', 's0e1'],
  ])('from %s, says so with no Undo and sends nothing', async (_label, id) => {
    const { choose, detail } = await loadEdit(longHarbor());
    const before = detail();

    choose(id, UP_TO_HERE);

    expect(notices()).toEqual([NOTHING_UP_TO_HERE]);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(writes()).toEqual([]);
    expect(detail()).toEqual(before);
  });

  it('takes the standing Undo off', async () => {
    const { choose } = await markedE02();

    choose('s1e1', UP_TO_HERE);

    expect(notices()).toEqual([NOTHING_UP_TO_HERE]);
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    expect(writes()).toHaveLength(1);
  });

  it('keeps a mark answered after it from raising an Undo', async () => {
    const { choose } = await loadEdit();
    choose('s1e2', 'Mark as watched');
    choose('s1e1', UP_TO_HERE);

    await answer(0, okResponse({ before: E02_BEFORE }));

    expect(notices()).toEqual([NOTHING_UP_TO_HERE]);
  });
});

/** What S01E04's second viewing was: **Watched**, its position kept. */
const E04_BEFORE: EpisodeWatchState = {
  id: 's1e4',
  watched: true,
  resumePositionSeconds: 300,
  lastWatchedAt: null,
};

/** The route's answers to a mark and a reset of the whole of season 1. */
const MARK_SEASON_BEFORE = [...E02_BEFORE, stateOf('s1e3')];
const RESET_SEASON_BEFORE = [
  { ...stateOf('s1e1'), watched: true },
  ...E02_BEFORE,
  E04_BEFORE,
];

const EVERY_WATCHED = 'Every episode is already watched.';
const NOTHING_TO_RESET = 'Nothing to reset.';

/** Phase 4 (issue #828): the **Watched menu**'s two marks, over one season. */
describe('useWatchedEdit: a whole season', () => {
  it('marks its unwatched episodes at once, and no other season’s', async () => {
    const { markAll, episode, detail } = await loadEdit(longHarbor());
    const old = detail();

    markAll(1);

    for (const id of ['s1e2', 's1e3']) {
      expect(episode(id)).toMatchObject({
        status: 'watched',
        resumePositionSeconds: 0,
      });
    }
    expect(detail()?.seasons[0]).toEqual(old?.seasons[0]);
    expect(detail()?.seasons[2]).toEqual(old?.seasons[2]);
  });

  it('leaves a Watched episode alone, its second viewing’s position included', async () => {
    const { markAll, episode } = await loadEdit(longHarbor());
    const secondViewing = episode('s1e4');

    markAll(1);

    expect(episode('s1e4')).toEqual(secondViewing);
    expect(episode('s1e4').resumePositionSeconds).toBe(300);
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e2', 's1e3'], as: 'watched' },
      },
    ]);
  });

  it('resets its marks and positions at once, stamping nothing', async () => {
    const { resetAll, episode, detail } = await loadEdit(longHarbor());
    const old = detail();

    resetAll(1);

    for (const id of ['s1e1', 's1e2', 's1e3', 's1e4']) {
      expect(episode(id)).toMatchObject({
        watched: false,
        status: 'unwatched',
        resumePositionSeconds: 0,
      });
    }
    expect(episode('s1e2').lastWatchedAt).toBe(JUNE_1);
    expect(episode('s1e1').lastWatchedAt).toBeNull();
    expect(detail()?.seasons[0]).toEqual(old?.seasons[0]);
    expect(detail()?.seasons[2]).toEqual(old?.seasons[2]);
    // E03 has neither a mark nor a position, so it is never sent.
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: { ids: ['s1e1', 's1e2', 's1e4'], as: 'reset' },
      },
    ]);
  });

  it('takes Season 0 as a season of its own', async () => {
    const { markAll, resetAll } = await loadEdit(longHarbor());

    markAll(0);
    resetAll(0);

    expect(writes().map((write) => write.body)).toEqual([
      { ids: ['s0e2', 's0e3'], as: 'watched' },
      { ids: ['s0e1', 's0e2', 's0e3'], as: 'reset' },
    ]);
  });

  it.each([
    ['markAll', MARK_SEASON_BEFORE, 'Marked 2 episodes watched.'],
    ['markAll', [stateOf('s1e3')], 'Marked 1 episode watched.'],
    ['resetAll', RESET_SEASON_BEFORE, 'Reset 3 episodes.'],
    ['resetAll', [E04_BEFORE], 'Reset 1 episode.'],
  ] as const)(
    '%s says what the server changed, once it is stored',
    async (press, before, message) => {
      const page = await loadEdit(longHarbor());

      page[press](1);
      expect(notices()).toEqual([]);
      await answer(0, okResponse({ before }));

      expect(notices()).toEqual([message]);
    }
  );

  it.each(['markAll', 'resetAll'] as const)(
    '%s puts every episode back when it is refused, and says nothing',
    async (press) => {
      const page = await loadEdit(longHarbor());
      const old = page.detail();

      page[press](1);
      expect(page.detail()).not.toEqual(old);
      await answer(0, serverErrorResponse());

      expect(page.detail()).toEqual(old);
      expect(notices()).toEqual([]);
    }
  );

  it.each([
    ['markAll', MARK_SEASON_BEFORE],
    ['resetAll', RESET_SEASON_BEFORE],
  ] as const)(
    '%s gives every position and stamp of the season back on Undo',
    async (press, before) => {
      const page = await loadEdit(longHarbor());
      const old = page.detail();
      page[press](1);
      await answer(0, okResponse({ before }));

      pressUndo();

      expect(page.detail()).toEqual(old);
      expect(page.episode('s1e2')).toMatchObject({
        resumePositionSeconds: 600,
        lastWatchedAt: JUNE_1,
      });
      expect(page.episode('s1e4').resumePositionSeconds).toBe(300);
      expect(writes()[1]).toEqual({
        url: '/api/series/harbor/watch-states',
        body: { states: before },
      });
    }
  );

  it.each([
    ['markAll', MARK_SEASON_BEFORE],
    ['resetAll', RESET_SEASON_BEFORE],
  ] as const)(
    '%s stands again when its Undo is refused',
    async (press, before) => {
      const page = await loadEdit(longHarbor());
      page[press](1);
      await answer(0, okResponse({ before }));
      const markedDetail = page.detail();

      pressUndo();
      expect(page.detail()).not.toEqual(markedDetail);
      await answer(1, serverErrorResponse());

      expect(page.detail()).toEqual(markedDetail);
    }
  );
});

describe('useWatchedEdit: nothing in the season to change', () => {
  /** Season 1 all Watched, season 2 untouched but for a stamp, season 3 empty. */
  function settled(): SeriesDetail {
    const detail = makeSeriesDetail([
      ['watched', 'watched'],
      ['unwatched', 'unwatched'],
      [],
    ]);
    detail.seasons[1].episodes[0].lastWatchedAt = JUNE_1;
    return detail;
  }

  it.each([
    ['markAll', 1, EVERY_WATCHED],
    ['resetAll', 2, NOTHING_TO_RESET],
  ] as const)(
    '%s on season %i says so with no Undo and sends nothing',
    async (press, season, message) => {
      const page = await loadEdit(settled());
      const old = page.detail();

      page[press](season);

      expect(notices()).toEqual([message]);
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
      expect(writes()).toEqual([]);
      expect(page.detail()).toEqual(old);
    }
  );

  it.each([
    ['markAll', 1, EVERY_WATCHED],
    ['resetAll', 2, NOTHING_TO_RESET],
  ] as const)(
    '%s takes the standing Undo off all the same',
    async (press, season, message) => {
      const page = await loadEdit(settled());
      page.choose('s1e1', 'Mark as unwatched');
      await answer(0, okResponse({ before: [stateOf('s1e1')] }));
      page.choose('s1e1', 'Mark as watched');
      await answer(1, okResponse({ before: [stateOf('s1e1')] }));
      expect(notices()).toEqual([MARKED]);

      page[press](season);

      expect(notices()).toEqual([message]);
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
    }
  );

  it.each(['markAll', 'resetAll'] as const)(
    '%s says nothing and sends nothing on a season with no episodes',
    async (press) => {
      const page = await loadEdit(settled());

      page[press](3);

      expect(notices()).toEqual([]);
      expect(writes()).toEqual([]);
    }
  );
});

/** The route's answers to a mark and a reset of the whole of `longHarbor`. */
const S00E02_BEFORE: EpisodeWatchState = {
  ...stateOf('s0e2'),
  resumePositionSeconds: 600,
};
const S02E01_BEFORE: EpisodeWatchState = {
  id: 's2e1',
  watched: false,
  resumePositionSeconds: 600,
  lastWatchedAt: JUNE_2,
};
const MARK_SHOW_BEFORE = [
  S00E02_BEFORE,
  stateOf('s0e3'),
  ...MARK_SEASON_BEFORE,
  S02E01_BEFORE,
  stateOf('s2e2'),
];
const RESET_SHOW_BEFORE = [
  { ...stateOf('s0e1'), watched: true },
  S00E02_BEFORE,
  ...RESET_SEASON_BEFORE,
  S02E01_BEFORE,
];

/** Phase 4 (issue #829): the same two marks with no season, over the show. */
describe('useWatchedEdit: a whole show', () => {
  it('marks every unwatched episode at once, the specials too', async () => {
    const { markAll, detail, episode } = await loadEdit(longHarbor());
    const secondViewing = episode('s1e4');

    markAll();

    const all = detail()?.seasons.flatMap((season) => season.episodes) ?? [];
    expect(all).toHaveLength(9);
    expect(all.every((each) => each.status === 'watched')).toBe(true);
    expect(episode('s1e4')).toEqual(secondViewing);
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: {
          ids: ['s0e2', 's0e3', 's1e2', 's1e3', 's2e1', 's2e2'],
          as: 'watched',
        },
      },
    ]);
  });

  it('resets every mark and position at once, and offers the first regular episode', async () => {
    const { resetAll, detail } = await loadEdit(longHarbor());

    resetAll();

    const all = detail()?.seasons.flatMap((season) => season.episodes) ?? [];
    expect(all).toHaveLength(9);
    for (const each of all) {
      expect(each).toMatchObject({
        status: 'unwatched',
        resumePositionSeconds: 0,
      });
    }
    expect(detail()?.next?.id).toBe('s1e1');
    expect(writes()).toEqual([
      {
        url: '/api/series/harbor/watch-marks',
        body: {
          ids: ['s0e1', 's0e2', 's1e1', 's1e2', 's1e4', 's2e1'],
          as: 'reset',
        },
      },
    ]);
  });

  it.each([
    ['markAll', MARK_SHOW_BEFORE, 'Marked 6 episodes watched.'],
    ['resetAll', RESET_SHOW_BEFORE, 'Reset 6 episodes.'],
  ] as const)(
    '%s counts what changed, and Undo gives back every position and stamp',
    async (press, before, message) => {
      const page = await loadEdit(longHarbor());
      const old = page.detail();
      page[press]();
      await answer(0, okResponse({ before }));
      expect(notices()).toEqual([message]);

      pressUndo();

      expect(page.detail()).toEqual(old);
      expect(page.episode('s2e1')).toMatchObject({
        resumePositionSeconds: 600,
        lastWatchedAt: JUNE_2,
      });
      expect(writes()[1]).toEqual({
        url: '/api/series/harbor/watch-states',
        body: { states: before },
      });
    }
  );

  it.each(['markAll', 'resetAll'] as const)(
    '%s puts every episode back when it is refused, and says nothing',
    async (press) => {
      const page = await loadEdit(longHarbor());
      const old = page.detail();

      page[press]();
      expect(page.detail()).not.toEqual(old);
      await answer(0, serverErrorResponse());

      expect(page.detail()).toEqual(old);
      expect(notices()).toEqual([]);
    }
  );

  it('a second mark takes its Undo off', async () => {
    const page = await loadEdit(longHarbor());
    page.markAll();
    await answer(0, okResponse({ before: MARK_SHOW_BEFORE }));
    expect(notices()).toEqual(['Marked 6 episodes watched.']);

    page.resetAll();

    expect(notices()).toEqual([]);
  });

  it.each([
    ['markAll', 'watched', EVERY_WATCHED],
    ['resetAll', 'unwatched', NOTHING_TO_RESET],
  ] as const)(
    '%s over a show already %s says so with no Undo and sends nothing',
    async (press, status, message) => {
      const page = await loadEdit(
        makeSeriesDetail([[status, status], [status]])
      );

      page[press]();

      expect(notices()).toEqual([message]);
      expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
      expect(writes()).toEqual([]);
    }
  );
});
