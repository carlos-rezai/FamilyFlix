import type { ElectronApplication } from '@playwright/test';

/**
 * Replaces `dialog.showOpenDialog` in main's process with one answering
 * `paths`, as if the user picked them. Call it before the _Browse…_ press:
 * main's handlers look the dialog up at press time, so the stub is what they
 * find. It answers every later open too, until the app closes.
 */
export async function stubFolderDialog(
  electronApp: ElectronApplication,
  paths: string[]
): Promise<void> {
  await electronApp.evaluate(({ dialog }, filePaths) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths });
  }, paths);
}
