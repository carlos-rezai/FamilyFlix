import { mkdir, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

import type { ElectronApplication, Page } from '@playwright/test';

import { anotherPc } from '../test-support/anotherPc/anotherPc';
import {
  test,
  expect,
  type AppFixtures,
} from '../test-support/appTest/appTest';
import { expectArtLoaded } from '../test-support/expectArtLoaded/expectArtLoaded';
import { knowsTheLibrary } from '../test-support/knowsTheLibrary/knowsTheLibrary';
import {
  tinyJpeg,
  writePlayableClip,
} from '../test-support/mediaWriters/mediaWriters';
import { posterCard } from '../test-support/posterCard/posterCard';
import type {
  SandboxEnv,
  SpecSandbox,
} from '../test-support/specSandbox/specSandbox';
import { stubFolderDialog } from '../test-support/stubFolderDialog/stubFolderDialog';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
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

/**
 * The drive's folders linked over the wire. Linked in Settings, each would be
 * synced at once and leave the spreadsheet nothing to add.
 */
async function linkFolders(
  window: Page,
  drive: string,
  names: string[]
): Promise<void> {
  const statuses = await window.evaluate(
    async (paths) => {
      const answers: number[] = [];
      for (const path of paths) {
        const response = await fetch('/api/library-folders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ path }),
        });
        answers.push(response.status);
      }
      return answers;
    },
    names.map((name) => join(drive, name))
  );
  expect(statuses).toEqual(names.map(() => 201));
}

/**
 * Settings → _Import from spreadsheet_, `sheet` picked with _Choose file…_ and
 * the import run to its end, with nothing asked: it `added` so many titles.
 */
async function importSheet(
  window: Page,
  electronApp: ElectronApplication,
  sheet: string,
  added: number
): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window
    .getByRole('button', { name: /^Import from spreadsheet/ })
    .click();

  await stubFolderDialog(electronApp, [sheet]);
  await window.getByRole('button', { name: 'Choose file…' }).click();
  await expect(window.getByLabel('Spreadsheet')).toHaveValue(sheet);
  await window.getByRole('button', { name: 'Start import' }).click();

  // The done face, which a run that needs attention never draws.
  await expect(
    window.getByRole('status').filter({
      hasText:
        added === 0 ? 'Everything is up to date' : `${added} titles added`,
    })
  ).toBeVisible();
  await expect(window.getByText(` from ${sheet}.`)).toBeVisible();
  await expect(window.getByText('Needs attention')).toHaveCount(0);
}

/**
 * The spreadsheet import on the parents' PC: the drive's folders linked (Movies
 * and Series unless told otherwise) and the Movies folder's own **Library
 * sheet** picked. Every other folder is read by its own sheet.
 */
async function importFromSpreadsheet(
  window: Page,
  electronApp: ElectronApplication,
  drive: string,
  added: number,
  names: string[] = ['movies', 'series']
): Promise<void> {
  await linkFolders(window, drive, names);
  await importSheet(window, electronApp, join(drive, 'movies', SHEET), added);
}

const currentTime = (window: Page): Promise<number> =>
  window
    .locator('video')
    .evaluate((video: HTMLVideoElement) => video.currentTime);

/**
 * The drive synced on the maintainer's PC, imported on the parents', taken
 * back, topped up with Heat and synced again: it lies at the maintainer's path,
 * both apps closed. Answers the parents' PC's environment, to launch it again.
 */
async function toppedUpDrive(
  { launch, quit, sandbox }: Pick<AppFixtures, 'launch' | 'quit' | 'sandbox'>,
  tmdbOrigin: string
): Promise<SandboxEnv> {
  const { mine, theirs } = drives(sandbox);
  const maintainer = await launch({ tmdbOrigin });
  await waitOutIntro(maintainer.window);
  await syncLibrary(maintainer.window, {
    added: 4,
    link: {
      electronApp: maintainer.electronApp,
      folders: [join(mine, 'movies'), join(mine, 'series')],
    },
    withDetails: true,
  });
  await quit(maintainer);

  await rename(mine, theirs);
  const env = await anotherPc(sandbox, 'their-pc');
  const first = await launch({ env });
  await waitOutIntro(first.window);
  await importFromSpreadsheet(first.window, first.electronApp, theirs, 4);
  await quit(first);

  await rename(theirs, mine);
  await mkdir(join(mine, 'movies', 'Heat (1995)'));
  await writePlayableClip(
    sandbox.env.FAMILYFLIX_FFMPEG_PATH,
    join(mine, 'movies', 'Heat (1995)', 'heat.mp4')
  );
  const again = await launch({ tmdbOrigin });
  await waitOutOpening(again.window);
  await syncLibrary(again.window, { added: 1 });
  await quit(again);
  return env;
}

