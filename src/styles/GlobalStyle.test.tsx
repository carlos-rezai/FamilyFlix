import { describe, it, expect } from 'vitest';
import { renderToString } from 'react-dom/server';
import { ServerStyleSheet, ThemeProvider } from 'styled-components';

import { PlayerNotice } from '@/features/player/PlayerNotice/PlayerNotice';
import { shippingSourcesMatching } from '@/test-support/shippingSources/shippingSources';

import { GlobalStyle } from './GlobalStyle';
import { theme } from './theme';

/**
 * 21 — Motion & interaction states, Phase 1 (issue #181).
 *
 * **Reduced motion** is ported verbatim from `tokens.css` into the global
 * stylesheet, once: under `prefers-reduced-motion: reduce`, every element and
 * pseudo-element has its animation and transition durations collapsed, its
 * animation delays dropped (issue #900) and its animations run once. That puts every motion already shipped under the rule
 * at a stroke — the Snackbar slide, the modal pop-in, the menus, the buffering
 * spinner — while each state is still shown, because only time is collapsed.
 * `ffSpin` stays, and with motion allowed the spinner still turns.
 *
 * jsdom evaluates no media query, so the rule is read off the CSS
 * styled-components produces, whitespace aside. The one suite that does not
 * ask `resolvedStyle`: its subject is an at-rule on a global, which the double
 * deliberately does not read — it drops every at-rule, and a global's rules
 * never reach the document it reads.
 */

const REDUCED_MOTION = `
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-delay: 0s !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}`;

function squash(css: string): string {
  return css.replace(/\s+/g, '');
}

/**
 * The CSS the global stylesheet and the buffering notice produce. A global's
 * rules never reach jsdom's document in this build of styled-components, so
 * they are collected the documented way, through a `ServerStyleSheet`.
 */
