import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { Episode, EpisodeWatchState, SeriesDetail } from '@/types';
import { useSeriesRead } from '../useSeriesRead/useSeriesRead';
import { useWatchedEdit } from './useWatchedEdit';

/**
 * 88, Watched edit, Phase 3 (issue #825): the marks one episode's button and
 * **Episode menu** make, over the held series read. The menu's go through
 * `POST /api/series/:id/watch-marks`; the button keeps the episode's own route.
 * Each shows at once and is put back when refused. No notice rises yet.
 */

const START_OVER = 'Start over (clear progress)';

/**
 * Season 1: E01 watched, E02 in progress, E03 not started, and E04 watched
 * with a **Resume position** kept. Season 2: one not started.
 */
function harbor(): SeriesDetail {
  const detail = makeSeriesDetail([
    ['watched', 'in-progress', 'unwatched', 'watched'],
    ['unwatched'],
  ]);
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
  vi.unstubAllGlobals();
});

/** The hook over the page's own read, as both pages hold it. */
async function loadEdit() {
  const { result } = renderHook(() => {
    const read = useSeriesRead('harbor');
    return { read, edit: useWatchedEdit(read.detail, read.editSeries) };
  });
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
    lastWatchedAt: null,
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
    ['s1e2', true, 'watched'],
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

  it('puts the episode back when the save is refused', async () => {
    const { toggle, detail } = await loadEdit();
    const before = detail();

    toggle('s1e2');
    expect(detail()).not.toEqual(before);
    await answer(0, serverErrorResponse());

    expect(detail()).toEqual(before);
  });
});
