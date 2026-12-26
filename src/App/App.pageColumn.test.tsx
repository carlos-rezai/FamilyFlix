import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { emptyPlaylistDetailJson } from '@/test-support/makePlaylist/makePlaylist';
import { makeFinishedSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeSeriesDetail } from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import {
  gutterAround,
  scrollerAround,
} from '@/test-support/scrollerAround/scrollerAround';

/**
 * 94, Library sync, Phase 2 (issue #912): every column screen sits in the one
 * **Page column**, through `App` on a `MemoryRouter`, so moving between them
 * moves nothing sideways: one 960px column, centred, padded alike, in a page
 * scroller that keeps its gutter on both edges whether or not it scrolls. The
 * column is found by its measure, wherever a screen mounts it.
 */

/** What the wire answers; a detail read is held open while `holding`. */
let holding: boolean;

const DETAILS: Record<string, unknown> = {
  '/api/movies/a1': makeMovie({ id: 'a1', title: 'Northwind' }),
  '/api/series/harbor': makeSeriesDetail(),
  '/api/sync/current': makeFinishedSync(),
  '/api/sync/last': makeFinishedSync(),
  '/api/playlists/fri': emptyPlaylistDetailJson('fri', 'Friday'),
};

beforeEach(() => {
  holding = false;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url === '/api/settings') {
        return Promise.resolve(okResponse(makeSettings()));
      }
      if (url === '/api/playlists') return Promise.resolve(okResponse([]));
      if (url in DETAILS) {
        return holding
          ? new Promise<Response>(() => undefined)
          : Promise.resolve(okResponse(DETAILS[url]));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAt(entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
    </MemoryRouter>
  );
}

/** Every box on the screen held to the Page measure. */
const columns = () =>
  Array.from(document.body.querySelectorAll<HTMLElement>('*')).filter(
    (element) => getComputedStyle(element).maxWidth === '960px'
  );

/** The screen's one column, asserting it is placed as every other's is. */
function expectTheColumn(): HTMLElement {
  expect(columns()).toHaveLength(1);
  const [column] = columns();
  const style = getComputedStyle(column);
  expect(style.marginLeft).toBe('auto');
  expect(style.marginRight).toBe('auto');
  expect(style.paddingLeft).toBe('32px');
  expect(style.paddingRight).toBe('32px');
  return column;
}

/** How many boxes from the column out to its scroller hold Back's room. */
function roomsAround(column: HTMLElement): number {
  const scroller = scrollerAround(column);
  let rooms = 0;
  for (
    let node: HTMLElement | null = column;
    node !== null && scroller.contains(node);
    node = node.parentElement
  ) {
    if (getComputedStyle(node).paddingLeft === 'calc(60px)') rooms += 1;
  }
  return rooms;
}

/** Each column screen, the heading it opens with, and Back's rooms beside it. */
const SCREENS: [entry: string, heading: string, rooms: number][] = [
  ['/movie/a1', 'Northwind', 0],
  ['/series/harbor', 'Harbor & Vine', 0],
  ['/series/harbor/season/1', 'Season 1', 1],
  ['/playlist/fri', 'Friday', 1],
  ['/add', 'Add a movie', 1],
  ['/settings', 'Settings', 1],
  ['/settings/codecs', 'Codecs', 1],
  ['/settings/folders', 'Library folders', 1],
  ['/settings/library', 'Manage library', 1],
  ['/import', 'Import library', 1],
  ['/enrich', 'Sync with TMDB', 1],
  ['/sync', 'Sync library', 1],
];

describe('App: every column screen sits in the one Page column', () => {
  it.each(SCREENS)('%s', async (entry, name, rooms) => {
    renderAt(entry);
    const heading = await screen.findByRole(
      'heading',
      { level: 1, name },
      { timeout: 5000 }
    );

    const column = expectTheColumn();
    expect(column.contains(heading)).toBe(true);
    expect(roomsAround(column)).toBe(rooms);
    expect(gutterAround(column)).toBe('stable both-edges');
  });

  it.each([
    ['/movie/a1', 'Loading movie'],
    ['/series/harbor', 'Loading series'],
    ['/series/harbor/season/1', 'Loading season'],
  ])('%s, while it loads', async (entry, name) => {
    holding = true;
    renderAt(entry);
    await screen.findByRole('status', { name }, { timeout: 5000 });

    expect(gutterAround(expectTheColumn())).toBe('stable both-edges');
  });
});
