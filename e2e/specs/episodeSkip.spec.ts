import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { seenPlayingThenPaused } from '../test-support/seenPlayingThenPaused/seenPlayingThenPaused';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

const previousEpisode = (window: Page): Locator =>
  window.getByRole('button', { name: 'Previous episode', exact: true });

const nextEpisode = (window: Page): Locator =>
  window.getByRole('button', { name: 'Next episode', exact: true });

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
  await syncLibrary(window, {
    added: 2,
    link: { electronApp, folders: [series] },
  });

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
  await seenPlayingThenPaused(window, /^Tidewater · S01E01\b/);
  await expect(previousEpisode(window)).toBeDisabled();

  // Next, though S01E01 was paused, plays S01E02, the show's last.
  await nextEpisode(window).click();
  await seenPlayingThenPaused(window, /^Tidewater · S01E02\b/);
  await expect(nextEpisode(window)).toBeDisabled();

  // Previous undoes it.
  await previousEpisode(window).click();
  await seenPlayingThenPaused(window, /^Tidewater · S01E01\b/);
  await expect(previousEpisode(window)).toBeDisabled();

  // One Back, after two presses, lands on the Season page.
  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(seasonPage).toBeVisible();
  await expect(window.locator('video')).toHaveCount(0);
});
