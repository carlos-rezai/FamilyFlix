import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/** The playlist the spec makes: Amelie, then Tidewater's Season 1. */
const NAME = 'Friday family night';

/** Films and episodes in its **Playlist queue**. */
const TOTAL = 3;

/** Further than the player's **Tick threshold** of 5 seconds. */
const PAST_A_TICK_SECONDS = 6;

const button = (scope: Page | Locator, name: string): Locator =>
  scope.getByRole('button', { name, exact: true });

const notice = (window: Page, message: string): Locator =>
  window.getByRole('status').filter({ hasText: message });

/** The playlist's card on the Playlists tab, named with its meta line. */
const playlistCard = (window: Page): Locator =>
  window.getByRole('button', { name: new RegExp(`^Playlist “${NAME}”`) });

const playlistPage = (window: Page): Locator =>
  window.getByRole('heading', { level: 1, name: NAME });

/** The playlist's own **Continue card**. */
const continueCard = (window: Page): Locator =>
  button(window.getByRole('region', { name: 'Continue Watching' }), NAME);

const currentTime = (window: Page): Promise<number> =>
  window
    .locator('video')
    .evaluate((element: HTMLVideoElement) => element.currentTime);

/** Waits until the player's chip says `position` and its picture is moving. */
async function seenPlaying(window: Page, position: number) {
  await expect(
    window.getByText(`${NAME} · ${position} of ${TOTAL}`, { exact: true })
  ).toBeVisible();
  await expect
    .poll(() =>
      window
        .locator('video')
        .evaluate(
          (element: HTMLVideoElement) =>
            !element.paused && element.currentTime > 0
        )
    )
    .toBe(true);
}

/**
 * Pauses the title playing: the clips run 30 seconds, and paused, **Up next**
 * cannot play on by itself and do a button's work. The **Chrome** hides while
 * a title plays, so a pointer move draws it first; paused, it stays up.
 */
async function pause(window: Page) {
  await window.mouse.move(200, 200);
  await window.mouse.move(240, 240);
  await button(window, 'Pause').click();
  await expect(button(window, 'Play')).toBeVisible();
}

/**
 * **Playlists** in the real window: one made from a film's page, a season added
 * from its own, played and left part-way, then on **Loop** past its last title.
 * Its **Continue card** is removed and comes back once it is played again, and
 * a delete is undone with the place kept.
 */
