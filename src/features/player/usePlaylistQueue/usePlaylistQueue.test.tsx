import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';

import {
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import {
  makePlaylist,
  playlistDetailJson,
} from '@/test-support/makePlaylist/makePlaylist';
import {
  episodeEntry,
  movieEntry,
} from '@/test-support/makeQueueEntry/makeQueueEntry';
import type { Playable, PlaylistCursor, QueueEntry } from '@/types';
import { playlistPlayPath } from '@/utils';
import { usePlaylistQueue } from './usePlaylistQueue';

/**
 * 89, Playlists, the refactor (issue #860): the **Playlist queue** around the
 * title playing, by itself: its two **Neighbours**, the wrap on **Loop**, and
 * when the **Playlist cursor** is written. `Player.playlist` proves the same
 * through the player. Issue #858: a title left before the read lands is written
 * from the address.
 *
 * 91, Player list, Phase 3 (issue #884): `rows`, the whole queue for the
 * **Player list**, each row sharing the one move a **Neighbour** makes.
 */

const SEASON_1 = 'season:harbor:1';
const HEAT = movieEntry('heat', 'Heat');
const S01E01 = episodeEntry(SEASON_1, 1, 1);
const RONIN = movieEntry('ronin', 'Ronin');
const QUEUE = [HEAT, S01E01, RONIN];

const ON_HEAT: PlaylistCursor = { itemKey: 'movie:heat', episodeId: null };
const ON_S01E01: PlaylistCursor = { itemKey: SEASON_1, episodeId: 's1e1' };
const ON_RONIN: PlaylistCursor = { itemKey: 'movie:ronin', episodeId: null };

const answer = (queue: QueueEntry[], loop = false) =>
  okResponse({ ...playlistDetailJson(makePlaylist({ loop }), []), queue });

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;
/** Lands the read of the playlist. */
let land: (response: Response) => Promise<void>;

beforeEach(() => {
  let resolveRead: (response: Response) => void = () => undefined;
  fetchMock = vi.fn((_input, init) =>
    init?.method === 'POST'
      ? Promise.resolve(okResponse({ value: null }))
      : new Promise<Response>((resolve) => {
          resolveRead = resolve;
        })
  );
  land = (response) => act(async () => resolveRead(response));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Every cursor written, in the order sent. */
const cursors = () =>
  fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'POST')
    .map(
      ([, init]) =>
        (JSON.parse(String(init?.body)) as { value: PlaylistCursor | null })
          .value
    );
const reads = () =>
  fetchMock.mock.calls.filter(([, init]) => init?.method !== 'POST');

/** The title a play path names, as the player's route reads it. */
function playableAt(pathname: string): Playable {
  const [, kind, id] = pathname.split('/');
  return { kind: kind === 'movie' ? 'movie' : 'episode', id };
}

/** The hook on the title at `path`, following every move it makes. */
function renderQueue(path: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[path]}>{children}</MemoryRouter>
  );
  const { result, rerender, unmount } = renderHook(
    () => {
      const location = useLocation();
      return {
        queue: usePlaylistQueue(playableAt(location.pathname)),
        at: `${location.pathname}${location.search}`,
        state: location.state as unknown,
      };
    },
    { wrapper }
  );
  return {
    queue: () => result.current.queue,
    at: () => result.current.at,
    state: () => result.current.state,
    next: () => act(() => result.current.queue?.next?.play()),
    previous: () => act(() => result.current.queue?.previous?.play()),
    rows: () => result.current.queue?.rows,
    /** Chooses the row at `index`, counted from 0. */
    choose: (index: number) =>
      act(() => {
        const row = result.current.queue?.rows[index];
        if (row === undefined) {
          throw new Error(`no row at ${index}`);
        }
        row.play();
      }),
    rerender: () => rerender(),
    unmount,
  };
}

const pathOf = (entry: QueueEntry) => playlistPlayPath('p1', entry);

/** The hook on `entry` of the playlist, its read landed. */
async function openedOn(entry: QueueEntry, queue = QUEUE, loop = false) {
  const player = renderQueue(pathOf(entry));
  await land(answer(queue, loop));
  return player;
}

describe('usePlaylistQueue: the place', () => {
  it('knows the way out before the read lands, and nothing else', () => {
    expect(renderQueue(pathOf(HEAT)).queue()).toMatchObject({
      name: null,
      label: null,
      previous: null,
      next: undefined,
      landing: '/playlist/p1',
    });
  });

  it('says which of the queue it is, between its two Neighbours', async () => {
    const player = await openedOn(S01E01);

    expect(player.queue()).toMatchObject({
      name: 'Friday family night',
      label: 'Friday family night · 2 of 3',
      previous: { code: 'Movie', title: 'Heat' },
      next: { code: 'Movie', title: 'Ronin' },
    });
  });

  it('has no Neighbour past either end', async () => {
    const player = await openedOn(HEAT);
    expect(player.queue()?.previous).toBeNull();

    player.next();
    player.next();

    expect(player.at()).toBe(pathOf(RONIN));
    expect(player.queue()?.next).toBeNull();
  });

  it('moves both ways on one read of the playlist', async () => {
    const player = await openedOn(HEAT);

    player.next();
    expect(player.at()).toBe(pathOf(S01E01));
    expect(player.queue()?.label).toBe('Friday family night · 2 of 3');

    player.previous();
    expect(player.at()).toBe(pathOf(HEAT));
    expect(reads()).toHaveLength(1);
  });
});