function renderedCss(): string {
  const sheet = new ServerStyleSheet();
  try {
    renderToString(
      sheet.collectStyles(
        <ThemeProvider theme={theme}>
          <GlobalStyle />
          <PlayerNotice kind="buffering" />
        </ThemeProvider>
      )
    );
    return squash(sheet.getStyleTags().replace(/\/\*!sc\*\//g, ''));
  } finally {
    sheet.seal();
  }
}

/** The body of the reduced-motion block, or null when there is none. */
function reducedMotionBody(css: string): string | null {
  const match =
    /@media\(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{([^}]*)\}\}/.exec(
      css
    );
  return match ? match[1] : null;
}

describe('GlobalStyle — Reduced motion', () => {
  it('carries the tokens.css block verbatim', () => {
    expect(renderedCss()).toContain(squash(REDUCED_MOTION));
  });

  it('collapses only time, so every state is still shown', () => {
    const body = reducedMotionBody(renderedCss());
    expect(body).not.toBeNull();

    const properties = (body ?? '')
      .split(';')
      .filter(Boolean)
      .map((declaration) => declaration.split(':')[0]);
    expect(properties.sort()).toEqual([
      'animation-delay',
      'animation-duration',
      'animation-iteration-count',
      'transition-duration',
    ]);
  });

  it('is the one reduced-motion rule in the app, but for the Button shine’s and the loader beat’s fades', () => {
    // The Snackbar slide, the modal pop-in, the menus and the spinner are all
    // held by the global rule; none may carry a branch of its own, and none
    // may out-rank the rule with an !important of its own.
    //
    // Two may, on purpose: `Button`'s shine and `LogoLoader`'s beat each fade
    // under reduced motion, out-ranking the `*` rule, because a shown busy
    // label and a beating mark must still say they are working when nothing
    // may move. A fade, never a freeze.
    //
    // A third does too: the **Welcome splash**'s fades (log 55 Q15), so a
    // cold start under reduced motion still fades in and out, not a cut.
    //
    // The Card fragments name the query too (issue #901), and out-rank
    // nothing: a hover's scale and zoom are not a time, so the `*` rule can't
    // hold them. A **Linked folder**'s spinner names it to stand still beside
    // _Checking…_ (issue #921), and out-ranks nothing either.
    const allowed = [
      'src/App/WelcomeSplash/WelcomeSplash.styles.ts',
      'src/primitives/Button/Button.styles.ts',
      'src/primitives/LogoLoader/LogoLoader.styles.ts',
      'src/styles/GlobalStyle.ts',
    ];
    // `prefersReducedMotion` holds the media query's name and no rule, handed
    // out by the utils barrel: a sheet that names the query through it, as
    // the splash's does, counts as one that writes it out.
    expect(
      shippingSourcesMatching(
        'src',
        /prefers-reduced-motion|REDUCED_MOTION_QUERY/
      ).sort()
    ).toEqual(
      [
        ...allowed,
        'src/features/library-sync/FolderRow/FolderRow.styles.ts',
        'src/styles/interactionStates/interactionStates.ts',
        'src/utils/index.ts',
        'src/utils/prefersReducedMotion/prefersReducedMotion.ts',
      ].sort()
    );
    expect(
      shippingSourcesMatching(
        'src',
        /(animation|transition)[^;`]*!important/
      ).sort()
    ).toEqual(allowed);
  });
});

/**
 * Every declaration the stylesheet gives one selector, merged in order across
 * every rule whose selector list names it, at-rules aside.
 */
function declarationsFor(css: string, selector: string): Map<string, string> {
  const merged = new Map<string, string>();
  const flat = css.replace(/@[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '');
  for (const rule of flat.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!rule[1].split(',').includes(selector)) continue;
    for (const declaration of rule[2].split(';')) {
      const colon = declaration.indexOf(':');
      if (colon > 0) {
        merged.set(declaration.slice(0, colon), declaration.slice(colon + 1));
      }
    }
  }
  return merged;
}

/**
 * One scrollbar (issue #317). Every route owns its own `100vh` scroller, so
 * the document must never scroll: an element that escapes a screen's scroller
 * would otherwise stretch the document and draw a second scrollbar beside the
 * screen's own. The stylesheet locks it — the root, the body and the mount
 * fill the viewport, exactly, and none of them scrolls.
 */
describe('GlobalStyle — the document never scrolls', () => {
  it.each(['html', 'body', '#root'])(
    '%s fills the viewport and clips',
    (selector) => {
      const declarations = declarationsFor(renderedCss(), selector);

      expect(declarations.get('height')).toBe('100%');
      expect(declarations.get('overflow')).toBe('hidden');
    }
  );
});

describe('GlobalStyle — with motion allowed', () => {
  it('still defines ffSpin, and the buffering spinner still turns on it', () => {
    const css = renderedCss();

    expect(css).toContain('@keyframesffSpin');
    expect(css).toContain('animation:ffSpin0.9slinearinfinite');

    // Outside the reduce query nothing collapses a duration.
    const outside = css.replace(squash(REDUCED_MOTION), '');
    expect(css).not.toBe(outside);
    expect(outside).not.toContain('0.01ms');
  });
});

/**
 * 93, Motion, Phase 2 (issue #900): every shared arrival is defined once, with
 * the global styles, as `tokens.css` draws it; the **Screen fade** among them
 * (issue #903).
 */
describe('GlobalStyle: the shared arrivals', () => {
  /** What a named arrival starts from and comes to, whitespace aside. */
  function keyframes(name: string): string | undefined {
    return new RegExp(`@keyframes${name}\\{((?:[^{}]*\\{[^{}]*\\})*)\\}`).exec(
      renderedCss()
    )?.[1];
  }

  /** One frame's declarations, as a set: their order draws nothing. */
  function frame(name: string, at: 'from' | 'to'): string[] {
    const body = new RegExp(`${at}\\{([^}]*)\\}`).exec(keyframes(name) ?? '');
    return (body?.[1] ?? '').split(';').filter(Boolean).sort();
  }

  it.each([
    ['a scrim', 'ffFade'],
    ['a screen', 'ffScreen'],
  ])('fades %s by opacity alone', (_what, name) => {
    expect(frame(name, 'from')).toEqual(['opacity:0']);
    expect(frame(name, 'to')).toEqual(['opacity:1']);
  });

  it.each([
    ['a dialog up 12px, from .97', 'ffPop', 'translateY(12px)scale(0.97)'],
    ['a menu down 6px, from .97', 'ffMenu', 'translateY(-6px)scale(0.97)'],
    ['a snackbar up 14px', 'ffSnackIn', 'translateY(14px)'],
  ])('brings %s', (_what, name, transform) => {
    expect(frame(name, 'from')).toEqual([
      'opacity:0',
      `transform:${transform}`,
    ]);
    expect(frame(name, 'to')).toEqual(['opacity:1', 'transform:none']);
  });

  /** The exits (issues #904 to #906): each arrival's own frames, the other way round. */
  it.each([
    ['a scrim', 'ffFadeOut', 'ffFade'],
    ['a dialog', 'ffPopOut', 'ffPop'],
    ['a menu', 'ffMenuOut', 'ffMenu'],
    ['a snackbar', 'ffSnackOut', 'ffSnackIn'],
  ])('takes %s back the way it came', (_what, exit, arrival) => {
    expect(frame(exit, 'from')).toEqual(frame(arrival, 'to'));
    expect(frame(exit, 'to')).toEqual(frame(arrival, 'from'));
  });

  it.each([
    'ffFade',
    'ffPop',
    'ffMenu',
    'ffSnackIn',
    'ffScreen',
    'ffFadeOut',
    'ffPopOut',
    'ffMenuOut',
    'ffSnackOut',
  ])('defines %s here and nowhere else', (name) => {
    expect(
      shippingSourcesMatching('src', new RegExp(`@keyframes\\s+${name}\\b`))
    ).toEqual(['src/styles/GlobalStyle.ts']);
  });
});
