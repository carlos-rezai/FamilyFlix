import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

import { GenreLayout, type GenreLayoutProps } from './GenreLayout';
import { BackButton } from '@/components';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';
import { stubScrollMetrics } from '@/test-support/stubScrollMetrics/stubScrollMetrics';

stubScrollMetrics(9400);

/**
 * The layout as the Genre page mounts it, Back in its slot. Where Back leads is
 * `GenreBack`'s, so this one leads nowhere: the layout only draws it.
 */
function renderLayout(
  children: React.ReactNode,
  slots: Omit<Partial<GenreLayoutProps>, 'children'> = {}
) {
  return render(
    <MemoryRouter initialEntries={['/genre/Action']}>
      <ThemeProvider theme={theme}>
        <GenreLayout back={<BackButton onClick={() => undefined} />} {...slots}>
          {children}
        </GenreLayout>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const back = () => screen.getByRole('button', { name: 'Back' });

/** The layout's scrolling body: the one thing the header is followed by. */
function scrollingBody() {
  return screen.getByRole('banner').nextElementSibling as HTMLElement;
}

describe('GenreLayout', () => {
  it('renders the body it is handed, under the header', () => {
    renderLayout(<p>the genre grid goes here</p>);

    const body = screen.getByText('the genre grid goes here');

    // The chrome is above the body, not wrapped around it.
    const header = screen.getByRole('banner');
    expect(header.contains(body)).toBe(false);
    expect(comesBefore(header, body)).toBe(true);
  });

  it('renders every slot in the header, not in the body', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
      headerStart: <p>the search box</p>,
      headerEnd: <p>the pills and the sort</p>,
    });

    const header = screen.getByRole('banner');
    expect(header.contains(screen.getByText('Action, 214 titles'))).toBe(true);
    expect(header.contains(screen.getByText('the search box'))).toBe(true);
    expect(header.contains(screen.getByText('the pills and the sort'))).toBe(
      true
    );
  });

  it('draws the heading, then headerStart, then the Genre header end holding headerEnd', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
      headerStart: <p>the search box</p>,
      headerEnd: <p>the pills and the sort</p>,
    });

    const heading = screen.getByText('Action, 214 titles');
    const search = screen.getByText('the search box');
    const end = headerEnd();
    expect(comesBefore(heading, search)).toBe(true);
    expect(comesBefore(search, end)).toBe(true);
    expect(end.contains(search)).toBe(false);
    expect(end.contains(heading)).toBe(false);
  });

  it('holds no spacer: nothing in the header grows to split it', () => {
    // A spacer would cost the first line a gap of its own and wrap the Genre
    // header end early, as log 73 found on the home.
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
      headerStart: <p>the search box</p>,
      headerEnd: <p>the pills and the sort</p>,
    });

    const growers = Array.from(screen.getByRole('banner').children).filter(
      (child) => getComputedStyle(child).flexGrow === '1'
    );
    expect(growers).toEqual([]);
  });

  it('leaves Back first, before whatever the heading is', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
    });

    expect(comesBefore(back(), screen.getByText('Action, 214 titles'))).toBe(
      true
    );
  });

  it('renders either slot alone', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      headerEnd: <p>the pills and the sort</p>,
    });

    expect(
      headerEnd().contains(screen.getByText('the pills and the sort'))
    ).toBe(true);
    expect(screen.getByText('the genre grid goes here')).toBeDefined();
  });

  it('renders the start alone, outside any end box', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      headerStart: <p>the search box</p>,
    });

    expect(screen.getByText('the search box').parentElement).toBe(
      screen.getByRole('banner')
    );
  });

  it('renders its body unchanged when neither slot is given', () => {
    renderLayout(<p>the genre grid goes here</p>);

    expect(screen.getByText('the genre grid goes here')).toBeDefined();
  });

  it('offers Back and nothing else, because this chrome has no logo and no gear', () => {
    // A second layout rather than a `MainLayout` variant: the app-wide
    // navigation deliberately does not follow a screen whose heading is
    // content its own body loaded. Back is the pinned **Back button**, in its
    // corner beside the strip rather than in it.
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
      headerStart: <p>the search box</p>,
      headerEnd: <p>the pills and the sort</p>,
    });

    expect(screen.getAllByRole('button')).toEqual([back()]);
    expect(within(screen.getByRole('banner')).queryAllByRole('button')).toEqual(
      []
    );
  });
});

describe('GenreLayout — Back', () => {
  it('draws Back above the header strip it is pinned over, not under it', () => {
    // The strip is a near-opaque, blurred, positioned layer across
    // the top, and Back is pinned in its left padding. Drawn under it, Back is
    // hidden and unclickable, and the genre page has no way out.
    renderLayout(<p>the genre grid goes here</p>);

    const zOf = (element: HTMLElement) =>
      Number(window.getComputedStyle(element).zIndex);
    const header = screen.getByRole('banner');

    expect(window.getComputedStyle(header).position).not.toBe('static');
    expect(zOf(back())).toBeGreaterThan(zOf(header));
  });

  it('draws the Back it is handed, before the header', () => {
    renderLayout(<p>the genre grid goes here</p>);

    expect(comesBefore(back(), screen.getByRole('banner'))).toBe(true);
    expect(screen.getByRole('banner').contains(back())).toBe(false);
  });

  it('draws no Back when the slot is empty', () => {
    renderLayout(<p>the genre grid goes here</p>, { back: undefined });

    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });
});

