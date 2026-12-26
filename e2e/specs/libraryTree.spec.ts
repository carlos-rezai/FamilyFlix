import type { Locator, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { linkAndScan } from '../test-support/linkAndScan/linkAndScan';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * The **Library tree**'s navigation table (design log 85, the handoff's
 * README): every way out of Manage library, and out of the peek on Library
 * folders, comes Back to the tree as it was left. No TMDB origin is given,
 * so no Sync reaches anything online; each one is left before it starts.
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
  await linkAndScan(window, electronApp, [movies, series]);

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

  // ⋯ → Sync with TMDB, one title; Back.
  await menuItem(window, 'Amelie', 'Sync with TMDB');
  await expect(window).toHaveURL(/\/enrich\?movie=.*from=manage/);
  await back(window);
  await expectAsLeft(window, movies, series);

  // Library folders, from the toolbar; Back.
  await window.getByRole('button', { name: 'Library folders' }).click();
  await expect(
    window.getByRole('heading', { name: 'Library folders' })
  ).toBeVisible();
  await back(window);
  await expectAsLeft(window, movies, series);

  // Select, tick Amelie, the bulk Sync opens on Pick titles; Back.
  await window.getByRole('button', { name: 'Select', exact: true }).click();
  await window.getByRole('checkbox', { name: 'Pick “Amelie”' }).click();
  const bar = window.getByRole('region', { name: 'Selection' });
  await expect(bar.getByText('1 title picked')).toBeVisible();
  await bar.getByRole('button', { name: 'Sync with TMDB' }).click();
  await expect(window).toHaveURL(/\/enrich\?picked=1&from=manage/);
  await expect(
    window.getByText('1 title picked from your Library folders')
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

  // The peek on Library folders: open Series, press Tidewater, its page; Back.
  await back(window);
  await window.getByRole('button', { name: /Manage library/ }).click();
  await window.getByRole('button', { name: /^Library folders/ }).click();
  await expect(
    window.getByText('Titles in these folders', { exact: true })
  ).toBeVisible();
  await root(window, series).getByText(series).click();
  await titleRow(window, 'Tidewater').getByText('Tidewater').first().click();
  await expect(
    window.getByRole('heading', { level: 1, name: 'Tidewater' })
  ).toBeVisible();
  await back(window);
  await expect(
    window.getByText('Titles in these folders', { exact: true })
  ).toBeVisible();
  await expect(root(window, series)).toHaveAttribute('aria-expanded', 'true');
  await expect(titleRow(window, 'Tidewater')).toBeVisible();
  await expect(root(window, movies)).toHaveAttribute('aria-expanded', 'false');
});
