import { expect, type ElectronApplication, type Page } from '@playwright/test';

import { stubFolderDialog } from '../stubFolderDialog/stubFolderDialog';

/**
 * Settings → Manage library → Library folders: `folders` linked through a stubbed _Browse…_,
 * each shown in the list, then scanned and finished onto the home.
 */
export async function linkAndScan(
  window: Page,
  electronApp: ElectronApplication,
  folders: string[]
): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /Manage library/ }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await expect(
    window.getByRole('heading', { name: 'Library folders' })
  ).toBeVisible();

  await stubFolderDialog(electronApp, folders);
  await window.getByRole('button', { name: 'Browse…' }).click();
  for (const folder of folders) {
    await expect(window.getByText(folder)).toBeVisible();
  }

  await window.getByRole('button', { name: 'Scan new folders' }).click();
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();
}
