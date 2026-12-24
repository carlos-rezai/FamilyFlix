import { mkdir, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { ElectronApplication, Page } from '@playwright/test';

import { anotherPc } from '../test-support/anotherPc/anotherPc';
import { test, expect } from '../test-support/appTest/appTest';
import { expectArtLoaded } from '../test-support/expectArtLoaded/expectArtLoaded';
import { knowsTheLibrary } from '../test-support/knowsTheLibrary/knowsTheLibrary';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import {
  tinyJpeg,
  writePlayableClip,
} from '../test-support/mediaWriters/mediaWriters';
import { posterCard } from '../test-support/posterCard/posterCard';
import type { SpecSandbox } from '../test-support/specSandbox/specSandbox';
import { stubFolderDialog } from '../test-support/stubFolderDialog/stubFolderDialog';
import { syncTheLibrary } from '../test-support/syncTheLibrary/syncTheLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';
import { waitOutOpening } from '../test-support/waitOutOpening/waitOutOpening';

const DIE_HARD = join('Die Hard (1988)', 'Die.Hard.1988.1080p.mp4');

/** The drive as the maintainer's PC sees it, then as the parents' does. */
const drives = (sandbox: SpecSandbox) => ({
  mine: join(sandbox.root, 'libraries'),
  theirs: join(sandbox.root, 'drive-on-their-pc'),
});

/** Takes every picture off the drive, so any seen later is TMDB's. */
async function withoutArt({ libraryFolders }: SpecSandbox): Promise<void> {
  const { movies, series } = libraryFolders;
  for (const images of [
    join(movies, 'Die Hard (1988)', 'Images'),
    join(movies, 'Amelie (2001)', 'Images'),
    join(series, 'Tidewater (2018)', 'Season 01', 'Images'),
  ]) {
    await rm(images, { recursive: true });
  }
}

/**
 * Settings → _Import from spreadsheet_ as the parents do it: the Movies
 * folder's own **Library sheet** picked, both folders linked, and the import
 * run to its review. The Series folder is read by its own sheet.
 */
async function importFromSpreadsheet(
  window: Page,
  electronApp: ElectronApplication,
  drive: string
): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window
    .getByRole('button', { name: /^Import from spreadsheet/ })
    .click();

  const browse = window.getByRole('button', { name: 'Browse…' });
  await expect(browse).toHaveCount(2);
  const sheet = join(drive, 'movies', '_meta', 'familyflix-library.csv');
  await stubFolderDialog(electronApp, [sheet]);
  await browse.first().click();
  await expect(window.getByLabel('Spreadsheet')).toHaveValue(sheet);

  const folders = [join(drive, 'movies'), join(drive, 'series')];
  await stubFolderDialog(electronApp, folders);
  await browse.last().click();
  for (const folder of folders) {
    await expect(window.getByText(folder, { exact: true })).toBeVisible();
  }
  await window.getByRole('button', { name: 'Start import' }).click();
}

/** Settings → Library folders → _Scan all folders_. */
async function scanAllFolders(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await window.getByRole('button', { name: 'Scan all folders' }).click();
}

/**
 * The **Drive handover**: a drive Synced on the maintainer's PC, which is
 * closed the moment the Sync is done, opened on a second PC with a library of
 * its own, under another path and with TMDB out of reach.
 */