/**
 * The **Drive handover**: a drive synced on the maintainer's PC, which is
 * closed the moment the sync is done, opened on a second PC with a library of
 * its own, under another path and with TMDB out of reach.
 */
test('a synced drive gives a PC with no internet every title and picture', async ({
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
    await syncLibrary(maintainer.window, {
      added: 4,
      link: {
        electronApp: maintainer.electronApp,
        folders: [join(mine, 'movies'), join(mine, 'series')],
      },
      withDetails: true,
    });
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
  await importFromSpreadsheet(window, electronApp, theirs, 4);
  await window.getByRole('button', { name: 'View library' }).click();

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
  await expect.poll(() => currentTime(window)).toBeGreaterThan(0);
});

/**
 * The drive taken back, a film added and synced, and handed over again: the
 * parents' _Sync library_ brings in that film alone, its poster with it.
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
    const env = await toppedUpDrive({ launch, quit, sandbox }, server.origin);

    await rename(mine, theirs);
    const { window } = await launch({ env });
    await waitOutOpening(window);
    await syncLibrary(window, { added: 1 });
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
    await syncLibrary(maintainer.window, {
      added: 5,
      link: {
        electronApp: maintainer.electronApp,
        folders: names.map((name) => join(mine, name)),
      },
      withDetails: true,
    });
    await quit(maintainer);
  } finally {
    await server.close();
  }

  await rename(mine, theirs);
  const { electronApp, window } = await launch({
    env: await anotherPc(sandbox, 'their-pc'),
  });
  await waitOutIntro(window);
  await importFromSpreadsheet(window, electronApp, theirs, 5, names);
  await window.getByRole('button', { name: 'View library' }).click();
  for (const title of ['Die Hard', 'Amelie', 'Heat']) {
    await expect(posterCard(window, title)).toBeVisible();
  }

  await importSheet(window, electronApp, join(theirs, 'more-movies', SHEET), 0);
});

/**
 * The drive topped up and synced while it was away, and a film hearted on the
 * parents' PC before they sync it: the drive's **Foreign sheet** outlives the
 * heart, and the sync still brings the new film in with its details.
 */
test('a heart before the sync costs a topped-up drive nothing', async ({
  launch,
  quit,
  sandbox,
}) => {
  const { mine, theirs } = drives(sandbox);
  const ffmpeg = sandbox.env.FAMILYFLIX_FFMPEG_PATH;
  const server = await knowsTheLibrary(await tinyJpeg(ffmpeg));

  try {
    const env = await toppedUpDrive({ launch, quit, sandbox }, server.origin);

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
    await syncLibrary(window, { added: 1 });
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
  await syncLibrary(before.window, {
    added: 4,
    link: {
      electronApp: before.electronApp,
      folders: names.map((name) => join(mine, name)),
    },
  });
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
  for (const name of names) {
    await expect(
      window.getByText(join(mine, name), { exact: true })
    ).toBeVisible();
  }
  await stubFolderDialog(
    electronApp,
    names.map((name) => join(theirs, name))
  );
  await window.getByRole('button', { name: 'Browse…' }).click();
  for (const name of names) {
    await expect(
      window.getByText(join(theirs, name), { exact: true })
    ).toBeVisible();
  }
  // Each row is redrawn in place, so none is left under the old path.
  await window.reload();
  await waitOutOpening(window);
  await expect(
    window.getByText(join(theirs, 'movies'), { exact: true })
  ).toBeVisible();
  for (const name of names) {
    await expect(window.getByText(join(mine, name))).toHaveCount(0);
  }

  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await posterCard(window, 'Die Hard').click();
  await window.getByRole('button', { name: /^Resume/ }).click();
  await expect
    .poll(() => currentTime(window))
    .toBeGreaterThan(PAST_A_TICK_SECONDS - 1);
});
