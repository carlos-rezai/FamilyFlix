import type { ElectronApplication, Page } from '@playwright/test';

import { test, expect } from '../test-support/appTest/appTest';
import { posterCard } from '../test-support/posterCard/posterCard';
import { syncLibrary } from '../test-support/syncLibrary/syncLibrary';
import { waitOutIntro } from '../test-support/waitOutIntro/waitOutIntro';

/**
 * 94, Library sync, Phase 2 (issue #912): the **Page column**, in the real
 * window, where a scrollbar takes real room. From a film to a series, its
 * season, Settings and Manage library, the column is 960px wide on one line
 * and the **Back button** on one pixel, and a page that grows long enough to
 * scroll moves neither.
 */

/** Sizes the window's content; 1400px leaves the column room on both sides. */
async function resize(
  electronApp: ElectronApplication,
  window: Page,
  height: number
): Promise<void> {
  await electronApp.evaluate(({ BrowserWindow }, to) => {
    const [shell] = BrowserWindow.getAllWindows();
    shell.unmaximize();
    shell.setContentSize(1400, to);
  }, height);
  await expect
    .poll(() =>
      window.evaluate(() => [globalThis.innerWidth, globalThis.innerHeight])
    )
    .toEqual([1400, height]);
}

/** The screen's column and its Back, by their boxes, and whether it scrolls. */
const measured = (window: Page) =>
  window.evaluate(() => {
    const columns = Array.from(document.querySelectorAll('*')).filter(
      (element) => getComputedStyle(element).maxWidth === '960px'
    );
    const scroller = columns
      .flatMap((column) => {
        const around: Element[] = [];
        for (
          let node = column.parentElement;
          node !== null;
          node = node.parentElement
        ) {
          around.push(node);
        }
        return around;
      })
      .find((element) => getComputedStyle(element).overflowY === 'auto');
    const back = document.querySelector(
      'button[title="Back"], button[title="Back to series"]'
    );
    return {
      columns: columns.map((column) => {
        const { left, width } = column.getBoundingClientRect();
        return { left, width };
      }),
      back: back && {
        left: back.getBoundingClientRect().left,
        top: back.getBoundingClientRect().top,
      },
      scrolls:
        scroller !== undefined && scroller.scrollHeight > scroller.clientHeight,
    };
  });

/** The one place: 960px in the middle of 1400px, and Back in its corner. */
const IN_PLACE = {
  columns: [{ left: 220, width: 960 }],
  back: { left: 32, top: 16 },
};

/** The screen under `heading`, its column and its Back in their one place. */
async function expectInPlace(window: Page, heading: string): Promise<void> {
  await expect(
    window.getByRole('heading', { level: 1, name: heading })
  ).toBeVisible();
  await expect.poll(() => measured(window)).toMatchObject(IN_PLACE);
}

test('no screen moves sideways, however long it is', async ({
  app,
  sandbox,
}) => {
  const { electronApp, window } = app;
  const { movies, series } = sandbox.libraryFolders;
  const back = () =>
    window.getByRole('button', { name: /^Back( to series)?$/ }).click();

  await waitOutIntro(window);
  await syncLibrary(window, {
    added: 4,
    link: { electronApp, folders: [movies, series] },
  });
  await resize(electronApp, window, 900);

  // A film's page fits a tall window and scrolls in a short one, in place.
  await posterCard(window, 'Die Hard').click();
  await expectInPlace(window, 'Die Hard');
  expect((await measured(window)).scrolls).toBe(false);
  await resize(electronApp, window, 600);
  await expectInPlace(window, 'Die Hard');
  expect((await measured(window)).scrolls).toBe(true);
  await resize(electronApp, window, 900);
  await back();

  await window.getByRole('button', { name: 'Series', exact: true }).click();
  await posterCard(window, 'Tidewater').click();
  await expectInPlace(window, 'Tidewater');
  await window.getByRole('button', { name: /Season 1/ }).click();
  await expectInPlace(window, 'Season 1');
  await back();
  await back();

  // Settings is longer than the window; Manage library, all shut, is not.
  await window.getByRole('button', { name: 'Settings' }).click();
  await expectInPlace(window, 'Settings');
  expect((await measured(window)).scrolls).toBe(true);
  await window.getByRole('button', { name: /^Manage library/ }).click();
  await expectInPlace(window, 'Manage library');
  expect((await measured(window)).scrolls).toBe(false);
});
