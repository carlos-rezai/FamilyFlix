import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import type { EpisodeRead } from '@/types';
import {
  notFoundResponse,
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { heldFetch } from '@/test-support/heldFetch/heldFetch';
import { makeEpisodeRead } from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import {
  makeEpisode,
  makeSeason,
  makeSeriesDetail,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import type { PlayerListRow } from '../playerList/playerList';
import type { PlaylistQueue } from '../usePlaylistQueue/usePlaylistQueue';
import { usePlayerList, type PlayerListOptions } from './usePlayerList';

/**
 * 91, Player list, Phase 2 (issue #883).
 *
 * The **Player list** of a show: the series read once the episode's read has
 * landed, answered as sections whose rows make the **Sideways move**. Empty
 * until it lands and when it is refused; a playlist's title reads no show.
 *
 * Phase 3 (issue #884): in a playlist, its queue's rows in one section with no
 * heading.
 */
const S01E01 = makeEpisodeRead(makeEpisode(1, 1));

const SHOW = {
  ...makeSeriesDetail(),
  seasons: [
    makeSeason(0, [makeEpisode(0, 1)]),
    makeSeason(1, [makeEpisode(1, 1), makeEpisode(1, 2)]),
    makeSeason(2, [{ ...makeEpisode(2, 3), title: 'The Auction' }]),
  ],
};

/** A playlist's queue of `rows`; with none, its read hasn't landed. */
const makeQueue = (rows: PlayerListRow[] = []): PlaylistQueue => ({
  name: null,
  label: null,
  previous: null,
  next: undefined,
  rows,
  landing: '/playlist/p1',
  onWatched: () => undefined,
  onFinished: () => undefined,
});

interface Props {
  episode: EpisodeRead | undefined;
  queue: PlaylistQueue | null;
}

const { fetchMock, respond } = heldFetch();
let navigate: ReturnType<typeof vi.fn<PlayerListOptions['navigate']>>;

beforeEach(() => {
  navigate = vi.fn<PlayerListOptions['navigate']>();
});

function renderList({ episode = S01E01, queue = null }: Partial<Props> = {}) {
  return renderHook((props: Props) => usePlayerList({ ...props, navigate }), {
    initialProps: { episode, queue },
  });
}

const requested = () => fetchMock.mock.calls.map(([input]) => String(input));

describe('usePlayerList: the read', () => {
  it('reads the show once, only after the episode’s read lands', async () => {
    const { result, rerender } = renderHook(
      (props: Props) => usePlayerList({ ...props, navigate }),
      { initialProps: { episode: undefined, queue: null } as Props }
    );
    expect(requested()).toEqual([]);
    expect(result.current).toEqual([]);

    rerender({ episode: S01E01, queue: null });
    expect(requested()).toEqual(['/api/series/harbor']);
    expect(result.current).toEqual([]);

    await respond(okResponse(SHOW));
    rerender({ episode: S01E01, queue: null });

    expect(requested()).toEqual(['/api/series/harbor']);
    expect(result.current.map((section) => section.heading)).toEqual([
      'Season 0',
      'Season 1',
      'Season 2',
    ]);
  });

  it.each([
    ['is gone', notFoundResponse],
    ['is refused', serverErrorResponse],
  ])('stays empty when the show %s', async (_case, answer) => {
    const { result } = renderList();

    await respond(answer());

    expect(requested()).toHaveLength(1);
    expect(result.current).toEqual([]);
  });

  it('stays empty when the request itself fails', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'));
    const { result } = renderList();

    await act(async () => {
      await Promise.resolve();
    });

    expect(requested()).toHaveLength(1);
    expect(result.current).toEqual([]);
  });

  it('reads no show in a playlist, and reads it when the playlist turns out gone', async () => {
    const { result, rerender } = renderList({ queue: makeQueue() });
    rerender({ episode: S01E01, queue: makeQueue() });
    expect(requested()).toEqual([]);
    expect(result.current).toEqual([]);

    rerender({ episode: S01E01, queue: null });
    await respond(okResponse(SHOW));

    expect(requested()).toEqual(['/api/series/harbor']);
    expect(result.current).toHaveLength(3);
  });
});

describe('usePlayerList: in a playlist', () => {
  const makeRows = (): PlayerListRow[] => [
    { key: '0', label: 'Heat', playing: true, play: vi.fn<() => void>() },
    { key: '1', label: 'Ronin', playing: false, play: vi.fn<() => void>() },
  ];

  it.each([
    ['a film', undefined],
    ['an episode', S01E01],
  ])(
    'is the queue’s rows under no heading for %s, and reads no show',
    (_case, episode) => {
      const rows = makeRows();
      const { result } = renderHook(() =>
        usePlayerList({ episode, queue: makeQueue(rows), navigate })
      );

      expect(result.current).toEqual([{ heading: null, rows }]);
      expect(requested()).toEqual([]);
    }
  );

  it('keeps its answer while the rows are the same', () => {
    const rows = makeRows();
    const { result, rerender } = renderList({ queue: makeQueue(rows) });
    const before = result.current;

    rerender({ episode: S01E01, queue: makeQueue(rows) });

    expect(before).toHaveLength(1);
    expect(result.current).toBe(before);
  });
});

describe('usePlayerList: the rows', () => {
  async function landed() {
    const view = renderList();
    await respond(okResponse(SHOW));
    return view;
  }

  it('says each row without the show’s name, and marks the episode playing', async () => {
    const { result } = await landed();
    const rows = result.current.flatMap((section) => section.rows);

    expect(rows.map((row) => row.label)).toEqual([
      'S00E01',
      'S01E01',
      'S01E02',
      'S02E03 · The Auction',
    ]);
    expect(rows.filter((row) => row.playing).map((row) => row.label)).toEqual([
      'S01E01',
    ]);
  });

  it('plays a row by a replace onto its play path', async () => {
    const { result } = await landed();
    expect(navigate).not.toHaveBeenCalled();

    result.current[2].rows[0].play();

    expect(navigate.mock.calls).toEqual([
      ['/episode/s2e3/play', { replace: true }],
    ]);
    expect(requested()).toEqual(['/api/series/harbor']);
  });

  it('keeps its answer from one playback tick to the next', async () => {
    const { result, rerender } = await landed();
    const before = result.current;

    rerender({ episode: S01E01, queue: null });

    expect(before).toHaveLength(3);
    expect(result.current).toBe(before);
  });
});