test('a Synced drive gives a PC with no internet every title and picture', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
  await withoutArt(sandbox);
  const ffmpeg = sandbox.env.FAMILYFLIX_FFMPEG_PATH;
  await writePlayableClip(ffmpeg, join(mine, 'movies', DIE_HARD));
  const server = await knowsTheLibrary(await tinyJpeg(ffmpeg));

  try {
    const maintainer = await launch({ tmdbOrigin: server.origin });
    await waitOutIntro(maintainer.window);
    await linkAndScan(maintainer.window, maintainer.electronApp, [
      join(mine, 'movies'),
      join(mine, 'series'),
    ]);
    await syncTheLibrary(maintainer.window);
    await quit(maintainer);
  } finally {
    await server.close();
  }

  await rename(mine, theirs);
  // The closed server's origin: nothing answers there, so TMDB is offline.
  const { electronApp, window } = await launch({
    env: await anotherPc(sandbox, 'their-pc'),
    tmdbOrigin: server.origin,
  });
  await waitOutIntro(window);
  await importFromSpreadsheet(window, electronApp, theirs);

  // Nothing is asked of them.
  await expect(window.getByText('All done')).toBeVisible();
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();

  for (const title of ['Die Hard', 'Amelie']) {
    await expectArtLoaded(posterCard(window, title));
  }

  // A show settled by hand: its poster, details, Season poster and Stills.
  await window.getByRole('button', { name: 'Series', exact: true }).click();
  for (const title of ['Harbor & Vine', 'Tidewater']) {
    await expectArtLoaded(posterCard(window, title));
  }
  await posterCard(window, 'Tidewater').click();
  await expect(
    window.getByText('Tidewater, as TMDB tells it.').first()
  ).toBeVisible();
  const season = window.getByRole('button', { name: /Season 1/ });
  await expectArtLoaded(season);
  await season.click();
  await expect(window.getByText('Low Water').first()).toBeVisible();
  for (const still of ['S01E01', 'S01E02']) {
    await expect
      .poll(() =>
        window
          .locator(`img[src*="${still}"]`)
          .first()
          .evaluate((image: HTMLImageElement) => image.naturalWidth)
      )
      .toBeGreaterThan(0);
  }

  // A film: its details, and it plays off the drive.
  const back = window.getByRole('button', { name: /^Back/ });
  await back.click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Tidewater' })
  ).toBeVisible();
  await back.click();
  await window.getByRole('button', { name: 'Movies', exact: true }).click();
  await posterCard(window, 'Die Hard').click();
  await expect(
    window.getByText('Die Hard, as TMDB tells it.').first()
  ).toBeVisible();
  await expect(window.getByText('A. Director').first()).toBeVisible();
  await window.getByRole('button', { name: 'Play', exact: true }).click();
  await expect
    .poll(() =>
      window
        .locator('video')
        .evaluate((video: HTMLVideoElement) => video.currentTime)
    )
    .toBeGreaterThan(0);
});

/**
 * The drive taken back, a film added and Synced, and handed over again: the
 * parents' _Scan all folders_ brings in that film alone, its poster with it.
 */
test('a drive topped up later brings only the new film', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
  await withoutArt(sandbox);
  const ffmpeg = sandbox.env.FAMILYFLIX_FFMPEG_PATH;
  const server = await knowsTheLibrary(await tinyJpeg(ffmpeg));

  try {
    const online = { tmdbOrigin: server.origin };
    const maintainer = await launch(online);
    await waitOutIntro(maintainer.window);
    await linkAndScan(maintainer.window, maintainer.electronApp, [
      join(mine, 'movies'),
      join(mine, 'series'),
    ]);
    await syncTheLibrary(maintainer.window);
    await quit(maintainer);

    await rename(mine, theirs);
    const env = await anotherPc(sandbox, 'their-pc');
    const first = await launch({ env });
    await waitOutIntro(first.window);
    await importFromSpreadsheet(first.window, first.electronApp, theirs);
    await expect(first.window.getByText('All done')).toBeVisible();
    await quit(first);

    await rename(theirs, mine);
    await mkdir(join(mine, 'movies', 'Heat (1995)'));
    await writePlayableClip(
      ffmpeg,
      join(mine, 'movies', 'Heat (1995)', 'heat.mp4')
    );
    const again = await launch(online);
    await waitOutOpening(again.window);
    await scanAllFolders(again.window);
    await again.window
      .getByRole('button', { name: 'Finish and go to library' })
      .click();
    await again.window.getByRole('button', { name: 'Settings' }).click();
    await again.window
      .getByRole('button', { name: /^Sync metadata & posters/ })
      .click();
    await again.window.getByRole('button', { name: 'Start sync' }).click();
    await expect(
      again.window.getByRole('button', { name: 'Done', exact: true })
    ).toBeVisible();
    await quit(again);

    await rename(mine, theirs);
    const { window } = await launch({ env });
    await waitOutOpening(window);
    await scanAllFolders(window);
    await expect(window.getByText('All done')).toBeVisible();
    await window.getByRole('button', { name: /^Activity log/ }).click();
    await expect(
      window.getByText('Scan complete: 1 imported, 0 need attention.')
    ).toBeVisible();
    await window
      .getByRole('button', { name: 'Finish and go to library' })
      .click();
    await expectArtLoaded(posterCard(window, 'Heat'));
  } finally {
    await server.close();
  }
});
