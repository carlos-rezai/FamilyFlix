import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

const TIDEWATER = 'Tidewater (2018)';

/** Tidewater's episodes: the fixture's Season 1, and a Season 2 of the spec's. */
const EPISODES = [
  { season: 1, number: 1, file: 'Tidewater.S01E01.Low.Water.mp4' },
  { season: 1, number: 2, file: 'Tidewater.S01E02.The.Crossing.mp4' },
  { season: 2, number: 1, file: 'Tidewater.S02E01.Spring.Tide.mp4' },
  { season: 2, number: 2, file: 'Tidewater.S02E02.Rope.And.Rust.mp4' },
];

/**
 * A **Library sheet** with S01E01 _Watched_ and S02E01 _In progress_, which
 * gives it the **Sheet resume point**.
 */
const PART_WATCHED_SHEET = [
  'Type,Folder,Season,Episode,Title,Status',
  `Series,${TIDEWATER},,,Tidewater,`,
  `Episode,${TIDEWATER},1,1,Low Water,Watched`,
  `Episode,${TIDEWATER},1,2,The Crossing,Unwatched`,
  `Episode,${TIDEWATER},2,1,Spring Tide,In progress`,
  `Episode,${TIDEWATER},2,2,Rope and Rust,Unwatched`,
  '',
].join('\n');

const seasonPage = (window: Page, number: number): Locator =>
  window.getByRole('heading', { level: 1, name: `Season ${number}` });

/** The **Season card** of season `number`, on either page that draws one. */
const seasonCard = (window: Page, number: number): Locator =>
  window.getByRole('button', { name: new RegExp(`Season ${number}\\b`) });

const watchedButton = (window: Page, code: string): Locator =>
  window.getByRole('button', { name: `Watched · ${code}`, exact: true });

/** Every **Watched button** on the page that says its episode is Watched. */
const watchedMarks = (window: Page): Locator =>
  window.getByRole('button', { name: /^Watched · /, pressed: true });

/** The **Resume label** of a row; the play button's _Resume E01_ has no dot. */
const resumeLabels = (window: Page): Locator => window.getByText(/^Resume · /);

const notice = (window: Page, message: string): Locator =>
  window.getByRole('status').filter({ hasText: message });

/**
 * **Watched edit** in the real window: _Mark everything up to here_ reaches
 * back over two seasons, and its _Undo_ brings back the place in a half-watched
 * episode, in the library as on the page. Then _Reset season_ leaves the season
 * without a mark, and an **Other season**'s card opens it, one Back from the
 * show.
 */
test('a mark over two seasons is undone, and a season reset', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { series } = sandbox.libraryFolders;
  // Real clips, so each episode has a length.
  await mkdir(join(series, TIDEWATER, 'Season 02'), { recursive: true });
  for (const { season, file } of EPISODES) {
    await writePlayableClip(
      sandbox.env.FAMILYFLIX_FFMPEG_PATH,
      join(series, TIDEWATER, `Season 0${season}`, file)
    );
  }
  await mkdir(join(series, '_meta'), { recursive: true });
  await writeFile(
    join(series, '_meta', 'familyflix-library.csv'),
    PART_WATCHED_SHEET
  );

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: 2,
    link: { electronApp, folders: [series] },
  });

  // The Series tab, the show, its second season: part-way into S02E01.
  await window.getByRole('button', { name: 'Series', exact: true }).click();
  await window
    .getByRole('button', { name: 'Tidewater', exact: true })
    .first()
    .click();
  await seasonCard(window, 2).click();
  await expect(seasonPage(window, 2)).toBeVisible();
  await expect(resumeLabels(window)).toHaveCount(1);
  await expect(watchedMarks(window)).toHaveCount(0);
  await expect(seasonCard(window, 1)).toContainText('1 of 2 watched');

  // A press away from an open menu only shuts it: the row beneath plays nothing.
  await window
    .getByRole('button', { name: 'More for S02E01', exact: true })
    .click();
  await expect(window.getByRole('menu')).toBeVisible();
  await window.getByText('Rope and Rust').click();
  await expect(window.getByRole('menu')).toHaveCount(0);
  await expect(seasonPage(window, 2)).toBeVisible();

  // Up to S02E02: the three not yet Watched, one of them a season back.
  await window
    .getByRole('button', { name: 'More for S02E02', exact: true })
    .click();
  await window
    .getByRole('menuitem', { name: 'Mark everything up to here as watched' })
    .click();
  await expect(notice(window, 'Marked 3 episodes watched.')).toBeVisible();
  await expect(watchedMarks(window)).toHaveCount(2);
  await expect(resumeLabels(window)).toHaveCount(0);
  await expect(seasonCard(window, 1)).toContainText('2 episodes');

  // Undo: S02E01 has its place back, and so has the other season.
  const restored = window.waitForResponse((response) =>
    response.url().endsWith('/watch-states')
  );
  await notice(window, 'Marked 3 episodes watched.')
    .getByRole('button', { name: 'Undo' })
    .click();
  await expect(watchedMarks(window)).toHaveCount(0);
  await expect(resumeLabels(window)).toHaveCount(1);
  await expect(seasonCard(window, 1)).toContainText('1 of 2 watched');

  // The library holds it too: the page read again still says Resume.
  expect((await restored).ok()).toBe(true);
  await window.reload();
  await expect(seasonPage(window, 2)).toBeVisible();
  await expect(resumeLabels(window)).toHaveCount(1);
  await expect(watchedMarks(window)).toHaveCount(0);

  // S02E02 marked by its button, then the season reset: neither is left.
  await watchedButton(window, 'S02E02').click();
  await expect(watchedMarks(window)).toHaveCount(1);
  await window.getByRole('button', { name: 'Watched', exact: true }).click();
  await window.getByRole('menuitem', { name: 'Reset season' }).click();
  await expect(notice(window, 'Reset 2 episodes.')).toBeVisible();
  await expect(watchedMarks(window)).toHaveCount(0);
  await expect(resumeLabels(window)).toHaveCount(0);

  // Season 1's card opens it, its own mark untouched.
  await seasonCard(window, 1).click();
  await expect(seasonPage(window, 1)).toBeVisible();
  await expect(watchedMarks(window)).toHaveCount(1);
  await expect(seasonCard(window, 2)).toContainText('2 episodes');

  // A Sideways move, so one Back is the show.
  await window
    .getByRole('button', { name: 'Back to series', exact: true })
    .click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Tidewater' })
  ).toBeVisible();
});
