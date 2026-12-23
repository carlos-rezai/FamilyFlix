import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import type { Playable } from '@/types';
import type { Neighbour } from '../usePlaylistQueue/usePlaylistQueue';
import { useUpNext, type UpNextOptions } from './useUpNext';

/**
 * **Up next**'s rules, over the one **Neighbour** after the title playing: the
 * show's own next episode, or (89, Playlists, issue #843) the **Playlist
 * queue**'s next entry, for a movie too.
 *
 * `next` is `null` when nothing follows, and `undefined` while that isn't known
 * yet: an end of file waits for it. `onLast` is what the end does when nothing
 * follows, `null` for a film opened by itself, which stays at its end.
 */

const S01E01: Playable = { kind: 'episode', id: 's1e1' };
const HEAT: Playable = { kind: 'movie', id: 'heat' };

/** A 30-minute file. */
const DURATION = 1800;

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;
let play: ReturnType<typeof vi.fn<() => void>>;
let onLast: ReturnType<typeof vi.fn<() => void>>;
/** What follows: S01E02 _Low Tide_. */
let lowTide: Neighbour;

beforeEach(() => {
  fetchMock = vi.fn(() => Promise.resolve(okResponse({ value: true })));
  vi.stubGlobal('fetch', fetchMock);
  play = vi.fn<() => void>();
  onLast = vi.fn<() => void>();
  lowTide = {
    code: 'S01E02',
    title: 'Low Tide',
    artPath: null,
    gradientId: 's1e2',
    play,
  };
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderUpNext(over: Partial<UpNextOptions> = {}) {
  return renderHook((props: Partial<UpNextOptions>) =>
    useUpNext({
      playable: S01E01,
      next: lowTide,
      position: 0,
      duration: DURATION,
      ended: false,
      onLast,
      ...over,
      ...props,
    })
  );
}

describe('useUpNext: the card', () => {
  it('stays away until the last 15 seconds', () => {
    const { result } = renderUpNext({ position: DURATION - 16 });

    expect(result.current.showUpNext).toBe(false);
  });

  it.each([
    ['an episode', S01E01],
    ['a movie', HEAT],
  ])('shows what follows %s inside the last 15 seconds', (_, playable) => {
    const { result } = renderUpNext({ playable, position: DURATION - 15 });

    expect(result.current.showUpNext).toBe(true);
    expect(result.current.upNext).toEqual(lowTide);
    expect(result.current.secondsLeft).toBe(15);
  });

  it('counts the time left rounded up', () => {
    const { result } = renderUpNext({ position: DURATION - 0.2 });

    expect(result.current.secondsLeft).toBe(1);
    expect(result.current.showUpNext).toBe(true);
  });

  it.each([
    ['nothing follows', null],
    ['what follows isn’t known yet', undefined],
  ])('never shows when %s', (_, next) => {
    const { result } = renderUpNext({ next, position: DURATION - 5 });

    expect(result.current.showUpNext).toBe(false);
  });

  it('never shows before the file’s length is known', () => {
    const { result } = renderUpNext({ duration: 0, position: 0 });

    expect(result.current.showUpNext).toBe(false);
  });
});

describe('useUpNext: Play now and Cancel', () => {
  it.each([
    ['an episode', S01E01, '/api/episodes/s1e1/watched'],
    ['a movie', HEAT, '/api/movies/heat/watched'],
  ])('Play now marks %s watched and moves on', (_, playable, route) => {
    const { result } = renderUpNext({ playable, position: DURATION - 10 });

    act(() => result.current.playNow());

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(route);
    expect(JSON.parse(String(init?.body))).toEqual({ value: true });
    expect(play).toHaveBeenCalledTimes(1);
  });

  it('Cancel hides the card for this title', () => {
    const { result } = renderUpNext({ position: DURATION - 10 });

    act(() => result.current.cancel());

    expect(result.current.showUpNext).toBe(false);
    expect(result.current.upNext).toBeNull();
  });

  it('holds a Cancel for the title it was pressed on, and no other', () => {
    const { result, rerender } = renderUpNext({ position: DURATION - 10 });
    act(() => result.current.cancel());

    rerender({
      playable: { kind: 'episode', id: 's1e2' },
      next: { ...lowTide, code: 'S01E03' },
    });

    expect(result.current.showUpNext).toBe(true);
    expect(result.current.upNext?.code).toBe('S01E03');
  });
});

describe('useUpNext: the end of the file', () => {
  it('plays what follows when it was not cancelled', () => {
    const { rerender } = renderUpNext();

    rerender({ ended: true });

    expect(play).toHaveBeenCalledTimes(1);
    expect(onLast).not.toHaveBeenCalled();
  });

  it('does what the last title does when nothing follows', () => {
    const { rerender } = renderUpNext({ next: null });

    rerender({ ended: true });

    expect(onLast).toHaveBeenCalledTimes(1);
  });

  it('stays where it is when what follows was cancelled', () => {
    const { result, rerender } = renderUpNext({ position: DURATION - 10 });
    act(() => result.current.cancel());

    rerender({ ended: true });

    expect(play).not.toHaveBeenCalled();
    expect(onLast).not.toHaveBeenCalled();
  });

  it('does nothing for a film opened by itself', () => {
    const { rerender } = renderUpNext({
      playable: HEAT,
      next: null,
      onLast: null,
    });

    expect(() => rerender({ ended: true })).not.toThrow();

    expect(play).not.toHaveBeenCalled();
  });

  it('decides once, at the moment the file ends', () => {
    const { rerender } = renderUpNext();
    rerender({ ended: true });

    rerender({ ended: true, position: DURATION, next: { ...lowTide } });

    expect(play).toHaveBeenCalledTimes(1);
  });

  it('waits until what follows is known, then plays it once', () => {
    const { rerender } = renderUpNext({ next: undefined });
    rerender({ ended: true });
    expect(play).not.toHaveBeenCalled();
    expect(onLast).not.toHaveBeenCalled();

    rerender({ ended: true, next: lowTide });
    rerender({ ended: true, next: { ...lowTide } });

    expect(play).toHaveBeenCalledTimes(1);
    expect(onLast).not.toHaveBeenCalled();
  });

  it('waits until it is known that nothing follows', () => {
    const { rerender } = renderUpNext({ next: undefined });
    rerender({ ended: true });

    rerender({ ended: true, next: null });

    expect(onLast).toHaveBeenCalledTimes(1);
  });

  it('forgets the end it was waiting on when the family seeks back', () => {
    const { rerender } = renderUpNext({ next: undefined });
    rerender({ ended: true });
    rerender({ ended: false, position: 600 });

    rerender({ ended: false, position: 600, next: lowTide });

    expect(play).not.toHaveBeenCalled();
  });
});
