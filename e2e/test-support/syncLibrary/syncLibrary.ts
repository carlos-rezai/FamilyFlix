import { expect, type ElectronApplication, type Page } from '@playwright/test';

import { stubFolderDialog } from '../stubFolderDialog/stubFolderDialog';

/** A key of TMDB's shape: 32 hex digits. */
const TMDB_KEY = '0123456789abcdef0123456789abcdef';

export interface SyncLibraryOptions {
  /** How many titles the run is to add. */
  added: number;
  /**
   * Folders linked first through a stubbed _Browse…_, which starts the run.
   * Without, _Sync library_ is pressed over the folders already linked.
   */
  link?: { electronApp: ElectronApplication; folders: string[] };
  /**
   * Save a TMDB key first, so what is added gets its details, against the
   * `knowsTheLibrary` Fake TMDB server: the run is to end on Tidewater's two
   * matches, and the English show is picked.
   */
  withDetails?: boolean;
}

/**
 * From the home, one whole **Library sync** in Settings, its end read on its
 * own screen, and back to the home. A run without `withDetails` is to leave
 * nothing that needs attention.
 */
export async function syncLibrary(
  window: Page,
  { added, link, withDetails = false }: SyncLibraryOptions
): Promise<void> {
  const headline = added === 1 ? '1 title added' : `${added} titles added`;
  await window.getByRole('button', { name: 'Settings' }).click();
  if (withDetails) await saveKey(window);

  if (link !== undefined) {
    await stubFolderDialog(link.electronApp, link.folders);
    await window.getByRole('button', { name: 'Browse…' }).click();
    for (const folder of link.folders) {
      await expect(window.getByText(folder, { exact: true })).toBeVisible();
    }
    // The run ends while Settings is up, so its notice leads to its screen.
    await expect(window.getByText(headline)).toBeVisible();
    await window.getByRole('button', { name: 'View', exact: true }).click();
  } else {
    await window.getByRole('button', { name: 'Sync library' }).click();
  }
  await expect(
    window.getByRole('heading', { level: 1, name: 'Sync library' })
  ).toBeVisible();

  if (!withDetails) {
    await expect(
      window.getByRole('status').filter({ hasText: headline })
    ).toBeVisible();
    await window.getByRole('button', { name: 'View library' }).click();
    return;
  }

  // The review: of Tidewater's two, the English show is the drama.
  await expect(window.getByText('needs your attention')).toBeVisible();
  await window.getByRole('button', { name: /^Tidewater.*Drama/ }).click();
  await expect(window.getByText('All done')).toBeVisible();
  await window.getByRole('button', { name: 'Done', exact: true }).click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Settings' })
  ).toBeVisible();
  await window.getByRole('button', { name: /^Back/ }).click();
}

/** Settings → Network: the key accepted, and TMDB reachable. */
async function saveKey(window: Page): Promise<void> {
  await window.getByLabel('TMDB API key').fill(TMDB_KEY);
  await window.getByRole('button', { name: 'Test connection' }).click();
  await expect(window.getByText('Connected to TMDB.')).toBeVisible();
  await expect(window.getByText('Connected', { exact: true })).toBeVisible();
}
