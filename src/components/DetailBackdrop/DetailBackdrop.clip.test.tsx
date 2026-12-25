import { describe, it, expect } from 'vitest';
import { act, fireEvent, render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { DetailBackdrop } from '@/components';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { stubIntersectionObserver } from '@/test-support/stubIntersectionObserver/stubIntersectionObserver';
import { stubMediaElement } from '@/test-support/stubMediaElement/stubMediaElement';
import { stubWindowHidden } from '@/test-support/stubWindowHidden/stubWindowHidden';

/**
 * 92, Moving backdrop, Phase 2 (issue #892): the clip layer. With a `clipUrl`
 * the **Detail backdrop** draws the **Backdrop clip** between the art and the
 * **Backdrop veil**: a muted, uncontrolled video, unseen until it is `playing`,
 * so a clip that will not play is never seen. The still stays under it
 * throughout.
 *
 * 93, Motion, Phase 6 (issue #907): no loop. The **Clip reveal**, two plays,
 * then a **Settled clip**; a marker beside the pinned layer says when the
 * page's first screenful is in view.
 */

const BACKDROP_URL = '/api/images/solo/backdrop.jpg';
const CLIP_URL = '/api/images/solo/backdrop.clip.mp4';

function drawWith(clipUrl?: string | null, url: string | null = BACKDROP_URL) {
  const page = (clip: string | null | undefined) => (
    <ThemeProvider theme={theme}>
      <DetailBackdrop url={url} g1="#111111" g2="#222222" clipUrl={clip} />
    </ThemeProvider>
  );
  const { container, rerender, unmount } = render(page(clipUrl));
  return {
    container,
    unmount,
    redraw: (clip: string | null) => rerender(page(clip)),
  };
}

function clipIn(container: HTMLElement): HTMLVideoElement {
  const video = container.querySelector('video');
  if (video === null) {
    throw new Error('DetailBackdrop drew no clip');
  }
  return video;
}

/** The layer painting a background that holds `part`. */
function layerPainting(container: HTMLElement, part: string): Element {
  const layer = Array.from(container.querySelectorAll('*')).find((el) => {
    const { background, backgroundImage } = window.getComputedStyle(el);
    return `${background} ${backgroundImage}`.includes(part);
  });
  if (layer === undefined) {
    throw new Error(`no layer paints ${part}`);
  }
  return layer;
}

const art = (container: HTMLElement) => layerPainting(container, '155deg');
const veil = (container: HTMLElement) => layerPainting(container, '180deg');
const opacity = (el: Element) => window.getComputedStyle(el).opacity;

/** The clip has data and plays, whether the browser or the page started it. */
function starts(clip: HTMLVideoElement): void {
  act(() => {
    if (clip.paused) void clip.play();
  });
  fireEvent.playing(clip);
}

/** The clip runs out, as a browser reports it: paused at its end, then ended. */
function runsOut(clip: HTMLVideoElement): void {
  act(() => {
    clip.currentTime = 10;
    clip.pause();
  });
  fireEvent.ended(clip);
}

describe('DetailBackdrop: the clip layer', () => {
  stubMediaElement();
  stubIntersectionObserver();

  it.each([undefined, null])('draws no video for a clipUrl of %s', (none) => {
    const { container } = drawWith(none);

    expect(container.querySelector('video')).toBeNull();
  });

  it('plays the clip by itself, muted and inline, with no loop', () => {
    const clip = clipIn(drawWith(CLIP_URL).container);

    expect(clip.getAttribute('src')).toBe(CLIP_URL);
    expect(clip.muted).toBe(true);
    expect(clip.loop).toBe(false);
    expect(clip.autoplay).toBe(true);
    expect(clip.hasAttribute('playsinline')).toBe(true);
  });

  it('has no controls and cannot be focused', () => {
    const clip = clipIn(drawWith(CLIP_URL).container);

    expect(clip.controls).toBe(false);
    clip.focus();
    expect(document.activeElement).not.toBe(clip);
  });

  it('lies inside the aria-hidden root, between the art and the veil, covering both', () => {
    const { container } = drawWith(CLIP_URL);
    const clip = clipIn(container);

    expect(clip.closest('[aria-hidden="true"]')).toBe(
      container.firstElementChild
    );
    expect(comesBefore(art(container), clip)).toBe(true);
    expect(comesBefore(clip, veil(container))).toBe(true);
    const style = window.getComputedStyle(clip);
    expect(style.position).toBe('absolute');
    expect(style.objectFit).toBe('cover');
  });

  it('leaves the veil as it is with no clip', () => {
    const still = window.getComputedStyle(veil(drawWith(null).container));
    const moving = window.getComputedStyle(veil(drawWith(CLIP_URL).container));

    expect(moving.background).toBe(still.background);
    expect(moving.opacity).toBe(still.opacity);
  });

  it('is unseen until it is playing, then takes the Clip reveal over the still', () => {
    const { container } = drawWith(CLIP_URL);
    const clip = clipIn(container);

    expect(opacity(clip)).toBe('0');
    fireEvent.loadedData(clip);
    fireEvent.canPlay(clip);
    expect(opacity(clip)).toBe('0');

    fireEvent.playing(clip);

    expect(opacity(clip)).toBe('1');
    const { transition } = resolvedStyle(clip);
    expect(transition).toContain(theme.motion.durReveal);
    expect(transition).toContain(normCss(theme.motion.easeOut));
    expect(window.getComputedStyle(art(container)).backgroundImage).toContain(
      BACKDROP_URL
    );
  });

  it('stays unseen on an error, over the still', () => {
    const { container } = drawWith(CLIP_URL);

    fireEvent.error(clipIn(container));

    const clip = container.querySelector('video');
    expect(clip === null || opacity(clip) === '0').toBe(true);
    expect(window.getComputedStyle(art(container)).backgroundImage).toContain(
      BACKDROP_URL
    );
  });

  it('is unseen again when another clip takes its place', () => {
    const { container, redraw } = drawWith(CLIP_URL);
    fireEvent.playing(clipIn(container));

    redraw('/api/images/heat/backdrop.clip.mp4');

    expect(opacity(clipIn(container))).toBe('0');
  });

  it('plays over the Gradient fallback when there is no backdrop', () => {
    const { container } = drawWith(CLIP_URL, null);
    const clip = clipIn(container);

    fireEvent.playing(clip);

    expect(opacity(clip)).toBe('1');
    const image = window.getComputedStyle(art(container)).backgroundImage;
    expect(image).toContain('linear-gradient');
    expect(image).not.toContain('url(');
  });
});

describe('DetailBackdrop: the clip settles', () => {
  stubMediaElement();
  const view = stubIntersectionObserver();
  const appWindow = stubWindowHidden();

  it('plays twice, then fades out over 1.6 seconds to the still', () => {
    const { container } = drawWith(CLIP_URL);
    const clip = clipIn(container);
    starts(clip);

    runsOut(clip);
    expect(clip.paused).toBe(false);
    expect(opacity(clip)).toBe('1');

    runsOut(clip);
    expect(clip.paused).toBe(true);
    expect(opacity(clip)).toBe('0');
    const { transition } = resolvedStyle(clip);
    expect(transition).toMatch(/1\.6s|1600ms/);
    expect(transition).toContain(normCss(theme.motion.easeInOut));
    expect(window.getComputedStyle(art(container)).backgroundImage).toContain(
      BACKDROP_URL
    );
  });

  it.each([
    ['the window is hidden', appWindow.hide, appWindow.show],
    ['the page is scrolled down', () => view.inView(0.1), () => view.inView(1)],
  ])(
    'holds a clip that comes due while %s, undrawn, its own autoplay called off',
    (_, leave, comeBack) => {
      // A browser drops an element's autoplay once anything pauses it. `pause`
      // does not bubble, so it is caught on its way down.
      const paused = new Set<EventTarget | null>();
      const note = (event: Event) => paused.add(event.target);
      document.addEventListener('pause', note, true);
      leave();
      const clip = clipIn(drawWith(CLIP_URL).container);
      document.removeEventListener('pause', note, true);

      expect(clip.autoplay && !paused.has(clip)).toBe(false);
      expect(clip.paused).toBe(true);
      expect(opacity(clip)).toBe('0');

      comeBack();
      expect(clip.paused).toBe(false);
      expect(opacity(clip)).toBe('0');
      fireEvent.playing(clip);
      expect(opacity(clip)).toBe('1');
    }
  );

  it('starts another title’s clip from nothing, with two plays of its own', () => {
    const { container, redraw } = drawWith(CLIP_URL);
    starts(clipIn(container));
    runsOut(clipIn(container));

    redraw('/api/images/heat/backdrop.clip.mp4');
    const heat = clipIn(container);
    expect(opacity(heat)).toBe('0');

    starts(heat);
    expect(opacity(heat)).toBe('1');
    runsOut(heat);
    expect(heat.paused).toBe(false);
    view.inView(0);
    expect(heat.paused).toBe(true);
    view.inView(1);
    runsOut(heat);
    expect(opacity(heat)).toBe('0');
    expect(heat.paused).toBe(true);
  });

  it('plays a settled clip twice again on a new visit', () => {
    const first = drawWith(CLIP_URL);
    starts(clipIn(first.container));
    runsOut(clipIn(first.container));
    runsOut(clipIn(first.container));
    first.unmount();

    const clip = clipIn(drawWith(CLIP_URL).container);
    starts(clip);
    expect(opacity(clip)).toBe('1');
    runsOut(clip);
    expect(clip.paused).toBe(false);
  });
});

describe('DetailBackdrop: the marker', () => {
  stubMediaElement();
  const view = stubIntersectionObserver();

  it('is drawn beside the pinned layer, and only with a clip', () => {
    const { container, redraw } = drawWith(CLIP_URL);
    const layer = clipIn(container).closest('[aria-hidden="true"]');
    expect(view.watched()).toHaveLength(1);
    const [marker] = view.watched();
    expect(layer?.contains(marker)).toBe(false);
    expect(marker.parentElement).toBe(layer?.parentElement);

    redraw(null);

    expect(view.watched()).toEqual([]);
    expect(container.contains(marker)).toBe(false);
    expect(container.children).toHaveLength(1);
  });

  it('is the page’s first screenful, taking no space and no press, and unannounced', () => {
    drawWith(CLIP_URL);
    expect(view.watched()).toHaveLength(1);
    const [marker] = view.watched();

    expect(marker.getAttribute('aria-hidden')).toBe('true');
    const style = window.getComputedStyle(marker);
    expect(style.position).toBe('absolute');
    expect(style.top).toBe('0px');
    expect(style.height).toBe('100vh');
    expect(style.pointerEvents).toBe('none');
  });
});
