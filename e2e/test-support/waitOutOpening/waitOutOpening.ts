import { expect, type Page } from '@playwright/test';

/** Waits out the **Intro**, whatever home it opens onto: done when its status goes. */
export async function waitOutOpening(window: Page): Promise<void> {
  await expect(
    window.getByRole('status', { name: 'Opening FamilyFlix' })
  ).toBeHidden();
}
