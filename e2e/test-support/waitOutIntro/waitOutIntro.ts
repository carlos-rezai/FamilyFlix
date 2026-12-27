import { expect, type Page } from '@playwright/test';

import { waitOutOpening } from '../waitOutOpening/waitOutOpening';

/**
 * Waits out the **Intro** onto the **Fresh home**: the Intro animation runs
 * over the empty home and is done when its status goes.
 */
export async function waitOutIntro(window: Page): Promise<void> {
  await waitOutOpening(window);
  await expect(window.getByText('Your shelves are empty')).toBeVisible();
}
