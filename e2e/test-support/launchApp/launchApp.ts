import {
  _electron as electron,
  type ElectronApplication,
  type Page,
} from '@playwright/test';

import {
  repoRoot,
  type SandboxEnv,
  type SpecSandbox,
} from '../specSandbox/specSandbox';

export interface LaunchOptions {
  /** A Fake TMDB server's origin, handed over as `FAMILYFLIX_TMDB_ORIGIN`. */
  tmdbOrigin?: string;
  /** Another PC's environment (`anotherPc`), in place of the sandbox's own. */
  env?: SandboxEnv;
}

export interface LaunchedApp {
  electronApp: ElectronApplication;
  /** The one window, already past the **Start-up splash** onto the app. */
  window: Page;
}

/** The built app's own origin: the **Shell port** on loopback. */
const APP_URL = /^http:\/\/127\.0\.0\.1:\d+\//;

/**
 * The launching environment with every `FAMILYFLIX_` variable taken out, so
 * nothing of the developer's shell leaks into the sandbox, and
 * `ELECTRON_RUN_AS_NODE` too, which would start Electron as plain Node.
 */
function cleanEnv(): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (value === undefined) continue;
    if (key.startsWith('FAMILYFLIX_') || key === 'ELECTRON_RUN_AS_NODE') {
      continue;
    }
    env[key] = value;
  }
  return env;
}

/**
 * Launches the built app (`npm run e2e` builds it) in the `start` **Shell
 * mode**, the installed shape over the repo, muted, with every path in the
 * **Spec sandbox**. Answers once the window has loaded the app over the
 * splash.
 */
export async function launchApp(
  sandbox: SpecSandbox,
  options: LaunchOptions = {}
): Promise<LaunchedApp> {
  const electronApp = await electron.launch({
    args: ['.', '--mute-audio'],
    cwd: repoRoot,
    env: {
      ...cleanEnv(),
      FAMILYFLIX_SHELL_PROD: '1',
      ...(options.env ?? sandbox.env),
      ...(options.tmdbOrigin
        ? { FAMILYFLIX_TMDB_ORIGIN: options.tmdbOrigin }
        : {}),
    },
  });
  try {
    const window = await electronApp.firstWindow();
    await window.waitForURL(APP_URL);
    return { electronApp, window };
  } catch (error) {
    await electronApp.close();
    throw error;
  }
}
