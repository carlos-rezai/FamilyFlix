import { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';

import { useClipPlayback } from './useClipPlayback';
import { stubIntersectionObserver } from '@/test-support/stubIntersectionObserver/stubIntersectionObserver';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { stubWindowHidden } from '@/test-support/stubWindowHidden/stubWindowHidden';

/**
 * 93, Motion, Phase 6 (issue #907): how a **Backdrop clip** plays. Twice, then
 * a **Settled clip**; paused while the window is hidden or less than 15% of
 * the page's first screenful is in view, and a pause is no play. Read through
 * the phase it answers and what it does to the video.
 */

/** The video under the hook. */
function Clip({ marker }: { marker: Element }) {
  const { videoRef, phase, onPlaying, onEnded } = useClipPlayback(marker);
  return (
    <video
      ref={videoRef}
      data-phase={phase}
      onPlaying={onPlaying}
      onEnded={onEnded}
    />
  );
}

/** The smallest page there is: the marker, and the clip once there is one. */
function Page() {
  const [marker, setMarker] = useState<Element | null>(null);
  return (
    <>
      <div ref={setMarker} />
      {marker === null ? null : <Clip marker={marker} />}
    </>
  );
}

function openPage() {
  const { container, unmount } = render(<Page />);
  const video = container.querySelector('video') as HTMLVideoElement;
  return { video, unmount, phase: () => video.dataset.phase };
}

/** The clip has data and plays, whether the browser or the hook started it. */
function starts(video: HTMLVideoElement): void {
  act(() => {
    if (video.paused) void video.play();
  });
  fireEvent.playing(video);
}

/** The clip runs out, as a browser reports it: paused at its end, then ended. */
function runsOut(video: HTMLVideoElement): void {
  act(() => {
    video.currentTime = 10;
    video.pause();
  });
  fireEvent.ended(video);
}

describe('useClipPlayback: two plays', () => {
  stubMediaElement();
  const view = stubIntersectionObserver();
  const appWindow = stubWindowHidden();

  it('waits until the clip is playing, then shows it', () => {
    const { video, phase } = openPage();
    expect(phase()).toBe('waiting');

    starts(video);

    expect(phase()).toBe('shown');
  });

  it('plays it again at its first end, still shown', () => {
    const { video, phase } = openPage();
    starts(video);

    runsOut(video);

    expect(video.paused).toBe(false);
    expect(phase()).toBe('shown');
  });

  it('settles it at its second end, playing nothing', () => {
    const { video, phase } = openPage();
    starts(video);
    runsOut(video);
    fireEvent.playing(video);

    runsOut(video);

    expect(phase()).toBe('settled');
    expect(video.paused).toBe(true);
  });

  it('starts a settled clip again for neither the window nor the scroll', () => {
    const { video, phase } = openPage();
    starts(video);
    runsOut(video);
    runsOut(video);

    appWindow.hide();
    appWindow.show();
    expect(video.paused).toBe(true);
    view.inView(0);
    view.inView(1);
    expect(video.paused).toBe(true);

    expect(phase()).toBe('settled');
  });
});

describe('useClipPlayback: paused unseen', () => {
  stubMediaElement();
  const view = stubIntersectionObserver();
  const appWindow = stubWindowHidden();

  const WAYS = [
    ['the window is hidden', appWindow.hide, appWindow.show],
    [
      'the first screenful is scrolled away',
      () => view.inView(0.1),
      () => view.inView(1),
    ],
  ] as const;

  it.each(WAYS)(
    'pauses while %s, and goes on from the same frame',
    (_, leave, comeBack) => {
      const { video, phase } = openPage();
      starts(video);
      video.currentTime = 4;

      leave();
      expect(video.paused).toBe(true);
      expect(video.currentTime).toBe(4);
      expect(phase()).toBe('shown');

      comeBack();
      expect(video.paused).toBe(false);
      expect(video.currentTime).toBe(4);
      expect(phase()).toBe('shown');
    }
  );

  it('plays on with 15% of the first screenful in view, and not with less', () => {
    const { video } = openPage();
    starts(video);

    view.inView(0.15);
    expect(video.paused).toBe(false);
    view.inView(0.14);
    expect(video.paused).toBe(true);
    view.inView(0.15);
    expect(video.paused).toBe(false);
  });

  it('stays paused until both the window and the first screenful are seen', () => {
    const { video } = openPage();
    starts(video);
    appWindow.hide();
    view.inView(0);

    appWindow.show();
    expect(video.paused).toBe(true);
    view.inView(1);
    expect(video.paused).toBe(false);

    appWindow.hide();
    view.inView(0);
    view.inView(1);
    expect(video.paused).toBe(true);
    appWindow.show();
    expect(video.paused).toBe(false);
  });

  it.each(WAYS)('counts no play for a pause while %s', (_, leave, comeBack) => {
    const { video, phase } = openPage();
    starts(video);
    const lookAway = () => {
      leave();
      comeBack();
      fireEvent.playing(video);
    };
    lookAway();
    lookAway();

    runsOut(video);
    expect(video.paused).toBe(false);
    expect(phase()).toBe('shown');
    lookAway();
    expect(phase()).toBe('shown');

    runsOut(video);
    expect(phase()).toBe('settled');
  });

  it.each(WAYS)(
    'holds a clip that comes due while %s, and starts it once seen',
    (_, leave, comeBack) => {
      leave();
      const { video, phase } = openPage();
      expect(video.paused).toBe(true);
      // A `playing` already on its way when the clip was held shows nothing.
      fireEvent.playing(video);
      expect(phase()).toBe('waiting');
      expect(video.paused).toBe(true);

      comeBack();
      expect(video.paused).toBe(false);
      fireEvent.playing(video);
      expect(phase()).toBe('shown');
    }
  );

  it('watches nothing and starts nothing once the page is left', () => {
    const { video, unmount } = openPage();
    starts(video);
    expect(view.watched()).toHaveLength(1);
    appWindow.hide();

    unmount();
    appWindow.show();

    expect(view.watched()).toEqual([]);
    expect(video.paused).toBe(true);
  });
});

describe('useClipPlayback: a refused play', () => {
  stubMediaElement({ autoplay: 'refused' });
  const view = stubIntersectionObserver();

  it('raises nothing and shows nothing', async () => {
    const rejections: unknown[] = [];
    const onRejection = (reason: unknown) => rejections.push(reason);
    process.on('unhandledRejection', onRejection);

    view.inView(0);
    const { video, phase } = openPage();
    view.inView(1);
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

    process.off('unhandledRejection', onRejection);
    expect(rejections).toEqual([]);
    expect(video.paused).toBe(true);
    expect(phase()).toBe('waiting');
  });
});
