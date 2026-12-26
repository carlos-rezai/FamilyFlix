import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

import type { Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { scanAllFolders } from '../test-support/scanAllFolders/scanAllFolders';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/** Past the 1.5 seconds a page waits before it asks for its clip. */
const PAST_THE_WAIT_MS = 3000;

/** Settings → Display → _Moving backdrop_: pressed once, then back home. */
async function flipTheSwitch(window: Page, to: boolean): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  const toggle = window.getByRole('switch', { name: 'Moving backdrop' });
  await expect(toggle).toHaveAttribute('aria-checked', String(!to));
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', String(to));
  await window.getByRole('button', { name: 'Back', exact: true }).click();
}

/** Die Hard's page, opened from the home. */
async function openDieHard(window: Page): Promise<void> {
  await window
    .getByRole('button', { name: 'Die Hard', exact: true })
    .first()
    .click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Die Hard' })
  ).toBeVisible();
}

/** The **Backdrop clips** under the sandbox's **Managed media directory**. */
async function clipsIn(mediaPath: string): Promise<string[]> {
  const files = await readdir(mediaPath, { recursive: true });
  return files.filter((file) => file.endsWith('backdrop.clip.mp4'));
}

/**
 * **Moving backdrop**: the switch in Settings, the **Clip sweep** cutting a
 * linked film's clip with the real FFmpeg, a film added later given its own
 * with nothing else pressed, and the film's page playing its clip twice over
 * its still, then settling back to it. Amelie stays the fixture's stub, which
 * gives no clip.
 */
test('a film’s page plays its clip twice over the still, until switched off', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { FAMILYFLIX_FFMPEG_PATH, FAMILYFLIX_MEDIA_PATH } = sandbox.env;
  await writePlayableClip(
    FAMILYFLIX_FFMPEG_PATH,
    join(
      sandbox.libraryFolders.movies,
      'Die Hard (1988)',
      'Die.Hard.1988.1080p.mp4'
    )
  );
  await waitOutIntro(window);
  await linkAndScan(window, electronApp, [sandbox.libraryFolders.movies]);

  // Off until it is turned on, and then the clip is made with nothing pressed.
  expect(await clipsIn(FAMILYFLIX_MEDIA_PATH)).toEqual([]);
  await flipTheSwitch(window, true);
  await expect
    .poll(() => clipsIn(FAMILYFLIX_MEDIA_PATH), { timeout: 30_000 })
    .toHaveLength(1);

  // A film added with the switch on: the Library change alone has it cut.
  const heat = join(sandbox.libraryFolders.movies, 'Heat (1995)');
  await mkdir(heat);
  await writePlayableClip(FAMILYFLIX_FFMPEG_PATH, join(heat, 'heat.mp4'));
  await scanAllFolders(window);
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();
  await expect
    .poll(() => clipsIn(FAMILYFLIX_MEDIA_PATH), { timeout: 30_000 })
    .toHaveLength(2);

  // The page opens on its still; then the clip is seen, silent and moving.
  await openDieHard(window);
  const clip = window.locator('video');
  await expect(clip).toHaveCount(0);
  await expect(clip).toHaveCSS('opacity', '1');
  const playback = () =>
    clip.evaluate((element: HTMLVideoElement) => ({
      moving: !element.paused && element.currentTime > 0,
      muted: element.muted,
      loop: element.loop,
      seconds: Math.round(element.duration),
    }));
  await expect
    .poll(playback)
    .toEqual({ moving: true, muted: true, loop: false, seconds: 10 });

  // It ends twice, each end brought near rather than waited for: after the
  // first it plays again from its start, still seen.
  await clip.evaluate((element: HTMLVideoElement) => {
    element.dataset.ends = '0';
    element.addEventListener('ended', () => {
      element.dataset.ends = String(Number(element.dataset.ends) + 1);
    });
  });
  const seekNearTheEnd = () =>
    clip.evaluate((element: HTMLVideoElement) => {
      element.currentTime = element.duration - 0.5;
    });
  const plays = () =>
    clip.evaluate((element: HTMLVideoElement) => ({
      ends: element.dataset.ends,
      playingFromTheStart: !element.paused && element.currentTime < 5,
    }));
  await seekNearTheEnd();
  await expect.poll(plays).toEqual({ ends: '1', playingFromTheStart: true });
  await expect(clip).toHaveCSS('opacity', '1');

  // After the second it fades out to the still, and nothing plays on.
  await seekNearTheEnd();
  await expect.poll(plays).toEqual({ ends: '2', playingFromTheStart: false });
  await expect(clip).toHaveCSS('opacity', '0');
  await window.waitForTimeout(PAST_THE_WAIT_MS);
  expect(await plays()).toEqual({ ends: '2', playingFromTheStart: false });
  await expect(clip).toHaveCSS('opacity', '0');

  // Off, the page is the still again, and the clips are kept.
  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await flipTheSwitch(window, false);
  await openDieHard(window);
  await window.waitForTimeout(PAST_THE_WAIT_MS);
  await expect(clip).toHaveCount(0);
  expect(await clipsIn(FAMILYFLIX_MEDIA_PATH)).toHaveLength(2);
});
