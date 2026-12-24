import { expect, type Locator } from '@playwright/test';

/**
 * The card's art is a loaded picture, not the **Default poster**: the
 * `Artwork` draws an `<img>` only for a url that has not failed (its alt is
 * empty, so it has no accessible name), and the Wordmark otherwise.
 */
export async function expectArtLoaded(card: Locator): Promise<void> {
  await card.scrollIntoViewIfNeeded();
  const image = card.locator('img');
  await expect(image).toHaveCount(1);
  await expect
    .poll(() =>
      image.evaluate((element: HTMLImageElement) =>
        element.complete ? element.naturalWidth : 0
      )
    )
    .toBeGreaterThan(0);
}
