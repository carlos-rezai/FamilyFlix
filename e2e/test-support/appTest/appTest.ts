import { test as base, type TestInfo } from '@playwright/test';

import {
  launchApp,
  type LaunchedApp,
  type LaunchOptions,
} from '../launchApp/launchApp';
import { specSandbox, type SpecSandbox } from '../specSandbox/specSandbox';

export { expect } from '@playwright/test';

interface AppFixtures {
  /** This spec's **Spec sandbox**: removed if it passes, kept (path printed) if not. */
  sandbox: SpecSandbox;
  /** Launches the built app over `sandbox`; every launch is traced and closed. */
  launch: (options?: LaunchOptions) => Promise<LaunchedApp>;
  /** The app launched over `sandbox` with no TMDB origin: `launch()` once. */
  app: LaunchedApp;
}

function failed(testInfo: TestInfo): boolean {
  return testInfo.status !== testInfo.expectedStatus;
}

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

  launch: async ({ sandbox }, provide, testInfo) => {
    const launched: LaunchedApp[] = [];
    await provide(async (options) => {
      const app = await launchApp(sandbox, options);
      await app.electronApp
        .context()
        .tracing.start({ screenshots: true, snapshots: true });
      launched.push(app);
      return app;
    });
    for (const [index, { electronApp }] of launched.entries()) {
      if (failed(testInfo)) {
        const path = testInfo.outputPath(`trace-${index + 1}.zip`);
        await electronApp.context().tracing.stop({ path });
        await testInfo.attach(`trace-${index + 1}`, {
          path,
          contentType: 'application/zip',
        });
      } else {
        await electronApp.context().tracing.stop();
      }
      await electronApp.close();
    }
  },

  app: async ({ launch }, provide) => {
    await provide(await launch());
  },
});
