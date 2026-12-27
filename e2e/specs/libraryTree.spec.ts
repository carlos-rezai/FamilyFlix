import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { knowsTheLibrary } from '../test-support/knowsTheLibrary/knowsTheLibrary';
import { tinyJpeg } from '../test-support/mediaWriters/mediaWriters';
import { posterCard } from '../test-support/posterCard/posterCard';
import { saveTmdbKey } from '../test-support/saveTmdbKey/saveTmdbKey';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * The **Library tree**'s navigation table (design log 85, the handoff's
 * README): every way out of Manage library comes Back to the tree as it was
 * left. The walk is given no TMDB origin, so no **Fetch details** in it
 * reaches anything online: each one is left before it starts. The run after it
 * has a **Fake TMDB server** and a key, and goes to its end.
 */

/** A root row of the tree: a Library folder, by its path. */
const root = (window: Page, path: string): Locator =>
  window.locator('[role="treeitem"][aria-level="1"]').filter({ hasText: path });

/** A Title folder row, by its title. */
const titleRow = (window: Page, title: string): Locator =>
  window
    .locator('[role="treeitem"][aria-level="2"]')
    .filter({ hasText: title });

/** The app's own Back, the one a person presses. */
async function back(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Back', exact: true }).click();
}

async function openManageLibrary(window: Page): Promise<void> {
  await window.getByRole('button', { name: 'Settings' }).click();
  await window.getByRole('button', { name: /^Manage library/ }).click();
  await expect(
    window.getByRole('heading', { name: 'Manage library' })
  ).toBeVisible();
}

/** The tree as the walk leaves it: Movies open, Series shut, Die Hard drawn. */
async function expectAsLeft(window: Page, movies: string, series: string) {
  await expect(
    window.getByRole('heading', { name: 'Manage library' })
  ).toBeVisible();
  await expect(root(window, movies)).toHaveAttribute('aria-expanded', 'true');
  await expect(root(window, series)).toHaveAttribute('aria-expanded', 'false');
  await expect(titleRow(window, 'Die Hard')).toBeVisible();
  await expect(titleRow(window, 'Amelie')).toBeVisible();
}

async function menuItem(window: Page, title: string, item: string) {
  await window
    .getByRole('button', { name: `More actions for “${title}”` })
    .click();
  await window.getByRole('menuitem', { name: new RegExp(`^${item}`) }).click();
}

test('every Back of the navigation table finds the tree as left', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { movies, series } = sandbox.libraryFolders;

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: 4,
    link: { electronApp, folders: [movies, series] },
  });

  // Manage library: every root shut on arrival, then Movies opened.
  await openManageLibrary(window);
  await expect(root(window, movies)).toHaveAttribute('aria-expanded', 'false');
  await expect(root(window, series)).toHaveAttribute('aria-expanded', 'false');
  await root(window, movies).getByText(movies).click();
  await expectAsLeft(window, movies, series);

  // ⋯ → Edit details, the form; Back.
  await menuItem(window, 'Die Hard', 'Edit details');
  await expect(window.getByRole('textbox', { name: 'Title' })).toHaveValue(
    'Die Hard'
  );
  await back(window);
  await expectAsLeft(window, movies, series);

  // ⋯ → Fetch details, one title; Back.
  await menuItem(window, 'Amelie', 'Fetch details');
  await expect(window).toHaveURL(/\/enrich\?movie=.*from=manage/);
  await back(window);
  await expectAsLeft(window, movies, series);

  // Library folders, from the toolbar, opens Settings where they are; Back.
  await window.getByRole('button', { name: 'Library folders' }).click();
  await expect(
    window.getByRole('region', { name: 'Linked folders' })
  ).toBeVisible();
  await back(window);
  await expectAsLeft(window, movies, series);

  // Select, tick Amelie, the bulk Fetch details opens on Pick titles; Back.
  await window.getByRole('button', { name: 'Select', exact: true }).click();
  await window.getByRole('checkbox', { name: 'Pick “Amelie”' }).click();
  const bar = window.getByRole('region', { name: 'Selection' });
  await expect(bar.getByText('1 title picked')).toBeVisible();
  await bar.getByRole('button', { name: 'Fetch details' }).click();
  await expect(window).toHaveURL(/\/enrich\?picked=1&from=manage/);
  await expect(
    window.getByText('1 title picked from your library')
  ).toBeVisible();
  await back(window);
  await expectAsLeft(window, movies, series);
  await expect(
    window.getByRole('checkbox', { name: 'Pick “Amelie”' })
  ).toHaveAttribute('aria-checked', 'true');
  await expect(
    window
      .getByRole('region', { name: 'Selection' })
      .getByText('1 title picked')
  ).toBeVisible();
});

test('Fetch details over a picked title brings its details from TMDB', async ({
  launch,
  sandbox,
}) => {
  const { movies, series } = sandbox.libraryFolders;
  const jpeg = await tinyJpeg(sandbox.env.FAMILYFLIX_FFMPEG_PATH);
  const server = await knowsTheLibrary(jpeg);

  try {
    const { electronApp, window } = await launch({ tmdbOrigin: server.origin });
    await waitOutIntro(window);
    // Synced with no key, so Amelie has none of TMDB's details yet.
    await syncLibrary(window, {
      added: 4,
      link: { electronApp, folders: [movies, series] },
    });
    await window.getByRole('button', { name: 'Settings' }).click();
    await saveTmdbKey(window);
    await window.getByRole('button', { name: 'Back', exact: true }).click();

    await openManageLibrary(window);
    await root(window, movies).getByText(movies).click();
    await window.getByRole('button', { name: 'Select', exact: true }).click();
    await window.getByRole('checkbox', { name: 'Pick “Amelie”' }).click();
    await window
      .getByRole('region', { name: 'Selection' })
      .getByRole('button', { name: 'Fetch details' })
      .click();

    await window
      .getByRole('button', { name: 'Fetch details for 1 title' })
      .click();
    await expect(window.getByText('All done')).toBeVisible();
    await window
      .getByRole('button', { name: 'Back to Manage library' })
      .click();
    await expect(
      titleRow(window, 'Amelie').getByText('Details from TMDB')
    ).toBeVisible();

    // The film's own page, from the home.
    await back(window);
    await back(window);
    await posterCard(window, 'Amelie').click();
    await expect(
      window.getByRole('heading', { level: 1, name: 'Amelie' })
    ).toBeVisible();
    await expect(
      window.getByText('Amelie, as TMDB tells it.').first()
    ).toBeVisible();
    // One title asked about, and no other.
    expect(
      server.calls.filter((path) => path.startsWith('/3/movie/'))
    ).toHaveLength(1);
  } finally {
    await server.close();
  }
});