/**
 * Issue #761, the **Genre header end**: the Then pills and Sort as one unit,
 * never split and never shrunk, at the right of the first line while it fits,
 * else moved whole to a second line 12px below. jsdom does no layout, so the
 * wrap itself is checked in the dev app; these tests hold the structure and
 * the fit rule's own declarations, as MainLayout's suite does.
 */

/** The box that holds the `headerEnd` slot: the **Genre header end**. */
function headerEnd(): HTMLElement {
  const slot = screen.getByText('the pills and the sort');
  return slot.parentElement as HTMLElement;
}

describe('GenreLayout: the Genre header end', () => {
  it('draws headerEnd in one box of the header, apart from the start', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
      headerStart: <p>the search box</p>,
      headerEnd: <p>the pills and the sort</p>,
    });

    const banner = screen.getByRole('banner');
    const end = headerEnd();
    expect(end).not.toBe(banner);
    expect(end.parentElement).toBe(banner);
    expect(end.contains(screen.getByText('the search box'))).toBe(false);
  });

  it('holds the Genre header end whole: never shrunk, never wrapped inside, pushed right', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      headerEnd: <p>the pills and the sort</p>,
    });

    const style = getComputedStyle(headerEnd());
    expect(style.display).toBe('flex');
    expect(style.flexShrink).toBe('0');
    expect(style.flexWrap).toBe('nowrap');
    expect(style.marginLeft).toBe('auto');
    expect(style.gap).toBe('18px');
  });

  it('wraps the header by content alone, 12px under the first line, with no media or container query', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      headerEnd: <p>the pills and the sort</p>,
    });

    const style = getComputedStyle(screen.getByRole('banner'));
    expect(style.flexWrap).toBe('wrap');
    expect(style.rowGap).toBe(theme.space.s3);

    const css = Array.from(document.querySelectorAll('style'))
      .map((tag) => tag.textContent ?? '')
      .join('\n');
    expect(css).not.toMatch(/@media|@container/);
  });
});

/**
 * The header stays reachable down a 214-card shelf, which it can only do if the
 * grid is what overflows. That also makes the chrome — not any one screen — the
 * thing that remembers where the shelf was left.
 */
describe('GenreLayout — the body is what scrolls', () => {
  it('keeps the header outside the element that overflows', () => {
    renderLayout(<p>the genre grid goes here</p>, {
      heading: <p>Action, 214 titles</p>,
    });

    const body = scrollingBody();
    expect(body.contains(screen.getByText('the genre grid goes here'))).toBe(
      true
    );
    expect(body.contains(screen.getByRole('banner'))).toBe(false);
    expect(['auto', 'scroll']).toContain(getComputedStyle(body).overflowY);
  });

  it('keeps its gutter on both edges, so a long shelf moves nothing', () => {
    renderLayout(<p>the genre grid goes here</p>);

    expect(gutterAround(scrollingBody())).toBe('stable both-edges');
  });
});

/** What a parent does with a wheel: the body moves, and it says so. */
function scrollTo(element: HTMLElement, top: number) {
  element.scrollTop = top;
  fireEvent.scroll(element);
}

/** The two moves a history test needs, from outside the layout under test. */
function Nav() {
  const navigate = useNavigate();

  return (
    <>
      <button type="button" onClick={() => navigate('/movie/m1')}>
        open movie
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        history step back
      </button>
    </>
  );
}

/**
 * One page component per route, as the app has. React reconciles by position and
 * type, so two routes rendering `GenreLayout` directly would hand the second
 * screen the first one's body element, scroll offset and all — a layout that
 * remembered nothing would look like it worked.
 */
function GenreScreen() {
  return (
    <GenreLayout heading={<p>Action, 214 titles</p>}>
      <p>the genre grid goes here</p>
    </GenreLayout>
  );
}

function MovieScreen() {
  return (
    <GenreLayout heading={<p>The Fugitive</p>}>
      <p>the movie screen</p>
    </GenreLayout>
  );
}

function renderWrappedScreens() {
  return render(
    <MemoryRouter initialEntries={['/genre/Action']}>
      <ThemeProvider theme={theme}>
        <Nav />
        <Routes>
          <Route path="/genre/:name" element={<GenreScreen />} />
          <Route path="/movie/:id" element={<MovieScreen />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const step = (label: string) =>
  fireEvent.click(screen.getByRole('button', { name: label }));

describe('GenreLayout — returning to where the shelf was left', () => {
  it('returns its scrolling body to where it was left when the entry is revisited', () => {
    renderWrappedScreens();
    scrollTo(scrollingBody(), 3120);

    step('open movie');
    // The screen that replaced it is a screen of its own, at its own top.
    expect(scrollingBody().scrollTop).toBe(0);

    step('history step back');

    expect(scrollingBody().scrollTop).toBe(3120);
  });
});
