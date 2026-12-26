import type { Page } from '@playwright/test';

/** Settings → Manage library → Library folders → _Scan all folders_. */
export async function scanAllFolders(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /Manage library/ }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await window.getByRole('button', { name: 'Scan all folders' }).click();
}
