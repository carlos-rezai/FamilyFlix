import { describe, it, expect } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { DetailBackdrop } from '@/components';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';

/**
 * 92, Moving backdrop, Phase 2 (issue #892): the clip layer. With a `clipUrl`
 * the **Detail backdrop** draws the **Backdrop clip** between the art and the
 * **Backdrop veil**: a muted, looping, uncontrolled video, unseen until it is
 * `playing`, so a clip that will not play is never seen. The still stays under
 * it throughout.
 */

const BACKDROP_URL = '/api/images/solo/backdrop.jpg';
const CLIP_URL = '/api/images/solo/backdrop.clip.mp4';

function drawWith(clipUrl?: string | null, url: string | null = BACKDROP_URL) {
  const page = (clip: string | null | undefined) => (
    <ThemeProvider theme={theme}>
      <DetailBackdrop url={url} g1="#111111" g2="#222222" clipUrl={clip} />
    </ThemeProvider>
  );
  const { container, rerender } = render(page(clipUrl));
  return { container, redraw: (clip: string | null) => rerender(page(clip)) };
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

describe('DetailBackdrop: the clip layer', () => {
  it.each([undefined, null])('draws no video for a clipUrl of %s', (none) => {
    const { container } = drawWith(none);

    expect(container.querySelector('video')).toBeNull();
  });

  it('plays the clip by itself, muted, inline and looping', () => {
    const clip = clipIn(drawWith(CLIP_URL).container);

    expect(clip.getAttribute('src')).toBe(CLIP_URL);
    expect(clip.muted).toBe(true);
    expect(clip.loop).toBe(true);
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

  it('is unseen until it is playing, then fades in slowly over the still', () => {
    const { container } = drawWith(CLIP_URL);
    const clip = clipIn(container);

    expect(opacity(clip)).toBe('0');
    fireEvent.loadedData(clip);
    fireEvent.canPlay(clip);
    expect(opacity(clip)).toBe('0');

    fireEvent.playing(clip);

    expect(opacity(clip)).toBe('1');
    const { transition, animation } = window.getComputedStyle(clip);
    expect(`${transition} ${animation}`).toContain(theme.motion.durSlow);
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
