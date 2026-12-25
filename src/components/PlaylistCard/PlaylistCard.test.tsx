import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { PlaylistCard } from './PlaylistCard';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { paintedBackgrounds } from '@/test-support/paintedBackgrounds/paintedBackgrounds';

/**
 * 89, Playlists, Phase 2 (issue #837): `mol.PlaylistCard`'s name and count.
 * The whole card is one control, named _Playlist “{name}”, {meta}_. Issue
 * #840: its **Poster collage** and the **Playlist tag**. Issue #846: the tag's
 * loop mark. Issue #849: in the tab's edit mode the card holds a _Delete_ and
 * opens nothing.
 */

const HEAT = {
  posterUrl: '/api/images/heat/poster.jpg',
  g1: 'rgb(1, 1, 1)',
  g2: 'rgb(2, 2, 2)',
};
const RONIN = { posterUrl: null, g1: 'rgb(3, 3, 3)', g2: 'rgb(4, 4, 4)' };

function renderCard(
  onOpen: () => void = () => undefined,
  collage: Array<{ posterUrl: string | null; g1: string; g2: string }> = [],
  loop = false
) {
  return render(
    <ThemeProvider theme={theme}>
      <PlaylistCard
        playlist={{ name: 'Friday', meta: '3 titles', loop, collage }}
        onOpen={onOpen}
      />
    </ThemeProvider>
  );
}

const card = () =>
  screen.getByRole('button', { name: 'Playlist “Friday”, 3 titles' });

