import { join } from 'node:path';

import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/** The playlist the second test makes: Die Hard, then the whole of Tidewater. */
const NAME = 'Friday family night';

/** Tidewater's two episodes, as the committed fixture names their files. */
const EPISODE_FILES = [
  'Tidewater.S01E01.Low.Water.mp4',
  'Tidewater.S01E02.The.Crossing.mp4',
];

const button = (window: Page, name: string): Locator =>
  window.getByRole('button', { name, exact: true });

const heading = (window: Page, name: string): Locator =>
  window.getByRole('heading', { level: 1, name });

/** The rows of the open **Player list**. */
const rows = (window: Page): Locator => window.getByRole('menuitem');

/** The row the list marks as playing. */
const marked = (window: Page): Locator =>
  window.locator('[role="menuitem"][aria-current="true"]');

/**
 * Waits until `titleLine` is on screen and the picture is moving, then pauses
 * it. The clips run 30 seconds: paused, **Up next** cannot play on by itself
 * and do the list's work, and the **Chrome** stays up.
 */
async function seenPlayingThenPaused(window: Page, titleLine: RegExp) {
  await expect(window.getByText(titleLine)).toBeVisible();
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
  // The Chrome hides while a title plays, so a pointer move draws it first.
  await window.mouse.move(200, 200);
  await window.mouse.move(240, 240);
  await button(window, 'Pause').click();
  await expect(button(window, 'Play')).toBeVisible();
}

/**
 * The **Player list** of a show in the real window: _Episodes_ opens on the
 * episode playing, and the one chosen plays in its place by a **Sideways
 * move**, so one Back reaches the Season page.
 */
test('an episode is chosen from the list and one Back leaves it', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { series } = sandbox.libraryFolders;
  // The committed episodes are stubs no `<video>` can play; the sandbox's
  // copies are written over with real clips.
  for (const file of EPISODE_FILES) {
    await writePlayableClip(
      sandbox.env.FAMILYFLIX_FFMPEG_PATH,
      join(series, 'Tidewater (2018)', 'Season 01', file)
    );
  }

  await waitOutIntro(window);
  await linkAndScan(window, electronApp, [series]);

  await button(window, 'Series').click();
  await button(window, 'Tidewater').first().click();
  await window.getByRole('button', { name: /Season 1/ }).click();
  await expect(heading(window, 'Season 1')).toBeVisible();
  await window.getByRole('button', { name: /^S01E01/ }).click();
  await seenPlayingThenPaused(window, /^Tidewater · S01E01\b/);

  // The show under its season, opened on the episode playing.
  await button(window, 'Episodes').click();
  await expect(
    window.getByRole('separator', { name: 'Season 1' })
  ).toBeVisible();
  await expect(rows(window)).toHaveCount(2);
  await expect(marked(window)).toHaveText(/^S01E01\b/);
  await expect(marked(window)).toBeFocused();

  // The other one plays, though S01E01 was paused, and the list is shut.
  await window.getByRole('menuitem', { name: /^S01E02\b/ }).click();
  await seenPlayingThenPaused(window, /^Tidewater · S01E02\b/);
  await expect(rows(window)).toHaveCount(0);

  // One Back, after the move, lands on the Season page.
  await button(window, 'Back').click();
  await expect(heading(window, 'Season 1')).toBeVisible();
  await expect(window.locator('video')).toHaveCount(0);
});

/**
 * The **Player list** of a playlist: from its film, _Playlist_ goes straight to
 * its last episode, two places on, and the chip follows.
 */
test('a playlist goes from its film to its last episode', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { movies, series } = sandbox.libraryFolders;
  for (const path of [
    join(movies, 'Die Hard (1988)', 'Die.Hard.1988.1080p.mp4'),
    ...EPISODE_FILES.map((file) =>
      join(series, 'Tidewater (2018)', 'Season 01', file)
    ),
  ]) {
    await writePlayableClip(sandbox.env.FAMILYFLIX_FFMPEG_PATH, path);
  }

  await waitOutIntro(window);
  await linkAndScan(window, electronApp, [movies, series]);

  // Made from the film's page, then the whole show from its own.
  await button(window, 'Die Hard').first().click();
  await expect(heading(window, 'Die Hard')).toBeVisible();
  await button(window, 'Add to playlist').click();
  await window.getByRole('menuitem', { name: 'New playlist…' }).click();
  await window.getByRole('textbox', { name: 'Playlist name' }).fill(NAME);
  await button(window, 'Create').click();
  await expect(button(window, 'In 1 playlist')).toBeVisible();
  await button(window, 'Back').click();

  await button(window, 'Series').click();
  await button(window, 'Tidewater').first().click();
  await expect(heading(window, 'Tidewater')).toBeVisible();
  await button(window, 'Add to playlist').click();
  await window.getByRole('menuitemcheckbox', { name: NAME }).click();
  await expect(button(window, 'In 1 playlist')).toBeVisible();
  await button(window, 'Back').click();

  await button(window, 'Playlists').click();
  await window
    .getByRole('button', { name: new RegExp(`^Playlist “${NAME}”`) })
    .click();
  await expect(heading(window, NAME)).toBeVisible();
  await button(window, 'Play').click();
  await expect(
    window.getByText(`${NAME} · 1 of 3`, { exact: true })
  ).toBeVisible();
  await seenPlayingThenPaused(window, /^Die Hard$/);

  // The queue in playing order, an episode under its show's name.
  await button(window, 'Playlist').click();
  await expect(rows(window)).toHaveText([
    /^Die Hard$/,
    /^Tidewater · S01E01\b/,
    /^Tidewater · S01E02\b/,
  ]);
  await expect(marked(window)).toHaveText('Die Hard');

  // The last, with no stop at the one between.
  await rows(window).last().click();
  await expect(
    window.getByText(`${NAME} · 3 of 3`, { exact: true })
  ).toBeVisible();
  await seenPlayingThenPaused(window, /^Tidewater · S01E02\b/);
});
