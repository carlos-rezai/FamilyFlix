import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/** The folder's three films: the fixture's two, and one of the spec's own. */
const FILMS = [
  { folder: 'Amelie (2001)', title: 'Amelie', video: 'Amelie.mp4' },
  {
    folder: 'Die Hard (1988)',
    title: 'Die Hard',
    video: 'Die.Hard.1988.1080p.mp4',
  },
  {
    folder: 'Paper Moons (1999)',
    title: 'Paper Moons',
    video: 'Paper.Moons.1999.mp4',
  },
];

/** Further than the player's **Tick threshold** of 5 seconds. */
const PAST_A_TICK_SECONDS = 8;

/** A **Library sheet** giving every film the **Sheet resume point**. */
const IN_PROGRESS_SHEET = [
  'Type,Folder,Title,Status',
  ...FILMS.map(({ folder, title }) => `Movie,${folder},${title},In progress`),
  '',
].join('\n');

const continueRow = (window: Page): Locator =>
  window.getByRole('region', { name: 'Continue Watching' });

const removeButton = (window: Page, title: string): Locator =>
  continueRow(window).getByRole('button', {
    name: `Remove “${title}” from Continue Watching`,
  });

/** The snackbar one removal raised, among those standing. */
const removedNotice = (window: Page, title: string): Locator =>
  window
    .getByRole('status')
    .filter({ hasText: `Removed “${title}” from Continue Watching.` });

/** The row's cards in order, by name; read while the row isn't edited. */
const cardTitles = (window: Page): Promise<string[]> =>
  continueRow(window)
    .getByRole('button', {
      name: new RegExp(`^(${FILMS.map(({ title }) => title).join('|')})$`),
    })
    .evaluateAll((cards) =>
      cards.map((card) => card.getAttribute('aria-label') ?? '')
    );

/**
 * **Continue edit** in the real window: three films _In progress_ by their
 * sheet, two removed and one of them put back in its place by _Undo_. The
 * other stays out until it is watched past a **Watch tick**, and then leads
 * the row.
 */
test('a removed film leaves the row until it is watched again', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { movies } = sandbox.libraryFolders;
  // Any of the three may be the one played, so each is a real clip.
  for (const { folder, video } of FILMS) {
    await mkdir(join(movies, folder), { recursive: true });
    await writePlayableClip(
      sandbox.env.FAMILYFLIX_FFMPEG_PATH,
      join(movies, folder, video)
    );
  }
  await mkdir(join(movies, '_meta'));
  await writeFile(
    join(movies, '_meta', 'familyflix-library.csv'),
    IN_PROGRESS_SHEET
  );

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: FILMS.length,
    link: { electronApp, folders: [movies] },
  });

  await expect.poll(() => cardTitles(window)).toHaveLength(FILMS.length);
  const [first, middle, last] = await cardTitles(window);

  // Edit, and remove two: each leaves at once.
  await window.getByRole('button', { name: 'Edit Continue Watching' }).click();
  await expect(
    window.getByText('Remove titles from this row. Your progress is kept.')
  ).toBeVisible();
  await removeButton(window, middle).click();
  await expect(removeButton(window, middle)).toHaveCount(0);
  await removeButton(window, last).click();
  await expect(removeButton(window, last)).toHaveCount(0);

  // Undo the first of them, by its own notice.
  await removedNotice(window, middle)
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(removeButton(window, middle)).toBeVisible();

  // Done: it is back in its place, and the other is still out.
  await window
    .getByRole('button', { name: 'Done editing Continue Watching' })
    .click();
  await expect.poll(() => cardTitles(window)).toEqual([first, middle]);

  // The other kept its place in the film: its page still says Resume.
  await window.getByRole('button', { name: last, exact: true }).first().click();
  const filmPage = window.getByRole('heading', { level: 1, name: last });
  await expect(filmPage).toBeVisible();
  await window.getByRole('button', { name: /^Resume/ }).click();

  const video = window.locator('video');
  await expect
    .poll(
      () => video.evaluate((element: HTMLVideoElement) => element.currentTime),
      { timeout: 30_000 }
    )
    .toBeGreaterThan(PAST_A_TICK_SECONDS);

  // Back to its page, then home. The Chrome hides while the film plays, so a
  // pointer move draws it first.
  await window.mouse.move(200, 200);
  await window.mouse.move(240, 240);
  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(filmPage).toBeVisible();
  await window.getByRole('button', { name: 'Back', exact: true }).click();

  // Watched again, it is at the front of the row.
  await expect.poll(() => cardTitles(window)).toEqual([last, first, middle]);
});
