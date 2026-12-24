import { mkdir, readFile, rename, rm } from 'node:fs/promises';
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

/** Where a Library folder keeps its **Library sheet**. */
const SHEET = join('_meta', 'familyflix-library.csv');

/** Further than the player's **Tick threshold** of 5 seconds. */
const PAST_A_TICK_SECONDS = 6;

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

/** Settings → _Import from spreadsheet_, `sheet` picked with its _Browse…_. */
async function pickSpreadsheet(
  window: Page,
  electronApp: ElectronApplication,
  sheet: string
): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window
    .getByRole('button', { name: /^Import from spreadsheet/ })
    .click();

  const browse = window.getByRole('button', { name: 'Browse…' });
  await expect(browse).toHaveCount(2);
  await stubFolderDialog(electronApp, [sheet]);
  await browse.first().click();
  await expect(window.getByLabel('Spreadsheet')).toHaveValue(sheet);
}

/**
 * The spreadsheet import as the parents do it: the Movies folder's own
 * **Library sheet** picked, the drive's folders linked (Movies and Series
 * unless told otherwise), and the import run to its review. Every other folder
 * is read by its own sheet.
 */
async function importFromSpreadsheet(
  window: Page,
  electronApp: ElectronApplication,
  drive: string,
  names: string[] = ['movies', 'series']
): Promise<void> {
  await pickSpreadsheet(window, electronApp, join(drive, 'movies', SHEET));

  const folders = names.map((name) => join(drive, name));
  await stubFolderDialog(electronApp, folders);
  await window.getByRole('button', { name: 'Browse…' }).last().click();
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

/** The review's activity log opened, its last word on the run read. */
async function expectLogged(window: Page, line: string): Promise<void> {
  await window.getByRole('button', { name: /^Activity log/ }).click();
  await expect(window.getByText(line)).toBeVisible();
}

/** The review left for the home. */
async function finish(window: Page): Promise<void> {
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();
}

const currentTime = (window: Page): Promise<number> =>
  window
    .locator('video')
    .evaluate((video: HTMLVideoElement) => video.currentTime);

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

/**
 * Two movie folders and one sheet picked: the other folder is read by its own,
 * so its film is not one that no row names. Its sheet picked after is the same
 * library again.
 */
test('two movie folders import from either sheet, nothing asked and nothing twice', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
  await mkdir(join(mine, 'more-movies', 'Heat (1995)'), { recursive: true });
  const ffmpeg = sandbox.env.FAMILYFLIX_FFMPEG_PATH;
  await writePlayableClip(
    ffmpeg,
    join(mine, 'more-movies', 'Heat (1995)', 'heat.mp4')
  );
  const names = ['movies', 'more-movies', 'series'];
  const server = await knowsTheLibrary(await tinyJpeg(ffmpeg));
  try {
    const maintainer = await launch({ tmdbOrigin: server.origin });
    await waitOutIntro(maintainer.window);
    await linkAndScan(
      maintainer.window,
      maintainer.electronApp,
      names.map((name) => join(mine, name))
    );
    await syncTheLibrary(maintainer.window);
    await quit(maintainer);
  } finally {
    await server.close();
  }

  await rename(mine, theirs);
  const { electronApp, window } = await launch({
    env: await anotherPc(sandbox, 'their-pc'),
  });
  await waitOutIntro(window);
  await importFromSpreadsheet(window, electronApp, theirs, names);
  await expect(window.getByText('All done')).toBeVisible();
  await expectLogged(window, 'Import complete: 5 imported, 0 need attention.');
  await finish(window);
  for (const title of ['Die Hard', 'Amelie', 'Heat']) {
    await expect(posterCard(window, title)).toBeVisible();
  }

  await pickSpreadsheet(
    window,
    electronApp,
    join(theirs, 'more-movies', SHEET)
  );
  await window.getByRole('button', { name: 'Start import' }).click();
  await expect(window.getByText('All done')).toBeVisible();
  await expectLogged(window, 'Import complete: 0 imported, 0 need attention.');
});

/**
 * The drive topped up and Synced while it was away, and a film hearted on the
 * parents' PC before they scan it: the drive's **Foreign sheet** outlives the
 * heart, and the scan still brings the new film in with its details.
 */
