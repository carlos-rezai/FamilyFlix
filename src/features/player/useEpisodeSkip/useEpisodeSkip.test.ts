import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import type { EpisodeRead, Playable } from '@/types';
import {
  makeEpisodeRead,
  makeEpisodeRef,
} from '@/test-support/makeEpisodeRead/makeEpisodeRead';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { useEpisodeSkip, type EpisodeSkipOptions } from './useEpisodeSkip';

/**
 * 86, Episode skip, Phases 2 and 3 (issues #807 and #808).
 *
 * **Episode skip**'s rules: each side is the **Neighbour** in the show, whose
 * `play` makes a **Sideways move** to it, or `null` where there is nowhere to
 * go. `next` is `undefined` until the read lands. It writes nothing.
 *
 * Since 89, Playlists, the refactor (issue #860) the pair is in the
 * **Playlist queue**'s type, so the player reads either one alike.
 */

/** The first episode the show holds. */
const S01E01 = makeEpisodeRead(makeEpisode(1, 1), {
  next: makeEpisodeRef(1, 2),
});

/** The last of season 1, with the first of season 2 after it. */
const S01E02 = makeEpisodeRead(makeEpisode(1, 2), {
  previous: makeEpisodeRef(1, 1),
  next: makeEpisodeRef(2, 1),
});

/** The last episode the show holds. */
const S02E01 = makeEpisodeRead(makeEpisode(2, 1), {
  previous: makeEpisodeRef(1, 2),
});

const fetchMock = vi.fn();
let navigate: ReturnType<typeof vi.fn<EpisodeSkipOptions['navigate']>>;

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
  navigate = vi.fn<EpisodeSkipOptions['navigate']>();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderSkip(
  episode: EpisodeRead | undefined,
  kind: Playable['kind'] = 'episode'
) {
  return renderHook(
    (props: { episode: EpisodeRead | undefined }) =>
      useEpisodeSkip({ kind, episode: props.episode, navigate }),
    { initialProps: { episode } }
  );
}

describe('useEpisodeSkip: the next episode', () => {
  it('moves sideways to the next episode’s play path', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.next?.play());

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/episode/s2e1/play', {
      replace: true,
    });
  });

  it('makes no request, on arrival or on a press', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.next?.play());

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is null at the show’s last episode', () => {
    expect(renderSkip(S02E01).result.current.next).toBeNull();
  });

  it('is the one the card draws', () => {
    const lowTide = makeEpisodeRef(1, 2, {
      title: 'Low Tide',
      stillPath: 'harbor/s01e02.jpg',
    });
    const read = makeEpisodeRead(makeEpisode(1, 1), { next: lowTide });

    expect(renderSkip(read).result.current.next).toMatchObject({
      code: 'S01E02',
      title: 'Low Tide',
      artPath: 'harbor/s01e02.jpg',
      gradientId: 's1e2',
    });
  });

  it('is null both ways for a movie, which has no read to wait for', () => {
    const { result } = renderSkip(undefined, 'movie');

    expect(result.current.next).toBeNull();
    expect(result.current.previous).toBeNull();
  });

  it('is undefined until the read lands, and a Neighbour once it has', () => {
    const { result, rerender } = renderSkip(undefined);
    expect(result.current.next).toBeUndefined();

    rerender({ episode: S01E02 });

    expect(result.current.next?.play).toBeTypeOf('function');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('useEpisodeSkip: the previous episode', () => {
  it('moves sideways to the previous episode’s play path', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.previous?.play());

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/episode/s1e1/play', {
      replace: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is there at the show’s last episode, where next is null', () => {
    const { result } = renderSkip(S02E01);

    expect(result.current.previous?.play).toBeTypeOf('function');
    expect(result.current.next).toBeNull();
  });

  it('is null once the walk back reaches the show’s first episode', () => {
    const { result, rerender } = renderSkip(S01E02);
    expect(result.current.previous?.play).toBeTypeOf('function');

    rerender({ episode: S01E01 });

    expect(result.current.previous).toBeNull();
    expect(result.current.next?.play).toBeTypeOf('function');
  });

  it('is null until the read lands, and a Neighbour once it has', () => {
    const { result, rerender } = renderSkip(undefined);
    expect(result.current.previous).toBeNull();

    rerender({ episode: S01E02 });

    expect(result.current.previous?.play).toBeTypeOf('function');
    expect(navigate).not.toHaveBeenCalled();
  });
});
