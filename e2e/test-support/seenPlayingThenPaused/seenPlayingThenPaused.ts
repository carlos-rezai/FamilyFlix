import { expect, type Page } from '@playwright/test';

/**
 * Waits until the player's **Title line** reads `titleLine` and its picture is
 * moving, then pauses it. The clips run 30 seconds: paused, **Up next** cannot
 * play on by itself and do the spec's work, and the **Chrome** stays up.
 */
export async function seenPlayingThenPaused(
  window: Page,
  titleLine: RegExp
): Promise<void> {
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
  await window.getByRole('button', { name: 'Pause', exact: true }).click();
  await expect(
    window.getByRole('button', { name: 'Play', exact: true })
  ).toBeVisible();
}
