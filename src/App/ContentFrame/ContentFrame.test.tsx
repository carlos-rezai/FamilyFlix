import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { ContentFrame } from './ContentFrame';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';

/**
 * 27 — Ultrawide margins: the **Content frame**'s own rule (refactor 252).
 *
 * On, the frame caps what its outlet renders at the **Content measure** —
 * `max-width: 1920px` with auto side margins. Off, or `null` before the read
 * lands, there is no cap at all. Whatever the preference, the child route
 * renders inside it.
 *
 * The frame is rendered as a layout route on a `MemoryRouter`, the preference
 * handed to it on the context directly — no fetch, no provider. Which routes
 * are framed is the route table's, proven through `App` in
 * `App.contentFrame.test.tsx`.
 */

function renderFramed(ultrawideMargins: boolean | null) {
  return render(
    <ThemeProvider theme={theme}>
      <DisplayPreferenceContext.Provider
        value={makeDisplayPreferenceApi({ ultrawideMargins })}
      >
        <MemoryRouter initialEntries={['/']}>
          <Routes>
            <Route element={<ContentFrame />}>
              <Route path="/" element={<p>Framed screen</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </DisplayPreferenceContext.Provider>
    </ThemeProvider>
  );
}

/** The frame: the element the child route renders directly inside. */
function frame(): HTMLElement {
  return screen.getByText('Framed screen').parentElement as HTMLElement;
}

describe('ContentFrame', () => {
  it('caps its outlet at 1920px with auto side margins while the preference is on', () => {
    renderFramed(true);

    const style = getComputedStyle(frame());
    expect(style.maxWidth).toBe('1920px');
    expect(style.marginLeft).toBe('auto');
    expect(style.marginRight).toBe('auto');
  });

  it('draws no cap while the preference is off', () => {
    renderFramed(false);

    expect(getComputedStyle(frame()).maxWidth).toBe('');
  });

  it('draws no cap while the preference is null — the read not landed', () => {
    renderFramed(null);

    expect(getComputedStyle(frame()).maxWidth).toBe('');
  });

  it('holds what a screen pins, so Back sits in its corner, on or off', () => {
    renderFramed(true);
    expect(getComputedStyle(frame()).contain).toBe('layout');
  });

  it('holds what a screen pins while the cap is off too', () => {
    renderFramed(false);
    expect(getComputedStyle(frame()).contain).toBe('layout');
  });

  it('renders the child route inside it', () => {
    const { container } = renderFramed(true);

    expect(screen.getByText('Framed screen')).toBeTruthy();
    expect(container.firstElementChild).toBe(frame());
  });
});

/**
 * 93, Motion (issue #903): the **Screen fade**, on whatever screen the outlet
 * renders. When it plays, and when it doesn't, is walked through `App` in
 * `App.screenFade.test.tsx`; its keyframes are `GlobalStyle.test.tsx`'s.
 */
describe('ContentFrame: the Screen fade', () => {
  it.each([
    ['on', true],
    ['off', false],
    ['not read yet', null],
  ])(
    'fades the screen in over durScreen on easeOut, Ultrawide margins %s',
    (_state, ultrawideMargins) => {
      renderFramed(ultrawideMargins);

      const { animation = '' } = resolvedStyle(
        screen.getByText('Framed screen')
      );
      expect(animation).toMatch(/\bffScreen\b/);
      expect(animation).toContain(theme.motion.durScreen);
      expect(animation).toContain(normCss(theme.motion.easeOut));
    }
  );

  it('leaves nothing behind on the screen once it has played', () => {
    renderFramed(true);

    const style = resolvedStyle(screen.getByText('Framed screen'));
    expect(style.animation ?? '').toMatch(/\bffScreen\b/);
    // Held past its end, an opacity animation stays a stacking context.
    expect(style.animation).not.toMatch(/\b(forwards|both|infinite)\b/);
    expect(style['animation-fill-mode'] ?? '').not.toMatch(/forwards|both/);
    for (const property of ['opacity', 'transform', 'filter', 'will-change']) {
      expect(style).not.toHaveProperty(property);
    }
  });

  it('is the screen’s and not the frame’s, which outlives it', () => {
    renderFramed(true);

    expect(
      resolvedStyle(screen.getByText('Framed screen')).animation ?? ''
    ).toMatch(/\bffScreen\b/);
    expect(resolvedStyle(frame())).not.toHaveProperty('animation');
  });
});
