import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { theme } from '@/styles/theme';
import {
  ENRICH_FIELDS,
  type EnrichmentSummary,
  type EnrichField,
  type LibraryTree,
  type TitlePick,
} from '@/types';
import { EnrichmentSetup, type EnrichmentSetupProps } from './EnrichmentSetup';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 8: "Sync a Pick" (issue #801).
 *
 * The **Setup step**'s fourth scope card, _Pick titles_: _Choose them folder
 * by folder_ with nothing picked, else _N titles picked from your Library
 * folders_. Chosen, it draws `<LibraryTree mode="pick">` under the cards,
 * scrolling within 440px, over the `pick` the setup is handed, its ticks
 * reaching `onPick`. Start reads _Sync N titles_ and is disabled with none
 * picked.
 *
 * Driven through its props; the tree's own read is a stubbed `fetch`.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';

const READY: EnrichmentSummary = {
  total: 30,
  complete: 18,
  gaps: 15,
  lastSyncedAt: null,
  keySet: true,
  online: true,
  libraryFolders: [MOVIES],
};

const LIBRARY: LibraryTree = {
  folders: [
    { id: 'f1', path: MOVIES, reachable: true, scanned: true },
    { id: 'f2', path: 'E:\\Series', reachable: true, scanned: true },
  ],
  titles: [
    makeLibrarySeries({ id: 's1', title: 'Bluey', libraryFolderId: 'f2' }),
    makeLibraryMovie({ id: 'm1', title: 'Heat', libraryFolderId: 'f1' }),
  ],
};

const NONE: TitlePick = { movieIds: [], seriesIds: [] };
const TWO: TitlePick = { movieIds: ['m1'], seriesIds: ['s1'] };

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn<FetchFn>(() => Promise.resolve(okResponse(LIBRARY)))
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderSetup(props: Partial<EnrichmentSetupProps> = {}) {
  const handlers = {
    onChooseScope: vi.fn<EnrichmentSetupProps['onChooseScope']>(),
    onToggleField: vi.fn<(field: EnrichField) => void>(),
    onStart: vi.fn(),
    onRetry: vi.fn(),
    onOpenKeySettings: vi.fn(),
    onPick: vi.fn<(pick: TitlePick) => void>(),
  };
  render(
    <MemoryRouter initialEntries={['/enrich']}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <EnrichmentSetup
              starting="idle"
              scope="missing"
              summary={READY}
              title={null}
              fields={ENRICH_FIELDS}
              letGo={null}
              pick={NONE}
              {...handlers}
              {...props}
            />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
  return handlers;
}

const pickCard = () => screen.getByRole('radio', { name: /^Pick titles/ });

/** The tree, or the nearest box around it, that holds a `max-height`. */
function scroller(): HTMLElement | null {
  let element: HTMLElement | null = screen.getByRole('tree');
  while (element !== null) {
    if (resolvedStyle(element)['max-height'] !== undefined) {
      return element;
    }
    element = element.parentElement;
  }
  return null;
}

const treeLoaded = () =>
  waitFor(() => expect(screen.queryByText(MOVIES)).not.toBeNull());

describe('EnrichmentSetup — the Pick titles card', () => {
  it('draws Pick titles after the library scopes', () => {
    renderSetup();

    expect(
      screen.getAllByRole('radio').map((card) => card.textContent)
    ).toEqual([
      expect.stringContaining('Only what’s missing'),
      expect.stringContaining('Everything'),
      expect.stringContaining('Pick titles'),
    ]);
  });

  it('asks to choose them folder by folder with nothing picked', () => {
    renderSetup();

    expect(pickCard().textContent).toContain('Choose them folder by folder');
  });

  it('counts the titles picked', () => {
    renderSetup({ pick: TWO });

    expect(pickCard().textContent).toContain(
      '2 titles picked from your Library folders'
    );
  });

  it('reports the scope chosen on its press', () => {
    const { onChooseScope } = renderSetup();

    fireEvent.click(pickCard());

    expect(onChooseScope).toHaveBeenCalledWith('picked');
  });

  it('is chosen when the scope is picked', () => {
    renderSetup({ scope: 'picked' });

    expect(pickCard().getAttribute('aria-checked')).toBe('true');
  });
});

describe('EnrichmentSetup — the tree under the cards', () => {
  it('draws the tree in pick mode once Pick titles is chosen', async () => {
    renderSetup({ scope: 'picked' });
    await treeLoaded();

    expect(screen.getByRole('tree').getAttribute('data-mode')).toBe('pick');
  });

  it('scrolls the tree within 440px', async () => {
    renderSetup({ scope: 'picked' });
    await treeLoaded();

    const box = scroller();
    expect(box).not.toBeNull();
    expect(resolvedStyle(box as HTMLElement)['max-height']).toBe('440px');
  });

  it('draws the ticks of the Pick it is handed', async () => {
    renderSetup({ scope: 'picked', pick: TWO });
    await treeLoaded();
    fireEvent.click(screen.getByText(MOVIES));
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());

    expect(
      screen
        .getByRole('checkbox', { name: 'Pick “Heat”' })
        .getAttribute('aria-checked')
    ).toBe('true');
  });

  it('hands a tick to onPick', async () => {
    const { onPick } = renderSetup({ scope: 'picked' });
    await treeLoaded();
    fireEvent.click(screen.getByText(MOVIES));
    await waitFor(() => expect(screen.queryByText('Heat')).not.toBeNull());

    fireEvent.click(screen.getByRole('checkbox', { name: 'Pick “Heat”' }));

    expect(onPick).toHaveBeenLastCalledWith({
      movieIds: ['m1'],
      seriesIds: [],
    });
  });
});

describe('EnrichmentSetup — Start over a Pick', () => {
  it('reads Sync N titles', () => {
    renderSetup({ scope: 'picked', pick: TWO });

    expect(screen.getByRole('button', { name: 'Sync 2 titles' })).toBeDefined();
    expect(screen.queryByRole('button', { name: 'Start sync' })).toBeNull();
  });

  it('reads Sync 1 title in the singular', () => {
    renderSetup({ scope: 'picked', pick: { movieIds: ['m1'], seriesIds: [] } });

    expect(screen.getByRole('button', { name: 'Sync 1 title' })).toBeDefined();
  });

  it('is disabled with none picked, and reports no press', () => {
    const { onStart } = renderSetup({ scope: 'picked', pick: NONE });

    const start = screen.getByRole('button', { name: 'Sync 0 titles' });
    fireEvent.click(start);

    expect((start as HTMLButtonElement).disabled).toBe(true);
    expect(onStart).not.toHaveBeenCalled();
  });

  it('is pressable with a title picked', () => {
    const { onStart } = renderSetup({ scope: 'picked', pick: TWO });

    fireEvent.click(screen.getByRole('button', { name: 'Sync 2 titles' }));

    expect(onStart).toHaveBeenCalledTimes(1);
  });
});
