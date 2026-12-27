import { mkdir, rename } from 'node:fs/promises';
import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { knowsTheLibrary } from '../test-support/knowsTheLibrary/knowsTheLibrary';
import {
  tinyJpeg,
  writePlayableClip,
} from '../test-support/mediaWriters/mediaWriters';
import { posterCard } from '../test-support/posterCard/posterCard';
import { saveTmdbKey } from '../test-support/saveTmdbKey/saveTmdbKey';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * The **Library sync** walk (issue #931): from the **Empty home** to the first
 * folder, away while it syncs, back by its notice to the review, and a second
 * sync cancelled and started again. The **Fake TMDB server** holds its answers
 * while the walk needs the run live, so nothing here races it.
 */

/** The app's own Back, the one a person presses. */
async function back(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Back', exact: true }).click();
}

const heading = (window: Page, name: string): Locator =>
  window.getByRole('heading', { level: 1, name });

/** The step line's active stage. */
const activeStep = (window: Page): Locator =>
  window.getByRole('list', { name: 'Steps' }).locator('[aria-current="step"]');

test('a first folder syncs while the family is elsewhere, is reviewed, and a later sync is cancelled', async ({
  launch,
  sandbox,
}) => {
  const ffmpeg = sandbox.env.FAMILYFLIX_FFMPEG_PATH;
  const { series } = sandbox.libraryFolders;
  // A film dropped loose at the top of the folder.
  const loose = join(series, 'Heat (1995).mp4');
  await writePlayableClip(ffmpeg, loose);

  const server = await knowsTheLibrary(await tinyJpeg(ffmpeg));
  try {
    const { window } = await launch({ tmdbOrigin: server.origin });

    // The empty home, and its one way on: Settings, in the folder field.
    await waitOutIntro(window);
    await window.getByRole('button', { name: 'Add a folder' }).click();
    await expect(heading(window, 'Settings')).toBeVisible();
    const field = window.getByRole('textbox', { name: 'Add a folder' });
    await expect(field).toBeFocused();
    await expect(window.getByText('Add a folder to start.')).toBeVisible();
    await saveTmdbKey(window);

    // The folder, typed; Enter adds it, and adding it starts the sync.
    server.hold();
    await field.fill(series);
    await field.press('Enter');
    await expect(window.getByText(series, { exact: true })).toBeVisible();
    await expect(window.getByText('Fetching details…')).toBeVisible();

    // The run's own screen; Back leaves it running.
    await window.getByRole('button', { name: 'View progress' }).click();
    await expect(heading(window, 'Sync library')).toBeVisible();
    await expect(activeStep(window)).toContainText('Fetching details');
    await expect(
      window.getByText('Details for 0 of 2 new titles')
    ).toBeVisible();
    await window.getByRole('button', { name: 'Back to Settings' }).click();
    await expect(
      window.getByRole('button', { name: 'View progress' })
    ).toBeVisible();
    await back(window);

    // It ends while the home is up, and its notice leads to the review.
    server.release();
    const notice = window
      .getByRole('status')
      .filter({ hasText: '2 titles added. 2 need attention.' });
    await expect(notice).toBeVisible();
    await notice.getByRole('button', { name: 'View' }).click();
    await expect(notice).toBeHidden();
    await expect(heading(window, 'Sync library')).toBeVisible();

    // One Problem to fix in the folder, one to match on TMDB.
    const inFolders = window.getByRole('region', { name: 'In your folders' });
    await expect(
      inFolders.getByText(/^This video is loose in .*It needs its own folder/)
    ).toBeVisible();
    await inFolders.getByRole('button', { name: /^Skip/ }).click();
    await expect(inFolders).toBeHidden();
    await window
      .getByRole('region', { name: 'Matches on TMDB' })
      .getByRole('button', { name: /^Tidewater.*Drama/ })
      .click();
    await expect(window.getByText('Match saved.')).toBeVisible();
    await expect(window.getByText('All done')).toBeVisible();
    await window.getByRole('button', { name: 'Done', exact: true }).click();
    await expect(heading(window, 'Settings')).toBeVisible();

    // The loose film given its own folder, as the review asked.
    await mkdir(join(series, 'Heat (1995)'));
    await rename(loose, join(series, 'Heat (1995)', 'Heat (1995).mp4'));

    // Synced again, and cancelled while its details are fetched.
    server.hold();
    await window.getByRole('button', { name: 'Sync library' }).click();
    await expect(activeStep(window)).toContainText('Fetching details');
    await window.getByRole('button', { name: 'Cancel', exact: true }).click();
    const cancelled = window
      .getByRole('status')
      .filter({ hasText: 'Sync cancelled' });
    await expect(cancelled).toContainText(
      'The new titles are in your library, some without their details. Fetch them from Manage library.'
    );
    server.release();

    // What it added was kept, so the next one has nothing to add.
    await window.getByRole('button', { name: 'Sync library' }).click();
    await expect(
      window.getByRole('status').filter({ hasText: 'Everything is up to date' })
    ).toBeVisible();
    await window.getByRole('button', { name: 'Done', exact: true }).click();
    await back(window);
    await expect(posterCard(window, 'Heat')).toBeVisible();
  } finally {
    server.release();
    await server.close();
  }
});
