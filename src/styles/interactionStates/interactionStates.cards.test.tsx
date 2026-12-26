import { describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import styled, { ThemeProvider } from 'styled-components';

import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { shippingSourcesMatching } from '@/test-support/shippingSources/shippingSources';
import { theme } from '@/styles/theme';

import { cardArt, cardFrame, cardRoot } from './interactionStates';

/**
 * 93, Motion, Phase 3 (issue #901): the **Card** vocabulary's three fragments,
 * the numbers `docs/handoff/tokens.css` draws under `.ff-card`. The root is what
 * is pointed at; the frame and the art answer it.
 */

const REST = normCss('0 6px 20px rgba(0,0,0,.35)');
const RAISED = normCss(
  `0 24px 48px -12px rgba(0,0,0,.75), 0 0 0 1px ${theme.colors.accentLine}`
);

type RootState = Pick<
  StyleState,
  'hover' | 'active' | 'focus' | 'focusVisible'
>;
type Device = Pick<StyleState, 'touch' | 'reducedMotion'>;

/** A card on the fragments, read with its root in `state` on `device`. */
function read(state: RootState = {}, device: Device = {}) {
  cleanup();
  const Root = styled.div`
    ${cardRoot}
  `;
  const Frame = styled.div`
    ${cardFrame(Root)}
  `;
  const Art = styled.div`
    ${cardArt(Root)}
  `;
  render(
    <ThemeProvider theme={theme}>
      <Root data-testid="root">
        <Frame data-testid="frame">
          <Art data-testid="art" />
        </Frame>
      </Root>
    </ThemeProvider>
  );
  const root = screen.getByTestId('root');
  const within = { element: root, ...state };
  return {
    root: resolvedStyle(root, { ...state, ...device }),
    frame: resolvedStyle(screen.getByTestId('frame'), { within, ...device }),
    sheen: resolvedStyle(screen.getByTestId('frame'), {
      within,
      pseudo: 'after',
      ...device,
    }),
    art: resolvedStyle(screen.getByTestId('art'), { within, ...device }),
  };
}

/** Neither grown, zoomed nor sunk: no transform, or one that changes nothing. */
const STILL = [undefined, 'none', 'scale(1)'];

describe('the Card fragments', () => {
  it('rest on the 0 6px 20px shadow, unmoved, with no sheen', () => {
    const { root, frame, sheen, art } = read();

    expect(frame['box-shadow']).toBe(REST);
    expect(STILL).toContain(frame.transform);
    expect(STILL).toContain(art.transform);
    expect(sheen.opacity).toBe('0');
    expect(root['z-index']).toBe('0');
  });

  // A `z-index` or a transform that comes and goes with the pointer lays the
  // whole grid out again: 50ms a card in a grid of 500 (issue #908).
  it.each([
    ['a mouse', {}],
    ['reduced motion', { reducedMotion: true }],
  ])(
    'only change the values of what the hover moves, under %s',
    (_, device) => {
      const rest = read({}, device);
      const hovered = read({ hover: true }, device);

      for (const { root, frame } of [rest, hovered]) {
        expect(root['z-index']).toMatch(/^\d+$/);
        expect(frame.transform).toMatch(/^scale\(/);
      }
    }
  );

  it('ease the frame and the sheen at durHover and the art at 600ms, on easeOut', () => {
    const { frame, sheen, art } = read();
    const { durHover, easeOut } = theme.motion;

    expect(frame.transition).toContain(
      normCss(`transform ${durHover} ${easeOut}`)
    );
    expect(frame.transition).toContain(
      normCss(`box-shadow ${durHover} ${easeOut}`)
    );
    expect(sheen.transition).toContain(
      normCss(`opacity ${durHover} ${easeOut}`)
    );
    expect(art.transition).toContain(normCss(`transform 600ms ${easeOut}`));
  });

  it.each([
    ['the pointer', { hover: true }],
    ['the keyboard’s focus', { focusVisible: true }],
  ])('grow, zoom, shine and ring under %s', (_, state) => {
    const { frame, sheen, art } = read(state);

    expect(frame.transform).toBe('scale(1.035)');
    expect(frame['box-shadow']).toBe(RAISED);
    expect(sheen.opacity).toBe('1');
    expect(art.transform).toBe('scale(1.07)');
  });

  it('stay at rest under a click’s focus', () => {
    const { frame } = read({ focus: true });

    expect(frame['box-shadow']).toBe(REST);
    expect(STILL).toContain(frame.transform);
  });

  it('draw the sheen over the top 45%, and let the pointer through it', () => {
    const { sheen } = read({ hover: true });

    expect(sheen.background).toBe(
      normCss(
        'linear-gradient(180deg, rgba(255,255,255,.09) 0%, rgba(255,255,255,0) 45%)'
      )
    );
    expect(sheen['pointer-events']).toBe('none');
  });

  it.each([
    ['the pointer', { hover: true }],
    ['the keyboard’s focus', { focusVisible: true }],
  ])('draw the card over its neighbours under %s', (_, state) => {
    const { root } = read(state);

    expect(root.position).toBe('relative');
    expect(root['z-index']).toBe('2');
  });

  it.each([
    ['a mouse', { hover: true, active: true }, {}],
    ['the keyboard', { focusVisible: true, active: true }, {}],
    ['a touch', { hover: true, active: true }, { touch: true }],
  ])(
    'sink the frame to .985 in durInstant under %s’s press',
    (_, state, device) => {
      const { frame } = read(state, device);

      expect(frame.transform).toBe('scale(.985)');
      expect(frame['transition-duration']).toBe(theme.motion.durInstant);
    }
  );

  it('give a pointer that can’t hover no scale, no sheen, no ring and no zoom', () => {
    // A touch leaves `:hover` on what it last pressed.
    const { frame, sheen, art } = read({ hover: true }, { touch: true });

    expect(frame['box-shadow']).toBe(REST);
    expect(STILL).toContain(frame.transform);
    expect(sheen.opacity).toBe('0');
    expect(STILL).toContain(art.transform);
  });

  it.each([
    ['pointed at', { hover: true }],
    ['focused', { focusVisible: true }],
    ['pressed', { hover: true, active: true }],
  ])(
    'move nothing under reduced motion when %s, and still raise the shadow',
    (_, state) => {
      const { frame, art } = read(state, { reducedMotion: true });

      expect(frame['box-shadow']).toBe(RAISED);
      expect(STILL).toContain(frame.transform);
      expect(STILL).toContain(art.transform);
    }
  );

  it('spell the art’s 600ms once in the shipping tree', () => {
    expect(shippingSourcesMatching('src', /(?<![\d.])600ms/)).toEqual([
      'src/styles/interactionStates/interactionStates.ts',
    ]);
  });
});