describe('usePlaylistQueue: Loop', () => {
  it('meets the two ends', async () => {
    const player = await openedOn(HEAT, QUEUE, true);
    expect(player.queue()?.previous?.title).toBe('Ronin');

    player.previous();

    expect(player.at()).toBe(pathOf(RONIN));
    expect(player.queue()?.next?.title).toBe('Heat');
    expect(player.state()).toBeNull();
  });

  it('leads a queue of one onto itself, from the start', async () => {
    const player = await openedOn(HEAT, [HEAT], true);

    player.next();

    expect(player.at()).toBe(pathOf(HEAT));
    expect(player.state()).toEqual({ fromStart: true });
  });
});

describe('usePlaylistQueue: the cursor', () => {
  it('comes onto a title on its first Watch tick, once', async () => {
    const player = await openedOn(S01E01);
    expect(cursors()).toEqual([]);

    act(() => player.queue()?.onWatched());
    act(() => player.queue()?.onWatched());

    expect(cursors()).toEqual([ON_S01E01]);
  });

  it('comes onto a title watched before the read, once it lands', async () => {
    const player = renderQueue(pathOf(HEAT));
    act(() => player.queue()?.onWatched());
    expect(cursors()).toEqual([]);

    await land(answer(QUEUE));

    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('goes to the target of a move', async () => {
    const player = await openedOn(S01E01);

    player.next();

    expect(cursors()).toEqual([ON_RONIN]);
  });

  it('is decided by a move, whatever the title left says after it', async () => {
    const player = await openedOn(S01E01);
    const left = player.queue();

    player.next();
    act(() => {
      left?.onWatched();
      left?.onFinished();
    });

    expect(cursors()).toEqual([ON_RONIN]);
  });

  it('goes to the next title at the finish', async () => {
    const player = await openedOn(HEAT);

    act(() => player.queue()?.onFinished());

    expect(cursors()).toEqual([ON_S01E01]);
  });

  it('is cleared at the finish of the last', async () => {
    const player = await openedOn(RONIN);

    act(() => player.queue()?.onFinished());

    expect(cursors()).toEqual([null]);
  });

  it('goes to the first at the finish of the last on Loop', async () => {
    const player = await openedOn(RONIN, QUEUE, true);

    act(() => player.queue()?.onFinished());

    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('outlives the screen when the way out asks it to', async () => {
    const player = await openedOn(HEAT);

    act(() => player.queue()?.onWatched({ keepalive: true }));

    const [, init] = fetchMock.mock.calls[1];
    expect(init?.keepalive).toBe(true);
  });
});

describe('usePlaylistQueue: the rows', () => {
  const SERIES = 'series:harbor';
  /** S01E01 by its series, _Heat_, then S01E01 again by its season. */
  const TWICE = [episodeEntry(SERIES, 1, 1), HEAT, S01E01];

  const marks = (player: ReturnType<typeof renderQueue>) =>
    player.rows()?.map(({ label, playing }) => [label, playing]);

  it('are empty until the read lands', async () => {
    const player = renderQueue(pathOf(HEAT));
    expect(player.rows()).toEqual([]);

    await land(answer(QUEUE));

    expect(player.rows()).toHaveLength(3);
  });

  it.each([
    ['off', false],
    ['on', true],
  ])('are the whole queue in playing order with Loop %s', async (_, loop) => {
    const player = await openedOn(S01E01, QUEUE, loop);

    expect(marks(player)).toEqual([
      ['Heat', false],
      ['Harbor & Vine · S01E01', true],
      ['Ronin', false],
    ]);
  });

  it('read an episode’s show, tag and title', async () => {
    const auction = episodeEntry(SEASON_1, 1, 4, {
      episode: {
        id: 's1e4',
        season: 1,
        number: 4,
        title: 'The Auction',
        stillPath: null,
      },
    });
    const player = await openedOn(HEAT, [HEAT, auction]);

    expect(player.rows()?.[1].label).toBe(
      'Harbor & Vine · S01E04 · The Auction'
    );
  });

  it('list an episode held twice twice, marking only the place playing', async () => {
    const player = await openedOn(S01E01, TWICE);

    expect(marks(player)).toEqual([
      ['Harbor & Vine · S01E01', false],
      ['Heat', false],
      ['Harbor & Vine · S01E01', true],
    ]);
    expect(new Set(player.rows()?.map(({ key }) => key)).size).toBe(3);
  });

  it('move to the row chosen, with the cursor, the place and the mark', async () => {
    const player = await openedOn(HEAT);

    player.choose(2);

    expect(cursors()).toEqual([ON_RONIN]);
    expect(player.at()).toBe(pathOf(RONIN));
    expect(player.state()).toBeNull();
    expect(player.queue()?.label).toBe('Friday family night · 3 of 3');
    expect(player.queue()?.previous?.title).toBe('Harbor & Vine');
    expect(player.rows()?.map(({ playing }) => playing)).toEqual([
      false,
      false,
      true,
    ]);
    expect(reads()).toHaveLength(1);
  });

  it('decide the cursor, whatever the title left says after it', async () => {
    const player = await openedOn(HEAT);
    const left = player.queue();

    player.choose(2);
    act(() => {
      left?.onWatched();
      left?.onFinished();
    });

    expect(cursors()).toEqual([ON_RONIN]);
  });

  it('decide it from the title playing after an earlier move too', async () => {
    const player = await openedOn(HEAT);
    player.choose(2);
    const left = player.queue();

    player.choose(1);
    act(() => left?.onWatched());

    expect(cursors()).toEqual([ON_RONIN, ON_S01E01]);
    expect(player.at()).toBe(pathOf(S01E01));
  });

  it('open the same title at its other place from the start', async () => {
    const player = await openedOn(S01E01, TWICE);

    player.choose(0);

    expect(player.at()).toBe(pathOf(TWICE[0]));
    expect(player.state()).toEqual({ fromStart: true });
    expect(cursors()).toEqual([{ itemKey: SERIES, episodeId: 's1e1' }]);
    expect(player.queue()?.label).toBe('Friday family night · 1 of 3');
  });

  it('hold still from one playback tick to the next', async () => {
    const player = await openedOn(HEAT);
    const before = player.rows();

    player.rerender();

    expect(before).toHaveLength(3);
    expect(player.rows()).toBe(before);
  });
});

describe('usePlaylistQueue: left before the read lands', () => {
  it.each([
    ['a movie', HEAT, ON_HEAT],
    ['an episode', S01E01, ON_S01E01],
  ])('leaves the cursor on %s that was watched', (_, entry, cursor) => {
    const player = renderQueue(pathOf(entry));
    act(() => player.queue()?.onWatched());
    expect(cursors()).toEqual([]);

    player.unmount();

    expect(cursors()).toEqual([cursor]);
    const [, init] = fetchMock.mock.calls[1];
    expect(init?.keepalive).toBe(true);
  });

  it('leaves it on a title whose tick is still out, once', () => {
    const player = renderQueue(pathOf(HEAT));
    const left = player.queue();

    player.unmount();
    left?.onWatched({ keepalive: true });
    left?.onWatched();

    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('leaves it on a title left finished, what follows being unknown', () => {
    const player = renderQueue(pathOf(HEAT));
    const left = player.queue();

    player.unmount();
    left?.onFinished({ keepalive: true });

    expect(cursors()).toEqual([ON_HEAT]);
  });

  it('writes nothing for a title nobody watched', () => {
    renderQueue(pathOf(HEAT)).unmount();

    expect(cursors()).toEqual([]);
  });

  it('writes nothing more when the read lands after it', async () => {
    const player = renderQueue(pathOf(HEAT));
    act(() => player.queue()?.onWatched());
    player.unmount();

    await land(answer(QUEUE));

    expect(cursors()).toEqual([ON_HEAT]);
  });
});

describe('usePlaylistQueue: no playlist to play', () => {
  it('is null outside one, and reads nothing', () => {
    expect(renderQueue('/movie/heat/play').queue()).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is null once the playlist is found gone', async () => {
    const player = renderQueue(pathOf(HEAT));

    await land(notFoundResponse());

    expect(player.queue()).toBeNull();
  });

  it('is null when the playlist no longer holds the item', async () => {
    const player = await openedOn(HEAT, [S01E01, RONIN]);

    expect(player.queue()).toBeNull();
  });

  it('leaves its cursor alone when a title it no longer holds is left', async () => {
    const player = renderQueue(pathOf(HEAT));
    act(() => player.queue()?.onWatched());
    await land(answer([S01E01, RONIN]));

    player.unmount();

    expect(cursors()).toEqual([]);
  });

  it('is null when the item is another film’s than the one playing', async () => {
    const { search } = new URL(pathOf(RONIN), 'http://app');
    const player = renderQueue(`/movie/heat/play${search}`);

    await land(answer(QUEUE));

    expect(player.queue()).toBeNull();
  });
});
