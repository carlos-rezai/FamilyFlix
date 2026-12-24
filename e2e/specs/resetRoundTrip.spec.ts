import { rm } from 'node:fs/promises';
import { join } from 'node:path';

import { test, expect } from '../test-support/appTest/appTest';
import { expectArtLoaded } from '../test-support/expectArtLoaded/expectArtLoaded';
import {
  knowsTheLibrary,
  TIDEWATER_ID,
} from '../test-support/knowsTheLibrary/knowsTheLibrary';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import { tinyJpeg } from '../test-support/mediaWriters/mediaWriters';
import { posterCard } from '../test-support/posterCard/posterCard';
import { syncTheLibrary } from '../test-support/syncTheLibrary/syncTheLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * The **Reset round trip** through the window: a library Synced against the
 * Fake TMDB server, Tidewater's Decision settled, a Factory reset, the
 * Library folders linked and scanned again from their **Library sheets**.
 * Every title comes back with its poster, and Tidewater its Season poster.
 */
test('a Synced library comes back whole after a Factory reset', async ({
  launch,
  sandbox,
}) => {
  const { movies, series } = sandbox.libraryFolders;
  // Tidewater's Season poster is to be TMDB's, so the sandbox copy starts
  // without the fixture's own.
  await rm(
    join(series, 'Tidewater (2018)', 'Season 01', 'Images', 'poster.jpg')
  );
  const jpeg = await tinyJpeg(sandbox.env.FAMILYFLIX_FFMPEG_PATH);
  const server = await knowsTheLibrary(jpeg);

  try {
    const { electronApp, window } = await launch({ tmdbOrigin: server.origin });
    await waitOutIntro(window);

    await linkAndScan(window, electronApp, [movies, series]);
    await expect(posterCard(window, 'Die Hard')).toBeVisible();

    await syncTheLibrary(window);

    // Done goes back to Settings; a Factory reset there, onto a Fresh home.
    await expect(
      window.getByRole('heading', { level: 1, name: 'Settings' })
    ).toBeVisible();
    await window.getByRole('button', { name: 'Reset…' }).click();
    await window.getByRole('button', { name: 'Erase everything' }).click();
    await expect(window.getByText('Your library is empty')).toBeVisible();

    // The same folders linked again; their sheets bring the library back.
    await linkAndScan(window, electronApp, [movies, series]);

    for (const title of ['Die Hard', 'Amelie']) {
      await expectArtLoaded(posterCard(window, title));
    }
    await window.getByRole('button', { name: 'Series', exact: true }).click();
    for (const title of ['Harbor & Vine', 'Tidewater']) {
      await expectArtLoaded(posterCard(window, title));
    }

    // Tidewater's Season poster came back with it.
    await posterCard(window, 'Tidewater').click();
    await expect(
      window.getByRole('heading', { level: 1, name: 'Tidewater' })
    ).toBeVisible();
    await expectArtLoaded(window.getByRole('button', { name: /Season 1/ }));

    // The Sync asked the fake, never TMDB itself.
    expect(server.calls).toEqual(
      expect.arrayContaining([
        '/3/authentication',
        '/3/search/movie',
        '/3/search/tv',
        `/3/tv/${TIDEWATER_ID}/season/1`,
        `/t/p/original/tv-${TIDEWATER_ID}-s01.jpg`,
      ])
    );
  } finally {
    await server.close();
  }
});
