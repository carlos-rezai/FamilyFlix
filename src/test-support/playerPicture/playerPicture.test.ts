import { describe, it, expect, afterEach, vi } from 'vitest';

import { stubMediaElement } from '../stubMediaElement/stubMediaElement';
import { moveTo, pictureOn, runningOn, settle } from './playerPicture';

const STREAM = '/api/movies/m1/stream';

afterEach(() => {
  document.body.innerHTML = '';
});

/** A picture on `src` in the document. */
function addPicture(src: string): HTMLVideoElement {
  const video = document.createElement('video');
  video.setAttribute('src', src);
  document.body.append(video);
  return video;
}

describe('pictureOn', () => {
  stubMediaElement();

  it('waits for the picture to arrive, running or not', async () => {
    const found = pictureOn(document.body, STREAM);
    const video = addPicture(STREAM);

    expect(await found).toBe(video);
    expect(video.paused).toBe(true);
  });

  it('waits for a picture on another stream to be pointed at this one', async () => {
    const video = addPicture('/api/movies/m2/stream');
    const landed = vi.fn();
    const found = pictureOn(document.body, STREAM).then(landed);
    await settle();
    expect(landed).not.toHaveBeenCalled();

    video.setAttribute('src', STREAM);
    await found;

    expect(landed).toHaveBeenCalledWith(video);
  });
});

describe('runningOn', () => {
  stubMediaElement();

  it('waits for the picture to run', async () => {
    const video = addPicture(STREAM);
    const landed = vi.fn();
    const found = runningOn(document.body, STREAM).then(landed);
    await settle();
    expect(landed).not.toHaveBeenCalled();

    await video.play();
    await found;

    expect(landed).toHaveBeenCalledWith(video);
  });

  it('answers only once what heard it has had its say', async () => {
    const video = addPicture(STREAM);
    let heard = false;
    video.addEventListener('play', () => {
      setTimeout(() => {
        heard = true;
      }, 0);
    });
    await video.play();

    await runningOn(document.body, STREAM);

    expect(heard).toBe(true);
  });
});

describe('moveTo', () => {
  stubMediaElement();

  it('puts the picture at the second, and says so', () => {
    const video = addPicture(STREAM);
    const seen: number[] = [];
    video.addEventListener('timeupdate', () => seen.push(video.currentTime));

    moveTo(video, 600);

    expect(seen).toEqual([600]);
  });
});
