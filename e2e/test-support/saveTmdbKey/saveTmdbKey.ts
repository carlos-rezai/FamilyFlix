import { expect, type Page } from '@playwright/test';

/** A key of TMDB's shape: 32 hex digits. */
const TMDB_KEY = '0123456789abcdef0123456789abcdef';

/** In Settings already, under Network: the key accepted, and TMDB reachable. */
export async function saveTmdbKey(window: Page): Promise<void> {
  await window.getByLabel('TMDB API key').fill(TMDB_KEY);
  await window.getByRole('button', { name: 'Test connection' }).click();
  await expect(window.getByText('Connected to TMDB.')).toBeVisible();
  await expect(window.getByText('Connected', { exact: true })).toBeVisible();
}
