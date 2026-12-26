/// <reference types='vitest' />
import { readFileSync } from 'node:fs';
import { defineConfig, normalizePath, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { nxViteTsPaths } from '@nx/vite/plugins/nx-tsconfig-paths.plugin';
import { nxCopyAssetsPlugin } from '@nx/vite/plugins/nx-copy-assets.plugin';

/**
 * `package.json`'s `version`, read at config time: what `define` bakes into the
 * bundle as `__APP_VERSION__` (declared in `src/types/appVersion.d.ts`), so
 * the About card and the installer can never disagree. Under vitest the same
 * `define` makes it real for the tests.
 */
const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8')
) as { version: string };

/**
 * The `@/` alias, its resolved ids forward-slashed (issue #733). On Windows
 * `nxViteTsPaths` hands back `D:\...\GenreTitles.tsx` while a relative import
 * of the same file resolves to `D:/.../GenreTitles.tsx`: two module ids, so the
 * build bundled the file twice and a context provider filled one copy while its
 * hooks read the other. Normalised, every import of a file is one module.
 */
function forwardSlashedTsPaths(): Plugin {
  const plugin = nxViteTsPaths();
  const { resolveId } = plugin;
  if (typeof resolveId !== 'function') return plugin;
  return {
    ...plugin,
    async resolveId(...args) {
      const resolved = await resolveId.apply(this, args);
      return typeof resolved === 'string' ? normalizePath(resolved) : resolved;
    },
  };
}

export default defineConfig(() => ({
  root: import.meta.dirname,
  define: {
    __APP_VERSION__: JSON.stringify(version),
  },
  cacheDir: './node_modules/.vite/familyflix',
  server: {
    port: 4200,
    host: 'localhost',
    // The frontend calls the API on relative paths (`/api/home`), because the
    // packaged Electron app serves both from one origin. In dev they are two
    // processes, so proxy `/api` to the Express server to keep those paths —
    // and the frontend's fetch code — identical in both environments. The
    // server binds the loopback address only (issue #216), so the proxy names
    // it rather than `localhost`, which may resolve to `::1` first.
    proxy: {
      '/api': `http://127.0.0.1:${process.env.PORT ?? 3001}`,
    },
  },
  preview: {
    port: 4300,
    host: 'localhost',
  },
  plugins: [react(), forwardSlashedTsPaths(), nxCopyAssetsPlugin(['*.md'])],
  // Uncomment this if you are using workers.
  // worker: {
  //   plugins: () => [ nxViteTsPaths() ],
  // },
  build: {
    outDir: './dist/familyflix',
    emptyOutDir: true,
    reportCompressedSize: true,
    commonjsOptions: {
      transformMixedEsModules: true,
    },
  },
  test: {
    name: 'familyflix',
    watch: false,
    globals: true,
    environment: 'jsdom',
    // Vitest's 5000ms default is tuned for unit tests. This suite renders real
    // component trees through jsdom and styled-components, and does it under 43
    // parallel workers, where the heaviest integration tests — a whole genre of
    // poster cards, uncapped — measure in seconds rather than milliseconds and
    // get slower the busier the machine is. State the margin rather than
    // inheriting a default that has nothing to do with this kind of test.
    testTimeout: 20000,
    // The same margin for the waits inside a test.
    setupFiles: ['src/test-support/patientWaits/patientWaits.ts'],
    include: [
      '{src,server,tests}/**/*.{test,spec}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}',
      // The commit hooks' own units. They are tooling rather than app code, so
      // they live beside the hooks that run them — but a hook that decides what
      // the typecheck gate does is exactly the thing that should not be the one
      // file nobody tests.
      '.husky/**/*.{test,spec}.{ts,mts}',
      // The lint rule of our own, and what runs it.
      'eslint-rules/**/*.{test,spec}.ts',
      // The Desktop shell's units. Each suite declares the node environment:
      // Electron is never launched in a test, its world is injected.
      'electron/**/*.{test,spec}.{ts,mts}',
      // The end-to-end harness's own units. Only `test-support/`: the specs under
      // `e2e/specs/` are Playwright's, and need the built app.
      'e2e/test-support/**/*.test.ts',
    ],
    reporters: ['default'],
    coverage: {
      reportsDirectory: './coverage/familyflix',
      provider: 'v8' as const,
    },
  },
}));
