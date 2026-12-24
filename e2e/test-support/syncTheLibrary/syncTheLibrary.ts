import { expect, type Page } from '@playwright/test';

/** A key of TMDB's shape: 32 hex digits. */
const TMDB_KEY = '0123456789abcdef0123456789abcdef';

/**
 * Settings → Network, then a Sync of everything missing: the TMDB key saved
 * and accepted, and Tidewater's Decision settled on the English show, against
 * the `knowsTheLibrary` Fake TMDB server. Ends on Settings.
 */
export async function syncTheLibrary(window: Page): Promise<void> {
  // Settings → Network: the key accepted, and TMDB reachable.
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByLabel('TMDB API key').fill(TMDB_KEY);
  await window.getByRole('button', { name: 'Test connection' }).click();
  await expect(window.getByText('Connected to TMDB.')).toBeVisible();
  await expect(window.getByText('Connected', { exact: true })).toBeVisible();

  // Sync everything that is missing.
  await window
    .getByRole('button', { name: /^Sync metadata & posters/ })
    .click();
  await window.getByRole('button', { name: 'Start sync' }).click();

  // Review: Tidewater's Decision settled on the English show.
  await expect(window.getByText('need your decision')).toBeVisible();
  await window.getByRole('button', { name: /^Tidewater.*\bEN\b/ }).click();
  await expect(window.getByText('Match saved.')).toBeVisible();
  await expect(window.getByText('All done')).toBeVisible();
  await window.getByRole('button', { name: 'Done', exact: true }).click();
}
