import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import type { EpisodeRead, EpisodeRef } from '@/types';
import { makeEpisode } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { useEpisodeSkip, type EpisodeSkipOptions } from './useEpisodeSkip';

/**
 * 86, Episode skip, Phases 2 and 3 (issues #807 and #808).
 *
 * **Episode skip**'s rules: each side is a handler that makes a **Sideways
 * move** to a **Neighbour episode**, or `null` where there is nowhere to go.
 * It writes nothing.
 */

/** The show's first episode, as the read after it names it. */
const FIRST: EpisodeRef = {
  id: 's1e1',
  season: 1,
  number: 1,
  title: null,
  stillPath: null,
};

/** The first episode the show holds. */
const S01E01: EpisodeRead = {
  episode: makeEpisode(1, 1),
  series: { id: 'harbor', title: 'Harbor & Vine' },
  previous: null,
  next: { id: 's1e2', season: 1, number: 2, title: null, stillPath: null },
};

/** The last of season 1, with the first of season 2 after it. */
const S01E02: EpisodeRead = {
  episode: makeEpisode(1, 2),
  series: { id: 'harbor', title: 'Harbor & Vine' },
  previous: FIRST,
  next: { id: 's2e1', season: 2, number: 1, title: null, stillPath: null },
};

/** The last episode the show holds. */
const S02E01: EpisodeRead = {
  episode: makeEpisode(2, 1),
  series: { id: 'harbor', title: 'Harbor & Vine' },
  previous: { id: 's1e2', season: 1, number: 2, title: null, stillPath: null },
  next: null,
};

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

function renderSkip(episode: EpisodeRead | undefined) {
  return renderHook(
    (props: { episode: EpisodeRead | undefined }) =>
      useEpisodeSkip({ episode: props.episode, navigate }),
    { initialProps: { episode } }
  );
}

describe('useEpisodeSkip: the next episode', () => {
  it('moves sideways to the next episode’s play path', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.nextEpisode?.());

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/episode/s2e1/play', {
      replace: true,
    });
  });

  it('makes no request, on arrival or on a press', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.nextEpisode?.());

    expect(navigate).toHaveBeenCalledTimes(1);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is null at the show’s last episode', () => {
    expect(renderSkip(S02E01).result.current.nextEpisode).toBeNull();
  });

  it('is null both ways with no episode read: a movie', () => {
    const { result } = renderSkip(undefined);

    expect(result.current.nextEpisode).toBeNull();
    expect(result.current.previousEpisode).toBeNull();
  });

  it('is null until the read lands, and a handler once it has', () => {
    const { result, rerender } = renderSkip(undefined);
    expect(result.current.nextEpisode).toBeNull();

    rerender({ episode: S01E02 });

    expect(result.current.nextEpisode).toBeTypeOf('function');
    expect(navigate).not.toHaveBeenCalled();
  });
});

describe('useEpisodeSkip: the previous episode', () => {
  it('moves sideways to the previous episode’s play path', () => {
    const { result } = renderSkip(S01E02);

    act(() => result.current.previousEpisode?.());

    expect(navigate).toHaveBeenCalledExactlyOnceWith('/episode/s1e1/play', {
      replace: true,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('is a handler at the show’s last episode, where next is null', () => {
    const { result } = renderSkip(S02E01);

    expect(result.current.previousEpisode).toBeTypeOf('function');
    expect(result.current.nextEpisode).toBeNull();
  });

  it('is null once the walk back reaches the show’s first episode', () => {
    const { result, rerender } = renderSkip(S01E02);
    expect(result.current.previousEpisode).toBeTypeOf('function');

    rerender({ episode: S01E01 });

    expect(result.current.previousEpisode).toBeNull();
    expect(result.current.nextEpisode).toBeTypeOf('function');
  });

  it('is null until the read lands, and a handler once it has', () => {
    const { result, rerender } = renderSkip(undefined);
    expect(result.current.previousEpisode).toBeNull();

    rerender({ episode: S01E02 });

    expect(result.current.previousEpisode).toBeTypeOf('function');
    expect(navigate).not.toHaveBeenCalled();
  });
});
