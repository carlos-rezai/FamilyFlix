import { describe, it, expect } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { MaintainerLayout } from './MaintainerLayout';
import { theme } from '@/styles/theme';
import { stubScrollMetrics } from '@/test-support/stubScrollMetrics/stubScrollMetrics';
import { stubScrollTo } from '@/test-support/stubScrollTo/stubScrollTo';

function renderLayout(children: React.ReactNode) {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <MaintainerLayout>{children}</MaintainerLayout>
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The column the screen lands in — the element directly around the content. */
const column = () =>
  screen.getByText('the form goes here').parentElement as HTMLElement;

/**
 * The **Maintainer surface** — the sheet every column screen shares. Structure
 * only: it renders what it is given, at the one **Page measure**, and that is
 * the whole of it. The header is each screen's `PageHeader`.
 */
describe('MaintainerLayout', () => {
  it('renders the screen it is handed', () => {
    renderLayout(<p>the form goes here</p>);

    expect(screen.getByText('the form goes here')).toBeDefined();
  });

  it('draws the column at the one Page measure, whatever the screen', () => {
    renderLayout(<p>the form goes here</p>);

    // One width for every column screen, so moving between them never moves
    // the content sideways — the reason the per-screen `width` prop is gone.
    expect(getComputedStyle(column()).maxWidth).toBe('880px');
  });

  it('opens the column on the Back button’s line', () => {
    renderLayout(<p>the form goes here</p>);

    expect(getComputedStyle(column()).paddingTop).toBe('16px');
  });

  it('leaves the pinned Back button room beside the column', () => {
    renderLayout(<p>the form goes here</p>);

    const sheet = getComputedStyle(column().parentElement as HTMLElement);
    expect(sheet.paddingLeft).toBe('calc(60px)');
    expect(sheet.paddingRight).toBe('calc(60px)');
  });

  it('holds the scrollbar’s gutter, so a long screen centres as a short one', () => {
    renderLayout(<p>the form goes here</p>);

    const sheet = getComputedStyle(column().parentElement as HTMLElement);
    expect(sheet.getPropertyValue('scrollbar-gutter')).toBe(
      'stable both-edges'
    );
  });
});

/**
 * 85 — Library tree, Phase 5: "one title's ⋯ menu" (issue #798).
 *
 * `backToTop` mounts the existing **Back-to-top** Fab over the sheet, the
 * scroll container: drawn once the sheet is past the **Scroll threshold**
 * (420), gone at or under it, a press asking the sheet for its top. Without
 * the flag the sheet draws no Fab however far it scrolls: only Manage
 * library passes it.
 */
describe('MaintainerLayout — backToTop', () => {
  stubScrollMetrics(6390);
  const scrolling = stubScrollTo();

  /** At an entry of its own, so no remembered scroll carries in. */
  function renderScrolling(backToTop: boolean | undefined) {
    return render(
      <MemoryRouter
        initialEntries={[
          '/settings',
          `/settings/library?b=${String(backToTop)}`,
        ]}
        initialIndex={1}
      >
        <ThemeProvider theme={theme}>
          <MaintainerLayout backToTop={backToTop}>
            <p>the form goes here</p>
          </MaintainerLayout>
        </ThemeProvider>
      </MemoryRouter>
    );
  }

  const sheet = () => column().parentElement as HTMLElement;
  const fab = () => screen.queryByRole('button', { name: 'Back to top' });

  function scrollSheetTo(top: number) {
    sheet().scrollTop = top;
    fireEvent.scroll(sheet());
  }

  it('draws no Fab at the top of the sheet', () => {
    renderScrolling(true);

    expect(fab()).toBeNull();
  });

  it('draws the Fab once the sheet is past the threshold, outside the sheet', () => {
    renderScrolling(true);

    scrollSheetTo(1240);

    const button = fab();
    expect(button).not.toBeNull();
    expect(sheet().contains(button)).toBe(false);
  });

  it('draws no Fab at the threshold itself', () => {
    renderScrolling(true);

    scrollSheetTo(420);

    expect(fab()).toBeNull();
  });

  it('asks the sheet for its top on a press', () => {
    renderScrolling(true);
    scrollSheetTo(1240);

    fireEvent.click(fab() as HTMLElement);

    expect(scrolling.requests()).toEqual([
      { element: sheet(), options: { top: 0, behavior: 'smooth' } },
    ]);
  });

  it('draws no Fab without the flag, however far the sheet scrolls', () => {
    renderScrolling(undefined);

    scrollSheetTo(1240);

    expect(fab()).toBeNull();
  });
});
