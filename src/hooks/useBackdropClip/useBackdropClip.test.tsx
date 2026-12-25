import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ReactNode } from 'react';
import { renderHook } from '@testing-library/react';

import { useBackdropClip } from './useBackdropClip';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';

/**
 * 92, Moving backdrop, Phase 2 (issue #892): which **Backdrop clip** a page
 * draws now. `null` while the switch is off or unread, under reduced motion,
 * and for the page's first 1.5 seconds; the clip's url after.
 *
 * Every answer the hook gave is kept, not only the last: one render with the
 * url in it is one request made.
 */

const CLIP = '/api/images/solo/backdrop.clip.mp4';
const OTHER = '/api/images/heat/backdrop.clip.mp4';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function openPage(movingBackdrop: boolean | null, clipUrl: string | null) {
  const answers: Array<string | null> = [];
  let held = movingBackdrop;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <DisplayPreferenceContext.Provider
      value={makeDisplayPreferenceApi({ movingBackdrop: held })}
    >
      {children}
    </DisplayPreferenceContext.Provider>
  );
  const { result, rerender, unmount } = renderHook(
    ({ url }: { url: string | null }) => {
      const answer = useBackdropClip(url);
      answers.push(answer);
      return answer;
    },
    { wrapper, initialProps: { url: clipUrl } }
  );
  let url = clipUrl;
  return {
    result,
    answers,
    unmount,
    turn(on: boolean) {
      held = on;
      rerender({ url });
    },
    show(next: string | null) {
      url = next;
      rerender({ url });
    },
  };
}

describe('useBackdropClip', () => {
  it('answers null for the first 1.5 seconds, then the clip', async () => {
    const page = openPage(true, CLIP);

    await advanceClock(1499);
    expect(page.answers.every((answer) => answer === null)).toBe(true);

    await advanceClock(1);
    expect(page.result.current).toBe(CLIP);
  });

  it.each([
    ['off', false],
    ['unread', null],
  ])('never answers the clip while the switch is %s', async (_, on) => {
    const page = openPage(on, CLIP);

    await advanceClock(10_000);

    expect(page.answers).not.toContain(CLIP);
  });

  it('never answers the clip under reduced motion, whatever the switch says', async () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
      }))
    );
    const page = openPage(true, CLIP);

    await advanceClock(10_000);

    expect(page.answers).not.toContain(CLIP);
  });

  it('never answers the clip for a page left before the 1.5 seconds', async () => {
    const page = openPage(true, CLIP);

    await advanceClock(1000);
    page.unmount();
    await advanceClock(10_000);

    expect(page.answers).not.toContain(CLIP);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits the 1.5 seconds again for another title’s clip', async () => {
    const page = openPage(true, CLIP);
    await advanceClock(1500);

    page.show(OTHER);
    await advanceClock(1499);
    expect(page.answers).not.toContain(OTHER);

    await advanceClock(1);
    expect(page.result.current).toBe(OTHER);
  });

  it('keeps the clip when the page draws again', async () => {
    const page = openPage(true, CLIP);
    await advanceClock(1500);
    const before = page.answers.length;

    page.show(CLIP);
    await advanceClock(0);

    expect(page.answers.slice(before).every((answer) => answer === CLIP)).toBe(
      true
    );
  });

  it('answers null at once when the switch goes off', async () => {
    const page = openPage(true, CLIP);
    await advanceClock(1500);
    expect(page.result.current).toBe(CLIP);

    page.turn(false);

    expect(page.result.current).toBeNull();
  });

  it('answers null for a title with no clip', async () => {
    const page = openPage(true, null);

    await advanceClock(10_000);

    expect(page.result.current).toBeNull();
  });
});