describe('PlaylistCard', () => {
  it('draws the playlist’s name over its meta line', () => {
    renderCard();

    expect(screen.getByText('Friday')).toBeDefined();
    expect(screen.getByText('3 titles')).toBeDefined();
  });

  it('draws its titles’ collage: a poster, or the gradient of one without', () => {
    renderCard(undefined, [HEAT, RONIN]);

    expect(card().querySelector(`img[src="${HEAT.posterUrl}"]`)).not.toBeNull();
    expect(paintedBackgrounds(card()).join('\n')).toMatch(
      /linear-gradient\([^,]*, rgb\(3, 3, 3\)/
    );
  });

  // Issue #852: the Continue card draws the same collage and is never lazy.
  it('loads its collage lazily, as a card in a grid does', () => {
    renderCard(undefined, [HEAT]);

    expect(card().querySelector('img')?.getAttribute('loading')).toBe('lazy');
  });

  it.each([
    ['with titles', [HEAT]],
    ['with none', []],
  ])('carries the Playlist tag %s', (_, collage) => {
    renderCard(undefined, collage);

    expect(within(card()).getByText(/^playlist$/i)).toBeDefined();
  });

  it.each([
    ['with titles', [HEAT]],
    ['with none', []],
  ])('carries the loop mark only while it loops, %s', (_, collage) => {
    const marks = () =>
      within(card())
        .getByText(/^playlist$/i)
        .parentElement?.querySelectorAll('svg').length;
    const { unmount } = renderCard(undefined, collage, false);
    expect(marks()).toBe(1);
    unmount();

    renderCard(undefined, collage, true);

    expect(marks()).toBe(2);
  });

  it('opens on a press', async () => {
    const onOpen = vi.fn();
    renderCard(onOpen);

    await userEvent.click(card());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it.each(['{Enter}', ' '])('opens from the keyboard on "%s"', async (key) => {
    const onOpen = vi.fn();
    renderCard(onOpen);
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(card());
    await user.keyboard(key);

    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});

/** Issue #901: the **Card** vocabulary, the collage as its art. */
describe('PlaylistCard: hover, press and keyboard focus', () => {
  const c = theme.colors;

  /** The 2:3 frame, the card's one child. */
  function tile(): Element {
    const first = card().firstElementChild;
    if (first === null) throw new Error('the card has no frame');
    return first;
  }

  /** What inside the frame zooms while the card is in `within`. */
  function zoomed(within: StyleState['within']): Element[] {
    return Array.from(tile().querySelectorAll('*')).filter(
      (element) =>
        resolvedStyle(element, { within }).transform === 'scale(1.07)'
    );
  }

  const RAISED = normCss(
    `0 24px 48px -12px rgba(0,0,0,.75), 0 0 0 1px ${c.accentLine}`
  );

  it('rests the frame on the Card shadow, easing at durHover on easeOut', () => {
    renderCard();

    const resting = resolvedStyle(tile());
    expect(resting['box-shadow']).toBe(normCss('0 6px 20px rgba(0,0,0,.35)'));
    expect(resting.transition).toContain(
      normCss(`transform ${theme.motion.durHover} ${theme.motion.easeOut}`)
    );
  });

  it.each([
    ['the pointer is anywhere on the card', { hover: true }],
    ['the keyboard is on it', { focusVisible: true }],
  ])(
    'grows the frame, shines, rings it and zooms its collage whole while %s',
    (_, state) => {
      renderCard(undefined, [HEAT, HEAT]);

      const within = { element: card(), ...state };
      const raised = resolvedStyle(tile(), { within });
      expect(raised.transform).toBe('scale(1.035)');
      expect(raised['box-shadow']).toBe(RAISED);
      expect(resolvedStyle(tile(), { within, pseudo: 'after' }).opacity).toBe(
        '1'
      );
      expect(resolvedStyle(card(), state)['z-index']).toBe('2');
      const art = zoomed(within);
      expect(art).toHaveLength(1);
      expect(art[0].querySelectorAll('img')).toHaveLength(2);
    }
  );

  it('sinks the frame to scale(.985) on press, in durInstant', () => {
    renderCard();

    const press = resolvedStyle(tile(), {
      within: { element: card(), hover: true, active: true },
    });
    expect(press.transform).toBe('scale(.985)');
    expect(press['transition-duration']).toBe(theme.motion.durInstant);
  });
});

describe('PlaylistCard: the edit mode', () => {
  function renderEditing(editing = true) {
    const onOpen = vi.fn();
    const onRemove = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <PlaylistCard
          playlist={{
            name: 'Friday',
            meta: '3 titles',
            loop: false,
            collage: [HEAT],
          }}
          onOpen={onOpen}
          editing={editing}
          onRemove={onRemove}
        />
      </ThemeProvider>
    );
    return { onOpen, onRemove };
  }

  const del = () => screen.getByRole('button', { name: 'Delete “Friday”' });

  it('has no Delete out of it', () => {
    renderEditing(false);

    expect(screen.queryByRole('button', { name: /^Delete/ })).toBeNull();
    expect(card()).toBeDefined();
  });

  it('holds a Delete named by its playlist, its only control', () => {
    renderEditing();

    expect(screen.getAllByRole('button')).toEqual([del()]);
    expect(del().getAttribute('title')).toBe('Delete playlist');
    expect(screen.getByText('Friday')).toBeDefined();
    expect(screen.getByText('3 titles')).toBeDefined();
  });

  it('stands still on its resting shadow while Delete answers', () => {
    // Out of the edit mode the same card grows.
    const { unmount } = renderCard();
    const opening = card();
    expect(
      resolvedStyle(opening.firstElementChild as Element, {
        within: { element: opening, hover: true },
      }).transform
    ).toBe('scale(1.035)');
    unmount();

    renderEditing();
    const tile = del().parentElement;
    const root = tile?.parentElement;
    if (!tile || !root) throw new Error('the card has no frame');

    const within = { element: root, hover: true, active: true };
    for (const state of [{ within }, { within, hover: true }]) {
      const still = resolvedStyle(tile, state);
      expect([undefined, 'none']).toContain(still.transform);
      expect(still['box-shadow']).toBe(normCss('0 6px 20px rgba(0,0,0,.35)'));
      expect([undefined, '0']).toContain(
        resolvedStyle(tile, { ...state, pseudo: 'after' }).opacity
      );
    }
    for (const element of tile.querySelectorAll('*')) {
      expect(resolvedStyle(element, { within }).transform).not.toBe(
        'scale(1.07)'
      );
    }
    expect(resolvedStyle(del(), { within, hover: true }).background).toBe(
      normCss(theme.colors.danger)
    );
  });

  it('raises onRemove from Delete, and opens nothing from it or the card', async () => {
    const { onOpen, onRemove } = renderEditing();

    fireEvent.click(screen.getByText('Friday'));
    expect(onRemove).not.toHaveBeenCalled();
    await userEvent.click(del());

    expect(onRemove).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it.each(['{Enter}', ' '])(
    'is reached by Tab, and pressed on "%s"',
    async (key) => {
      const { onOpen, onRemove } = renderEditing();
      const user = userEvent.setup();

      await user.tab();
      expect(document.activeElement).toBe(del());
      await user.keyboard(key);

      expect(onRemove).toHaveBeenCalledTimes(1);
      expect(onOpen).not.toHaveBeenCalled();
    }
  );

  it('ignores a repeated Enter on Delete, so a held key asks of one playlist', () => {
    renderEditing();

    // The browser makes the button's click of a keydown nobody prevented, and
    // `fireEvent` answers whether it was left alone.
    expect(fireEvent.keyDown(del(), { key: 'Enter' })).toBe(true);
    expect(fireEvent.keyDown(del(), { key: 'Enter', repeat: true })).toBe(
      false
    );
  });
});
