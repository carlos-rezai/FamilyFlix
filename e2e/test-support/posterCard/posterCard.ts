import type { Locator, Page } from '@playwright/test';

/** A title's Poster card on the home, the first where it shows twice. */
export const posterCard = (window: Page, title: string): Locator =>
  window.getByRole('button', { name: title, exact: true }).first();
