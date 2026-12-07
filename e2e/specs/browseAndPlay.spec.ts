import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { test, expect } from '../test-support/appTest/appTest';
import { stubFolderDialog } from '../test-support/stubFolderDialog/stubFolderDialog';

const run = promisify(execFile);

/**
 * Writes a short, real H.264/AAC clip over the sandbox copy of Die Hard's
 * video. The committed fixture is a 128-byte stub with no tracks, enough for
 * the importer's suites but not for a `<video>` to play; the copy is the
 * sandbox's own, so the fixture itself is never touched.
 */
async function makeDieHardPlayable(
  moviesFolder: string,
  ffmpeg: string
): Promise<void> {
  await run(ffmpeg, [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'lavfi',
    '-i',
    'testsrc=duration=30:size=320x240:rate=25',
    '-f',
    'lavfi',
    '-i',
    'sine=duration=30',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-movflags',
    '+faststart',
    join(moviesFolder, 'Die Hard (1988)', 'Die.Hard.1988.1080p.mp4'),
  ]);
}

/**
 * The smoke: a film linked from a Library folder plays in the real window.
 * No TMDB origin is given, so the scan reads nothing online.
 */
test('a linked film plays and Back returns to its page', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  await makeDieHardPlayable(
    sandbox.libraryFolders.movies,
    sandbox.env.FAMILYFLIX_FFMPEG_PATH
  );

  // The Intro animation runs over the empty home; it is done when its status goes.
  await expect(
    window.getByRole('status', { name: 'Opening FamilyFlix' })
  ).toBeHidden();
  await expect(window.getByText('Your library is empty')).toBeVisible();

  // Settings → Library folders: link the copied movie fixture, then scan it.
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await expect(
    window.getByRole('heading', { name: 'Library folders' })
  ).toBeVisible();

  await stubFolderDialog(electronApp, [sandbox.libraryFolders.movies]);
  await window.getByRole('button', { name: 'Browse…' }).click();
  await expect(window.getByText(sandbox.libraryFolders.movies)).toBeVisible();

  await window.getByRole('button', { name: 'Scan new folders' }).click();
  await window
    .getByRole('button', { name: 'Finish and go to library' })
    .click();

  // Both films are on the home.
  const dieHard = window.getByRole('button', { name: 'Die Hard', exact: true });
  await expect(dieHard.first()).toBeVisible();
  await expect(
    window.getByRole('button', { name: 'Amelie', exact: true }).first()
  ).toBeVisible();

  // Open Die Hard and play it.
  await dieHard.first().click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Die Hard' })
  ).toBeVisible();
  await window.getByRole('button', { name: 'Play', exact: true }).click();

  const video = window.locator('video');
  await expect
    .poll(() => video.evaluate((element: HTMLVideoElement) => element.paused))
    .toBe(false);
  const startedAt = await video.evaluate(
    (element: HTMLVideoElement) => element.currentTime
  );
  await expect
    .poll(() =>
      video.evaluate((element: HTMLVideoElement) => element.currentTime)
    )
    .toBeGreaterThan(startedAt);

  // Back leaves the player for the film's page. The Chrome hides while the
  // film plays, so a pointer move draws it first.
  await window.mouse.move(200, 200);
  await window.mouse.move(240, 240);
  await window.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Die Hard' })
  ).toBeVisible();
  await expect(video).toHaveCount(0);
});
