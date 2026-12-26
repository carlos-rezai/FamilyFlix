import { describe, it, expect, expectTypeOf } from 'vitest';
import type { DefaultTheme } from 'styled-components';

import { colors, layout, motion } from '@/tokens';
import { accentScale } from '@/utils/accentScale/accentScale';

import { createTheme, theme } from './theme';

/**
 * 21 — Motion & interaction states, Phase 1 (issue #181).
 *
 * The theme factory: `createTheme(accent = colors.accent)` spreads the
 * **Accent scale** derived from the one accent over the colour tokens and
 * mounts the **Motion tokens** as `theme.motion`. `theme` is `createTheme()`.
 * The colour tokens spell the accent once and none of its derivatives — they
 * are computed, never re-typed.
 */

const MOTION = {
  // 93, Motion (issue #900): the handoff's scale.
  durInstant: '80ms',
  durFast: '140ms',
  durBase: '200ms',
  durHover: '260ms',
  durSlow: '320ms',
  durScreen: '240ms',
  durReveal: '900ms',
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeIn: 'cubic-bezier(0.5, 0, 0.75, 0)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  // 55, Intro animation (issue #503): the **Welcome splash**'s three curves.
  easeDrop: 'cubic-bezier(0.3, 0.6, 0.4, 1)',
  easeSweep: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeGlide: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
};

describe('the Motion tokens', () => {
  it('ship the prototype scale whole, through the tokens barrel', () => {
    expect(motion).toEqual(MOTION);
  });
});

/**
 * 94, Library sync, Phase 2 (issue #912): every measure a page or a dialog is
 * drawn to, spelled here and nowhere else.
 */
describe('the layout tokens', () => {
  it('hold every measure, and the theme mounts them', () => {
    const LAYOUT = {
      contentMeasure: '1920px',
      pageMeasure: '960px',
      modalMeasure: '640px',
      backSize: '44px',
      heroTop: '130px',
      ledeGap: '28px',
      sectionGap: '32px',
      cardPad: '20px',
      cardPadLarge: '26px',
      cardPadResult: '30px 28px',
    };

    expect(layout).toEqual(LAYOUT);
    expect(createTheme().layout).toEqual(LAYOUT);
  });
});

describe('createTheme — the stock accent', () => {
  it('exposes the five derived colours beside the accent', () => {
    const made = createTheme();

    expect(made.colors.accent).toBe('#d97a4e');
    expect(made.colors.accentHover).toBe('#e0926e');
    expect(made.colors.accentPress).toBe('#bf6b45');
    expect(made.colors.accentSoft).toBe('rgba(217, 122, 78, 0.14)');
    expect(made.colors.accentLine).toBe('rgba(217, 122, 78, 0.32)');
    expect(made.colors.focusRing).toBe('rgba(224, 146, 110, 0.55)');
  });

  it('mounts the whole motion scale', () => {
    expect(createTheme().motion).toEqual(MOTION);
  });

  it('keeps every other colour token as it was', () => {
    const made = createTheme();

    expect(made.colors.bg).toBe(colors.bg);
    expect(made.colors.surface2).toBe(colors.surface2);
    expect(made.colors.textFaint).toBe(colors.textFaint);
    expect(made.colors.danger).toBe(colors.danger);
  });

  it('is the theme the app provides', () => {
    expect(theme).toEqual(createTheme());
  });
});

describe('createTheme — another accent', () => {
  it('derives its scale from the accent it is given', () => {
    const made = createTheme('#4e8ad9');
    const scale = accentScale('#4e8ad9');

    expect(made.colors.accentHover).toBe(scale.accentHover);
    expect(made.colors.accentPress).toBe(scale.accentPress);
    expect(made.colors.accentSoft).toBe(scale.accentSoft);
    expect(made.colors.accentLine).toBe(scale.accentLine);
    expect(made.colors.focusRing).toBe(scale.focusRing);
  });
});

describe('the colour tokens', () => {
  it('spell the accent once and none of its derivatives', () => {
    const values: string[] = Object.values(colors);
    const derived = Object.values(accentScale(colors.accent));

    expect(values.filter((value) => value === colors.accent)).toHaveLength(1);
    expect(values.filter((value) => derived.includes(value))).toEqual([]);
    // The accent's own channels, at any alpha, are a derivative re-typed.
    expect(values.filter((value) => value.includes('217, 122, 78'))).toEqual(
      []
    );
    expect(colors).not.toHaveProperty('accentHover');
    expect(colors).not.toHaveProperty('accentSoft');
    expect(colors).not.toHaveProperty('accentLine');
  });
});

describe('the readers of the accent names', () => {
  it('still find all five on the styled-components theme type', () => {
    expectTypeOf<DefaultTheme['colors']['accentHover']>().toBeString();
    expectTypeOf<DefaultTheme['colors']['accentSoft']>().toBeString();
    expectTypeOf<DefaultTheme['colors']['accentLine']>().toBeString();
    expectTypeOf<DefaultTheme['colors']['accentPress']>().toBeString();
    expectTypeOf<DefaultTheme['colors']['focusRing']>().toBeString();
    expectTypeOf<DefaultTheme['motion']['durFast']>().toBeString();

    const made = createTheme();
    expect(Object.keys(made.colors)).toEqual(
      expect.arrayContaining([
        'accentHover',
        'accentSoft',
        'accentLine',
        'accentPress',
        'focusRing',
      ])
    );
  });
});
