import { act, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/** The picture in `container`, if it points exactly at `stream`. */
function pointedAt(container: HTMLElement, stream: string): HTMLVideoElement {
  const video = container.querySelector('video');
  const src = video?.getAttribute('src') ?? null;
  if (video === null || src !== stream) {
    throw new Error(`no picture on ${stream}: ${src ?? 'none'}`);
  }
  return video;
}

/** Lets whatever is in flight land: a macrotask drains the whole chain. */
export async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** The player's picture once it points at `stream`, however it got there. */
export function pictureOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  return waitFor(() => pointedAt(container, stream));
}

/**
 * The player's picture once it points at `stream` and is running, and the
 * screen has heard it.
 *
 * The element runs before the screen has: a move made in between would be where
 * the film started playing, and nothing to write.
 */
export async function runningOn(
  container: HTMLElement,
  stream: string
): Promise<HTMLVideoElement> {
  const video = await waitFor(() => {
    const found = pointedAt(container, stream);
    expect(found.paused).toBe(false);
    return found;
  });
  await settle();
  return video;
}

/** The film reaching `seconds`, as the element reports it. */
export function moveTo(video: HTMLVideoElement, seconds: number): void {
  video.currentTime = seconds;
  act(() => {
    video.dispatchEvent(new Event('timeupdate'));
  });
}
