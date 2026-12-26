import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import { fakeSyncApi } from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';

/**
 * 94, Library sync, Phase 4 (issue #914): the slice's walk through the real
 * route table. Press _Sync library_, leave, get the notice elsewhere, press
 * _View_; and a window opened again mid-run finds the same run.
 */

const LIVE = makeCurrentSync({
  startedAt: new Date().toISOString(),
  done: 3,
  total: 12,
});

let api: ReturnType<typeof fakeSyncApi>;

beforeEach(() => {
  api = fakeSyncApi(
    { next: LIVE },
    {
      '/api/settings': makeSettings(),
      '/api/movies/a1': makeMovie({ id: 'a1', title: 'Northwind' }),
      '/api/playlists': [],
      '/api/library-folders': [{ ...makeLibraryFolder(), leftOut: 0 }],
      '/api/enrichment': { keySet: true, online: true },
    }
  );
  vi.stubGlobal('fetch', vi.fn(api.fetch));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function openWindow(entries: string[]) {
  return render(
    <MemoryRouter initialEntries={entries}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
}

const press = async (name: string) =>
  userEvent.click(await screen.findByRole('button', { name }));

describe('App: a sync, from the press to View', () => {
  it('goes on while its screen is left, and is found again there', async () => {
    openWindow(['/settings']);
    await press('Sync library');
    expect(await screen.findByText('Checked 3 of 12 videos')).toBeDefined();

    await press('Back to Settings');
    expect(pathname()).toBe('/settings');
    api.state.current = { ...LIVE, done: 9 };
    await press('View progress');

    expect(await screen.findByText('Checked 9 of 12 videos')).toBeDefined();
    expect(api.starts()).toHaveLength(1);
  });

  it('raises the notice on another screen, and View opens the result', async () => {
    api.state.current = LIVE;
    openWindow(['/movie/a1']);
    await screen.findByRole('heading', { level: 1, name: 'Northwind' });

    api.state.current = makeFinishedSync({ added: 4 });
    expect(await screen.findByText('4 titles added.')).toBeDefined();
    await press('View');

    expect(pathname()).toBe('/sync');
    expect(await screen.findByText('4 titles added')).toBeDefined();
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'View' })).toBeNull()
    );
  });

  it('is found by a window opened again while it runs', async () => {
    openWindow(['/settings']).unmount();
    api.state.current = LIVE;

    openWindow(['/sync']);

    expect(await screen.findByText('Checked 3 of 12 videos')).toBeDefined();
    expect(api.starts()).toEqual([]);
  });

  it('goes to Settings from /sync when nothing has ever run', async () => {
    openWindow(['/sync']);

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Settings' })
    ).toBeDefined();
    expect(pathname()).toBe('/settings');
  });
});