test('a playlist is made, played round, removed, deleted and undone', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { movies, series } = sandbox.libraryFolders;
  // The committed videos are stubs no `<video>` can play; the sandbox's copies
  // of the three played are written over with real clips.
  const season = join(series, 'Tidewater (2018)', 'Season 01');
  for (const path of [
    join(movies, 'Amelie (2001)', 'Amelie.mp4'),
    join(season, 'Tidewater.S01E01.Low.Water.mp4'),
    join(season, 'Tidewater.S01E02.The.Crossing.mp4'),
  ]) {
    await writePlayableClip(sandbox.env.FAMILYFLIX_FFMPEG_PATH, path);
  }

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: 4,
    link: { electronApp, folders: [movies, series] },
  });

  // Made from the film's page, holding it, and the page stays.
  await button(window, 'Amelie').first().click();
  const filmPage = window.getByRole('heading', { level: 1, name: 'Amelie' });
  await expect(filmPage).toBeVisible();
  await button(window, 'Add to playlist').click();
  await window.getByRole('menuitem', { name: 'New playlist…' }).click();
  await window.getByRole('textbox', { name: 'Playlist name' }).fill(NAME);
  await button(window, 'Create').click();
  await expect(notice(window, `Added “Amelie” to “${NAME}”.`)).toBeVisible();
  await expect(filmPage).toBeVisible();
  await expect(button(window, 'In 1 playlist')).toBeVisible();
  await button(window, 'Back').click();

  // The season, from its own page.
  await button(window, 'Series').click();
  await button(window, 'Tidewater').first().click();
  await window.getByRole('button', { name: /Season 1/ }).click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Season 1' })
  ).toBeVisible();
  await button(window, 'Add to playlist').click();
  await window.getByRole('menuitemcheckbox', { name: NAME }).click();
  await expect(
    notice(window, `Added “Tidewater · Season 1” to “${NAME}”.`)
  ).toBeVisible();
  await button(window, 'Back to series').click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Tidewater' })
  ).toBeVisible();
  await button(window, 'Back').click();

  // Play opens the film; Next, the season's first episode.
  await button(window, 'Playlists').click();
  await playlistCard(window).click();
  await expect(playlistPage(window)).toBeVisible();
  await button(window, 'Play').click();
  await seenPlaying(window, 1);
  await pause(window);
  await expect(button(window, 'Previous in playlist')).toBeDisabled();
  await button(window, 'Next in playlist').click();
  await seenPlaying(window, 2);

  // Watched past a Watch tick and left: one Back, onto a page saying Resume.
  await expect
    .poll(() => currentTime(window), { timeout: 30_000 })
    .toBeGreaterThan(PAST_A_TICK_SECONDS);
  await pause(window);
  await button(window, 'Back').click();
  await expect(playlistPage(window)).toBeVisible();
  await expect(button(window, `Resume · 2 of ${TOTAL}`)).toBeVisible();
  await expect(window.getByText('Resume · S01E01')).toBeVisible();

  // Loop on, and Resume: the episode opens where it was left.
  const looped = window.waitForResponse((response) =>
    response.url().endsWith('/loop')
  );
  await button(window, 'Loop').click();
  await expect(button(window, 'Loop')).toHaveAttribute('aria-pressed', 'true');
  expect((await looped).ok()).toBe(true);
  await button(window, `Resume · 2 of ${TOTAL}`).click();
  await seenPlaying(window, 2);
  expect(await currentTime(window)).toBeGreaterThan(5);
  await pause(window);

  // The last title plays to its end, and Loop goes round to the first.
  await button(window, 'Next in playlist').click();
  await seenPlaying(window, TOTAL);
  await window.keyboard.press('ArrowRight');
  await window.keyboard.press('ArrowRight');
  await expect(window.getByText(/^Up next · in \d+s$/)).toBeVisible();
  await expect(
    window.getByText(`${NAME} · 1 of ${TOTAL}`, { exact: true })
  ).toBeVisible({ timeout: 30_000 });
  await seenPlaying(window, 1);
  await pause(window);
  await button(window, 'Back').click();
  await expect(button(window, `Resume · 1 of ${TOTAL}`)).toBeVisible();
  await button(window, 'Back to playlists').click();

  // Its card in Continue Watching, on the Movies tab, taken out of the row.
  await button(window, 'Movies').click();
  await expect(continueCard(window)).toContainText(
    `1 of ${TOTAL} · Up next Amelie`
  );
  await button(window, 'Edit Continue Watching').click();
  await button(window, `Remove “${NAME}” from Continue Watching`).click();
  await expect(
    window.getByRole('region', { name: 'Continue Watching' })
  ).toHaveCount(0);

  // Played again, it is back, and its press plays the title it is on.
  await button(window, 'Playlists').click();
  await playlistCard(window).click();
  await button(window, `Resume · 1 of ${TOTAL}`).click();
  await seenPlaying(window, 1);
  await pause(window);
  await button(window, 'Next in playlist').click();
  await seenPlaying(window, 2);
  await pause(window);
  await button(window, 'Back').click();
  await expect(playlistPage(window)).toBeVisible();
  await button(window, 'Back to playlists').click();
  await button(window, 'Movies').click();
  await expect(continueCard(window)).toContainText(
    `2 of ${TOTAL} · Resume S01E01`
  );
  await continueCard(window).click();
  await seenPlaying(window, 2);
  await pause(window);
  await button(window, 'Back').click();
  await expect(continueCard(window)).toBeVisible();

  // Deleted from its page, which gives way to the tab; Undo brings it back.
  await button(window, 'Playlists').click();
  await playlistCard(window).click();
  await button(window, 'More for this playlist').click();
  await window.getByRole('menuitem', { name: 'Delete playlist' }).click();
  await button(window.getByRole('alertdialog'), 'Delete').click();
  await expect(notice(window, `Deleted “${NAME}”.`)).toBeVisible();
  await expect(playlistPage(window)).toHaveCount(0);
  await expect(playlistCard(window)).toHaveCount(0);
  await button(notice(window, `Deleted “${NAME}”.`), 'Undo').click();
  await expect(playlistCard(window)).toBeVisible();

  // Whole: its titles, its place and its Loop.
  await playlistCard(window).click();
  await expect(button(window, `Resume · 2 of ${TOTAL}`)).toBeVisible();
  await expect(button(window, 'Loop')).toHaveAttribute('aria-pressed', 'true');
});
