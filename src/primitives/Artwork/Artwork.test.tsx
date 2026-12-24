import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { Artwork } from '@/primitives';
import { gradientFromId } from '@/utils';
import { theme } from '@/styles/theme';

const STOPS = gradientFromId('m1');
const POSTER_URL = '/api/images/northwind-poster.jpg';

interface ArtworkCall {
  url?: string | null;
  poster?: boolean;
  stops?: { g1: string; g2: string };
}

/** Draws one Artwork in a frame and hands back the element it drew. */
function drawArtwork({ url, poster, stops = STOPS }: ArtworkCall = {}) {
  const { container } = render(
    <ThemeProvider theme={theme}>
      <div data-testid="frame">
        <Artwork url={url} poster={poster} g1={stops.g1} g2={stops.g2} />
      </div>
    </ThemeProvider>
  );

  const art = within(container).getByTestId('frame').firstElementChild;
  if (art === null) {
    throw new Error('Artwork drew nothing');
  }
  return art;
}

/** What the browser would actually paint, rather than which class it wore. */
function renderArtwork(url?: string | null, stops = STOPS) {
  return window.getComputedStyle(drawArtwork({ url, stops })).backgroundImage;
}

describe('Artwork', () => {
  it('paints the artwork it is given over the gradient, so a file that fails to load shows the gradient', () => {
    const background = renderArtwork(POSTER_URL);

    expect(background).toContain(POSTER_URL);
    expect(background).toContain('linear-gradient');
    // Background layers paint first-on-top: the url must come before the
    // gradient for the gradient to be what shows through a broken image.
    expect(background.indexOf(POSTER_URL)).toBeLessThan(
      background.indexOf('linear-gradient')
    );
  });

  it('quotes the url, so a name with parentheses still paints', () => {
    // Unquoted, `(` ends `url(` early and the whole declaration is dropped.
    const background = renderArtwork("/api/images/a/Pilot (Part 1)'s.jpg");

    expect(background).toContain('url("/api/images/a/Pilot (Part 1)\'s.jpg")');
  });

  it('paints the gradient alone when there is no artwork', () => {
    const background = renderArtwork(null);

    expect(background).toContain('linear-gradient');
    expect(background).not.toContain('url(');
  });

  it('draws the stops it is given, so each movie keeps its own placeholder', () => {
    // Compared rather than matched against a colour literal: the browser is
    // free to normalise `hsl()` into `rgb()`, and what matters is that two
    // movies do not collapse onto one gradient.
    const northwind = renderArtwork(null, gradientFromId('northwind'));
    const ironclad = renderArtwork(null, gradientFromId('ironclad'));

    expect(northwind).not.toBe(ironclad);
  });

  it('treats an omitted url as the gradient fallback, not as a mistake', () => {
    const background = renderArtwork();

    expect(background).toContain('linear-gradient');
    expect(background).not.toContain('url(');
  });
});

describe('Artwork — the Default poster', () => {
  it('draws the Wordmark on a poster with no artwork', () => {
    drawArtwork({ url: null, poster: true });

    expect(screen.getByText('Family')).toBeTruthy();
    expect(screen.getByText('Flix')).toBeTruthy();
  });

  it('hides that Wordmark from the accessibility tree, so the caller’s name stands alone', () => {
    drawArtwork({ url: null, poster: true });

    expect(screen.getByText('Flix').closest('[aria-hidden="true"]')).not.toBe(
      null
    );
  });

  it('draws no Wordmark on a poster that has artwork', () => {
    drawArtwork({ url: POSTER_URL, poster: true });

    expect(screen.queryByText('Flix')).toBe(null);
    expect(screen.queryByText('Family')).toBe(null);
  });

  it('draws no Wordmark when the caller does not ask for a poster', () => {
    drawArtwork({ url: null });

    expect(screen.queryByText('Flix')).toBe(null);
    expect(screen.queryByText('Family')).toBe(null);
  });
});

/**
 * 77, Instant posters, Phase 2 (issue #731): the **Lazy poster**. In `image`
 * mode with `lazy`, the frame asks for its url only once it nears the viewport
 * (`loading="lazy"`); unset, the `<img>` carries no `loading` attribute. A
 * background layer ignores it, and no `decoding` hint is ever written.
 */
describe('Artwork: the Lazy poster', () => {
  /** Draws one image-mode Artwork in a frame and hands back that frame. */
  function drawImage({
    url = POSTER_URL,
    image = true,
    lazy,
  }: {
    url?: string | null;
    image?: boolean;
    lazy?: boolean;
  }) {
    const { container } = render(
      <ThemeProvider theme={theme}>
        <div data-testid="frame">
          <Artwork
            url={url}
            image={image}
            lazy={lazy}
            poster
            g1={STOPS.g1}
            g2={STOPS.g2}
          />
        </div>
      </ThemeProvider>
    );
    return within(container).getByTestId('frame');
  }

  it('asks for the url lazily when it is lazy', () => {
    const frame = drawImage({ lazy: true });

    const img = frame.querySelector(`img[src="${POSTER_URL}"]`);
    if (img === null) throw new Error('the frame draws no <img>');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.hasAttribute('decoding')).toBe(false);
  });

  it('writes no loading attribute when it is not lazy', () => {
    const frame = drawImage({});

    const img = frame.querySelector(`img[src="${POSTER_URL}"]`);
    if (img === null) throw new Error('the frame draws no <img>');
    expect(img.hasAttribute('loading')).toBe(false);
    expect(img.hasAttribute('decoding')).toBe(false);
  });

  it('leaves the background layer unchanged when it is lazy but not an image', () => {
    const eager = drawImage({ image: false });
    const eagerHtml = eager.innerHTML;
    const eagerBackground = window.getComputedStyle(
      eager.firstElementChild as Element
    ).backgroundImage;

    const lazy = drawImage({ image: false, lazy: true });

    expect(lazy.querySelector('img')).toBeNull();
    expect(lazy.innerHTML).toBe(eagerHtml);
    expect(
      window.getComputedStyle(lazy.firstElementChild as Element).backgroundImage
    ).toBe(eagerBackground);
    expect(eagerBackground).toContain(POSTER_URL);
  });
});

/**
 * Issue #857: in `image` mode the picture's `height: 100%` needs a row of the
 * frame's own height to be a share of. In an automatic one the picture takes
 * its natural height, and is cropped from its top wherever its
 * `object-position` anchors it. jsdom lays nothing out, so what is claimed is
 * the row; the crop itself is measured in a browser.
 */
describe('Artwork: the picture covers its frame', () => {
  it('gives the picture a row of the frame’s own height', () => {
    render(
      <ThemeProvider theme={theme}>
        <div data-testid="frame">
          <Artwork url={POSTER_URL} image g1={STOPS.g1} g2={STOPS.g2} />
        </div>
      </ThemeProvider>
    );
    const art = screen.getByTestId('frame').firstElementChild as Element;

    expect(window.getComputedStyle(art).gridTemplateRows).toBe('100%');
  });
});
