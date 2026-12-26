import { join } from 'node:path';

import { test, expect } from '../test-support/appTest/appTest';
import { writePlayableClip } from '../test-support/mediaWriters/mediaWriters';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * The smoke: a film linked from a Library folder plays in the real window.
 * No TMDB origin is given, so the scan reads nothing online.
 */
test('a linked film plays and Back returns to its page', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  // The committed Die Hard is a stub no `<video>` can play; the sandbox's
  // copy is written over with a real clip.
  await writePlayableClip(
    sandbox.env.FAMILYFLIX_FFMPEG_PATH,
    join(
      sandbox.libraryFolders.movies,
      'Die Hard (1988)',
      'Die.Hard.1988.1080p.mp4'
    )
  );

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: 2,
    link: { electronApp, folders: [sandbox.libraryFolders.movies] },
  });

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
