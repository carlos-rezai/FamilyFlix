import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

const previousEpisode = (window: Page): Locator =>
  window.getByRole('button', { name: 'Previous episode', exact: true });

const nextEpisode = (window: Page): Locator =>
  window.getByRole('button', { name: 'Next episode', exact: true });

/**
 * Waits until the player's title names the episode `tag` and its picture is
 * moving, then pauses it. The clips run 30 seconds: paused, **Up next** cannot
 * play on by itself and do the button's work, and the **Chrome** stays up.
 */
async function seenPlayingThenPaused(window: Page, tag: string) {
  await expect(
    window.getByText(new RegExp(`^Tidewater · ${tag}\\b`))
  ).toBeVisible();
  const video = window.locator('video');
  await expect
    .poll(() =>
      video.evaluate(
        (element: HTMLVideoElement) =>
          !element.paused && element.currentTime > 0
      )
    )
    .toBe(true);
  // The Chrome hides while the episode plays, so a pointer move draws it first.
  await window.mouse.move(200, 200);
  await window.mouse.move(240, 240);
  await window.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(
    window.getByRole('button', { name: 'Play', exact: true })
  ).toBeVisible();
}

/**
 * **Episode skip** in the real window: Tidewater's two episodes, walked with
 * _Next episode_ and _Previous episode_, each disabled at its end of the show.
 * Every press is a **Sideways move**, so one Back reaches the Season page.
 */
test('Next and Previous walk the show and one Back leaves it', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { series } = sandbox.libraryFolders;
  // The committed episodes are stubs no `<video>` can play; the sandbox's
  // copies are written over with real clips.
  for (const file of [
    'Tidewater.S01E01.Low.Water.mp4',
    'Tidewater.S01E02.The.Crossing.mp4',
  ]) {
    await writePlayableClip(
      sandbox.env.FAMILYFLIX_FFMPEG_PATH,
      join(series, 'Tidewater (2018)', 'Season 01', file)
    );
  }

  await waitOutIntro(window);
  await linkAndScan(window, electronApp, [series]);

  // The Series tab, the show, its season.
  await window.getByRole('button', { name: 'Series', exact: true }).click();
  await window
    .getByRole('button', { name: 'Tidewater', exact: true })
    .first()
    .click();
  await window.getByRole('button', { name: /Season 1/ }).click();
  const seasonPage = window.getByRole('heading', { name: 'Season 1' });
  await expect(seasonPage).toBeVisible();

  // S01E01, the show's first: nothing before it.
  await window.getByRole('button', { name: /^S01E01/ }).click();
  await seenPlayingThenPaused(window, 'S01E01');
  await expect(previousEpisode(window)).toBeDisabled();

  // Next, though S01E01 was paused, plays S01E02, the show's last.
  await nextEpisode(window).click();
  await seenPlayingThenPaused(window, 'S01E02');
  await expect(nextEpisode(window)).toBeDisabled();

  // Previous undoes it.
  await previousEpisode(window).click();
  await seenPlayingThenPaused(window, 'S01E01');
  await expect(previousEpisode(window)).toBeDisabled();

  // One Back, after two presses, lands on the Season page.
  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(seasonPage).toBeVisible();
  await expect(window.locator('video')).toHaveCount(0);
});
