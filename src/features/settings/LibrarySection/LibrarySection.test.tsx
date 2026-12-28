import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { LibrarySection } from './LibrarySection';
import { GroupHeading } from '../section.styles';
import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { SyncProvider } from '@/App/SyncProvider/SyncProvider';
import { theme } from '@/styles/theme';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 13 — Bulk import, Phase 2: "the tracer bullet" (issue #125).
 *
 * The Settings hub's **Library section**, from `page.SettingsPage.dc.html`:
 * the `Library` group heading over the `＋ Add a movie` and `⇪ Import from
 * spreadsheet` rows.
 *
 * 14 — Export, Phase 1: "the tracer bullet" (issue #137) draws the third row
 * the prototype always had, `⬇ Export to CSV`, _Back up library_ since log 94, and it leads to an overlay rather than a
 * route: the section holds whether the **Backup dialog** is open and mounts
 * it beside its rows, so closing it leaves the page where it was, with focus
 * back on the row. The app's first import of one feature's organism by
 * another: a section composing a dialog is fine; a feature importing another's
 * hook or wire would not be.
 *
 * Like `SettingsHeader`, the section owns where its rows lead: the maintainer
 * surface's only doors are here, and a page is composition only.
 *
 * 15 — Settings hub, Phase 1: "the tracer bullet" (issue #143) moves the
 * **Group heading** into the feature's shared `section.styles.ts`, the
 * furniture every **Settings group** draws with, so the Playback card's
 * heading and this one are one styled component rather than two copies.
 * The three rows are exactly as before.
 *
 * 30 — Library folders, Phase 1 (issue #268) adds a fourth row, second:
 * 📁 _Library folders_, with the line _The folders your movies and series are
 * kept in._ It pushed a page of its own until step 94 (issue #914) drew the
 * folders in this section, where they are now.
 *
 * 47 — Manage library, Phase 1 (issue #407) adds a fifth row, third: ☰
 * _Manage library_, with the line _Edit, clear or delete any title in your
 * library._, pushing the **Manage library page** at `/settings/library`.
 *
 * 94 — Library sync, Phase 4 (issue #914) adds the _Sync library_ button beside
 * the rows, so the section is drawn under the `SyncProvider`. What the button
 * does is `LibrarySection.sync.test.tsx`'s.
 */
let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** The `SyncProvider`'s own reads, which answer that nothing has run. */
const isSyncRead = (input: RequestInfo | URL) =>
  String(input).startsWith('/api/sync/');

/** Nothing has run, no folder is listed, and the library is a small one. */
const answerTo = (path: string): unknown => {
  if (isSyncRead(path)) return null;
  return path === '/api/library-folders' ? [] : { movieCount: 3 };
};

beforeEach(() => {
  // The dialog asks for the **Backup summary** on open; the section's tests
  // are not about the count, so every read answers a small library.
  fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockImplementation((input) =>
      Promise.resolve(okResponse(answerTo(String(input))))
    );
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderSection() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <ThemeProvider theme={theme}>
        <SnackbarProvider>
          <SyncProvider>
            <Routes>
              <Route path="/settings" element={<LibrarySection />} />
              <Route path="/import" element={<p>the import flow</p>} />
              <Route
                path="/settings/library"
                element={<p>the manage library page</p>}
              />
            </Routes>
          </SyncProvider>
        </SnackbarProvider>
        <LocationProbe />
      </ThemeProvider>
    </MemoryRouter>
  );
}

/** The section's rows, in order: every button that says what it leads to. */
const rows = () =>
  screen
    .getAllByRole('button')
    .filter((button) =>
      /spreadsheet|title in your library/.test(button.textContent ?? '')
    );
const manageRow = () => screen.getByRole('button', { name: /manage library/i });
const importRow = () =>
  screen.getByRole('button', { name: /import from spreadsheet/i });
const backupRow = () =>
  screen.getByRole('button', { name: /back up library/i });
const backupDialog = () =>
  screen.queryByRole('dialog', { name: 'Back up library' });

describe('LibrarySection', () => {
  it('is headed Library', () => {
    renderSection();

    expect(screen.getByText('Library')).toBeDefined();
  });

  it('draws its heading with the shared section furniture', () => {
    // The same styled component the other groups' headings are: rendered on
    // its own beside the section, it carries the same class.
    renderSection();
    const { container } = render(
      <ThemeProvider theme={theme}>
        <GroupHeading>Elsewhere</GroupHeading>
      </ThemeProvider>
    );
    const shared = container.firstElementChild as HTMLElement;

    const heading = screen.getByText('Library');
    expect(shared.className.length).toBeGreaterThan(0);
    expect(heading.className).toBe(shared.className);
    expect(getComputedStyle(heading).textTransform).toBe('uppercase');
  });

  it('draws exactly three rows: Manage library, Import from spreadsheet, Back up library', () => {
    renderSection();

    expect(rows()).toEqual([manageRow(), importRow(), backupRow()]);
    // Titles come in by Sync library, and folders have their card.
    expect(screen.queryByRole('button', { name: /add a title/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /^.?library folders/i })
    ).toBeNull();
  });

  it('draws each row with its glyph and its line', () => {
    renderSection();

    expect(screen.getByText('⇪')).toBeDefined();
    expect(
      screen.getByText('Add the titles in a spreadsheet to your library.')
    ).toBeDefined();
    expect(screen.getByText('⬇')).toBeDefined();
    expect(
      screen.getByText('Save your whole library out as a spreadsheet.')
    ).toBeDefined();
  });

  it('labels the last row Back up library', () => {
    renderSection();

    expect(screen.getByText('Back up library')).toBeDefined();
  });

  it('keeps the Backup dialog shut until the row is pressed', () => {
    renderSection();

    expect(backupDialog()).toBeNull();
    expect(
      fetchMock.mock.calls.filter(([input]) => /backup/.test(String(input)))
    ).toEqual([]);
  });

  it('draws the Manage library row first, with its glyph and its line', () => {
    renderSection();

    expect(rows()[0]).toBe(manageRow());
    expect(screen.getByText('☰')).toBeDefined();
    expect(
      screen.getByText('Edit, clear or delete any title in your library.')
    ).toBeDefined();
  });

  it('pushes the Manage library page from Manage library', () => {
    renderSection();

    fireEvent.click(manageRow());

    expect(pathname()).toBe('/settings/library');
    expect(screen.getByText('the manage library page')).toBeDefined();
  });

  it('lands on the import flow from Import from spreadsheet', () => {
    renderSection();

    fireEvent.click(importRow());

    expect(pathname()).toBe('/import');
    expect(screen.getByText('the import flow')).toBeDefined();
  });
});

describe('LibrarySection — the Backup row', () => {
  it('opens the Backup dialog over the page', () => {
    renderSection();

    fireEvent.click(backupRow());

    expect(backupDialog()).not.toBeNull();
    expect(
      within(backupDialog() as HTMLElement).getByRole('button', {
        name: 'Back up library',
      })
    ).toBeDefined();
  });

  it('navigates nowhere — the row leads to an overlay, not a route', () => {
    renderSection();

    fireEvent.click(backupRow());

    expect(pathname()).toBe('/settings');
    expect(screen.getByText('Library')).toBeDefined();
  });

  it('closes from Cancel and leaves the page where it was', () => {
    renderSection();
    fireEvent.click(backupRow());

    fireEvent.click(
      within(backupDialog() as HTMLElement).getByRole('button', {
        name: 'Cancel',
      })
    );

    expect(backupDialog()).toBeNull();
    expect(pathname()).toBe('/settings');
    expect(rows()).toHaveLength(3);
  });

  it('closes from the ✕', () => {
    renderSection();
    fireEvent.click(backupRow());

    fireEvent.click(
      within(backupDialog() as HTMLElement).getByRole('button', {
        name: 'Close',
      })
    );

    expect(backupDialog()).toBeNull();
  });

  it('closes from Escape', () => {
    renderSection();
    fireEvent.click(backupRow());

    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });

    expect(backupDialog()).toBeNull();
  });

  // 94, Library sync, Phase 18 (issue #930): the row by keyboard alone.
  it('is reached by Tab with the focus ring, and Enter opens the dialog', async () => {
    renderSection();
    const row = backupRow();

    for (let step = 0; document.activeElement !== row; step += 1) {
      if (step === 30) throw new Error('the row is never reached by Tab');
      await userEvent.tab();
    }
    expect(resolvedStyle(row, { focusVisible: true })['box-shadow']).toContain(
      '0 0 0 3px'
    );
    await userEvent.keyboard('{Enter}');

    expect(backupDialog()).not.toBeNull();
  });

  it('returns focus to the row once the dialog is closed', () => {
    renderSection();
    const row = backupRow();
    row.focus();
    fireEvent.click(row);
    expect(document.activeElement).toBe(backupDialog());

    fireEvent.click(
      within(backupDialog() as HTMLElement).getByRole('button', {
        name: 'Cancel',
      })
    );

    expect(document.activeElement).toBe(row);
  });

  it('opens again after being closed', () => {
    renderSection();
    fireEvent.click(backupRow());
    fireEvent.click(
      within(backupDialog() as HTMLElement).getByRole('button', {
        name: 'Cancel',
      })
    );

    fireEvent.click(backupRow());

    expect(backupDialog()).not.toBeNull();
  });
});
