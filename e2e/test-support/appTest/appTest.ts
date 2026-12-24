import { rm } from 'node:fs/promises';

import { test as base, type TestInfo } from '@playwright/test';

import {
  launchApp,
  type LaunchedApp,
  type LaunchOptions,
} from '../launchApp/launchApp';
import { specSandbox, type SpecSandbox } from '../specSandbox/specSandbox';

export { expect } from '@playwright/test';

/** What the harness hands a spec. */
export interface AppFixtures {
  /** This spec's **Spec sandbox**: removed if it passes, kept (path printed) if not. */
  sandbox: SpecSandbox;
  /** Launches the built app over `sandbox`; every launch is traced and closed. */
  launch: (options?: LaunchOptions) => Promise<LaunchedApp>;
  /**
   * Quits a launched app mid-spec, as closing its window does, so another can
   * open: the app holds one window and one lock at a time.
   */
  quit: (app: LaunchedApp) => Promise<void>;
  /** Every launch of this spec, `null` once quit: the harness's own. */
  launched: (LaunchedApp | null)[];
  /** The app launched over `sandbox` with no TMDB origin: `launch()` once. */
  app: LaunchedApp;
}

function failed(testInfo: TestInfo): boolean {
  return testInfo.status !== testInfo.expectedStatus;
}

/** Where a launch's trace is kept, by its place among the spec's launches. */
const tracePath = (testInfo: TestInfo, index: number): string =>
  testInfo.outputPath(`trace-${index + 1}.zip`);

/**
 * Playwright's `test` with the harness wired in: sandbox, then launch, then
 * teardown in reverse (the app closed, then the sandbox cleaned up by the
 * spec's result). A failed spec keeps each launch's trace under `tmp/e2e/`.
 */
export const test = base.extend<AppFixtures>({
  // Playwright reads a fixture's first parameter as a destructuring pattern,
  // so it stays `{}` even when no other fixture is used.
  // eslint-disable-next-line no-empty-pattern
  sandbox: async ({}, provide, testInfo) => {
    const sandbox = await specSandbox();
    await provide(sandbox);
    await sandbox.cleanup(!failed(testInfo));
  },

  // eslint-disable-next-line no-empty-pattern
  launched: async ({}, provide, testInfo) => {
    const launched: (LaunchedApp | null)[] = [];
    await provide(launched);
    for (const [index, app] of launched.entries()) {
      const path = tracePath(testInfo, index);
      if (app !== null) {
        await app.electronApp
          .context()
          .tracing.stop(failed(testInfo) ? { path } : {});
      }
      if (failed(testInfo)) {
        await testInfo.attach(`trace-${index + 1}`, {
          path,
          contentType: 'application/zip',
        });
      } else {
        // A quit app's trace was written before the result was known.
        await rm(path, { force: true });
      }
      await app?.electronApp.close();
    }
  },

  launch: async ({ sandbox, launched }, provide) => {
    await provide(async (options) => {
      const app = await launchApp(sandbox, options);
      await app.electronApp
        .context()
        .tracing.start({ screenshots: true, snapshots: true });
      launched.push(app);
      return app;
    });
  },

  quit: async ({ launched }, provide, testInfo) => {
    await provide(async (app) => {
      const index = launched.indexOf(app);
      await app.electronApp
        .context()
        .tracing.stop({ path: tracePath(testInfo, index) });
      launched[index] = null;
      await app.electronApp.close();
    });
  },

  app: async ({ launch }, provide) => {
    await provide(await launch());
  },
});