test('a heart before the scan costs a topped-up drive nothing', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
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
    await finish(again.window);
    await again.window.getByRole('button', { name: 'Settings' }).click();
    await again.window
      .getByRole('button', { name: /^Sync metadata & posters/ })
      .click();
    await again.window.getByRole('button', { name: 'Start sync' }).click();
    await expect(
      again.window.getByRole('button', { name: 'Done', exact: true })
    ).toBeVisible();
    await quit(again);

    // The heart, and the app closed: that is when a waiting sheet is written.
    await rename(mine, theirs);
    const sheet = join(theirs, 'movies', SHEET);
    const synced = await readFile(sheet, 'utf8');
    expect(synced).toContain('Heat, as TMDB tells it.');
    const hearts = await launch({ env });
    await waitOutOpening(hearts.window);
    await posterCard(hearts.window, 'Die Hard').click();
    const saved = hearts.window.waitForResponse(
      (response) => response.request().method() !== 'GET'
    );
    await hearts.window
      .getByRole('button', { name: 'Add to Favorites' })
      .click();
    expect((await saved).ok()).toBe(true);
    await quit(hearts);
    expect(await readFile(sheet, 'utf8')).toBe(synced);

    const last = await launch({ env });
    const { window } = last;
    await waitOutOpening(window);
    await scanAllFolders(window);
    await expect(window.getByText('All done')).toBeVisible();
    await expectLogged(window, 'Scan complete: 1 imported, 0 need attention.');
    await finish(window);
    await posterCard(window, 'Heat').click();
    await expect(
      window.getByText('Heat, as TMDB tells it.').first()
    ).toBeVisible();
    await expect(window.getByText('A. Director').first()).toBeVisible();

    // Read, the sheet is theirs to write again: the film and the heart.
    await quit(last);
    const written = await readFile(sheet, 'utf8');
    expect(written).toContain('Heat, as TMDB tells it.');
    expect(written).not.toBe(synced);
  } finally {
    await server.close();
  }
});

/**
 * The drive's path changed after the import, which no spec can do by its
 * letter: its folders added again are the ones already listed, **Relocated**,
 * so a film half watched resumes where it was left.
 */
test('a moved drive added again keeps its films and where they were left', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
  await writePlayableClip(
    sandbox.env.FAMILYFLIX_FFMPEG_PATH,
    join(mine, 'movies', DIE_HARD)
  );
  const names = ['movies', 'series'];
  const before = await launch();
  await waitOutIntro(before.window);
  await linkAndScan(
    before.window,
    before.electronApp,
    names.map((name) => join(mine, name))
  );
  await posterCard(before.window, 'Die Hard').click();
  await before.window
    .getByRole('button', { name: 'Play', exact: true })
    .click();
  await expect
    .poll(() => currentTime(before.window), { timeout: 30_000 })
    .toBeGreaterThan(PAST_A_TICK_SECONDS);
  // The Chrome hides while the film plays: a pointer move draws it first.
  await before.window.mouse.move(200, 200);
  await before.window.mouse.move(240, 240);
  await before.window
    .getByRole('button', { name: 'Back', exact: true })
    .click();
  await expect(
    before.window.getByRole('button', { name: /^Resume/ })
  ).toBeVisible();
  await quit(before);

  await rename(mine, theirs);
  const { electronApp, window } = await launch();
  await waitOutOpening(window);
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  // The Folder row's path and the peek's root both name a folder.
  for (const name of names) {
    await expect(window.getByText(join(mine, name)).first()).toBeVisible();
  }
  await stubFolderDialog(
    electronApp,
    names.map((name) => join(theirs, name))
  );
  await window.getByRole('button', { name: 'Browse…' }).click();
  for (const name of names) {
    await expect(
      window.getByText(join(theirs, name), { exact: true }).first()
    ).toBeVisible();
  }
  // Each row is redrawn in place, so none is left under the old path.
  await window.reload();
  await waitOutOpening(window);
  await expect(
    window.getByText(join(theirs, 'movies'), { exact: true }).first()
  ).toBeVisible();
  for (const name of names) {
    await expect(window.getByText(join(mine, name))).toHaveCount(0);
  }

  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await window.getByRole('button', { name: /^Back/ }).click();
  await posterCard(window, 'Die Hard').click();
  await window.getByRole('button', { name: /^Resume/ }).click();
  await expect
    .poll(() => currentTime(window))
    .toBeGreaterThan(PAST_A_TICK_SECONDS - 1);
});
