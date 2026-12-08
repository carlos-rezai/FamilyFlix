import { expect, type Page } from '@playwright/test';

/**
 * Waits out the **Intro** onto the **Fresh home**: the Intro animation runs
 * over the empty home and is done when its status goes.
 */
export async function waitOutIntro(window: Page): Promise<void> {
  await expect(
    window.getByRole('status', { name: 'Opening FamilyFlix' })
  ).toBeHidden();
  await expect(window.getByText('Your library is empty')).toBeVisible();
}
