import {
  describe,
  it,
  expect,
  vi,
  beforeAll,
  afterAll,
  afterEach,
} from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ComponentType } from 'react';
import {
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build, type Rolldown } from 'vite';

import type { GenrePageProps } from './GenrePage';
import { theme } from '@/styles/theme';
import type { GenrePayload, Series, SeriesGenrePayload } from '@/types';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { okResponse } from '@/test-support/fakeResponse/fakeResponse';

/**
 * Issue #733: the **Genre page** in the built app.
 *
 * The installed app runs what `vite build` makes of the source, not the source
 * the other suites import. Built on Windows, the page threw _useGenreTitles
 * must be used within a GenreTitlesProvider_: `GenrePage` reaches
 * `GenreTitles` by the `@/` alias, which the tsconfig-paths plugin resolves to
 * a backslashed path, while `GenreBack`, `GenreHeading` and `GenreGrid` reach
 * it relatively, as Vite's forward-slashed one. One file, two module ids, so
 * the bundle held two copies of it and two contexts: the provider filled one
 * and the hooks read the other.
 *
 * So these tests build the page through the app's own `vite.config.mts`, as
 * `electron:start` does, and render what comes out. The page is the library
 * entry; the packages stay external, so the built page and this suite share one
 * React, one router and one styled-components.
 */

const root = resolve(import.meta.dirname, '../../..');
/**
 * Git ignores `tmp/`, and outside `node_modules` Vitest transforms the build as
 * it does a test, so the built page's imports resolve as this suite's do.
 */
const outDir = join(root, 'tmp');

let workDir = '';
let BuiltGenrePage: ComponentType<GenrePageProps>;

/** A bare package import (`react`, `react-router-dom/...`), not the `@/` alias. */
const isPackage = (id: string) => /^(?![./]|@\/|[A-Za-z]:)/.test(id);

beforeAll(async () => {
  const result = await build({
    configFile: join(root, 'vite.config.mts'),
    logLevel: 'silent',
    build: {
      write: false,
      minify: false,
      copyPublicDir: false,
      lib: {
        entry: join(root, 'src/pages/GenrePage/GenrePage.tsx'),
        formats: ['es'],
        fileName: 'GenrePage',
      },
      rollupOptions: { external: isPackage },
    },
  });
  const outputs = (
    Array.isArray(result) ? result : [result]
  ) as Rolldown.RolldownOutput[];
  const chunk = outputs
    .flatMap(({ output }) => output)
    .find(
      (item): item is Rolldown.OutputChunk =>
        item.type === 'chunk' && item.isEntry
    );
  if (!chunk) throw new Error('the build made no entry chunk');

  mkdirSync(outDir, { recursive: true });
  workDir = mkdtempSync(join(outDir, 'built-genre-page-'));
  const file = join(workDir, 'GenrePage.mjs');
  writeFileSync(file, chunk.code);
  const built = (await import(/* @vite-ignore */ pathToFileURL(file).href)) as {
    default: ComponentType<GenrePageProps>;
  };
  BuiltGenrePage = built.default;
}, 120000);

afterAll(() => {
  if (workDir) rmSync(workDir, { recursive: true, force: true });
  if (readdirSync(outDir).length === 0) rmSync(outDir, { recursive: true });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function makeSeries(overrides: Partial<Series> = {}): Series {
  return {
    id: 's1',
    tmdbId: null,
    title: 'Harbor Days',
    year: 2021,
    endYear: null,
    synopsis: null,
    creator: null,
    cast: [],
    rating: null,
    isFavorite: false,
    posterPath: null,
    backdropPath: null,
    originalTitle: null,
    tmdbScore: null,
    genres: [],
    watched: false,
    videoQuality: null,
    createdAt: '2026-09-23T00:00:00.000Z',
    updatedAt: '2026-09-23T00:00:00.000Z',
    ...overrides,
  };
}

const MOVIES: GenrePayload = {
  genre: 'Action',
  total: 2,
  movies: [
    makeMovie({ id: 'a1', title: 'Northwind' }),
    makeMovie({ id: 'a2', title: 'Northern Star' }),
  ],
};

const SERIES: SeriesGenrePayload = {
  genre: 'Drama',
  total: 2,
  series: [
    makeSeries({ id: 's1', title: 'Harbor Days' }),
    makeSeries({ id: 's2', title: 'Lighthouse Keepers' }),
  ],
};

function serve(body: GenrePayload | SeriesGenrePayload) {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL) =>
      Promise.resolve(
        // The first Then pill's read (issue #752): nothing to offer.
        okResponse(
          String(input).endsWith('/next') ? { total: 0, genres: [] } : body
        )
      )
    )
  );
}

/** The built page at `url`, routed the way `App` routes it. */
function renderBuilt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/genre/:name" element={<BuiltGenrePage />} />
          <Route path="/genre-less" element={<BuiltGenrePage mode="other" />} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('GenrePage, as the installed app builds it', () => {
  it('opens /genre/:name under Movies', async () => {
    serve(MOVIES);

    renderBuilt('/genre/Action');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Action' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Northwind' })
    ).toBeDefined();
  });

  it('opens /genre/:name under ?tab=series', async () => {
    serve(SERIES);

    renderBuilt('/genre/Drama?tab=series');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Drama' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Harbor Days' })
    ).toBeDefined();
  });

  it('opens /genre-less under Movies', async () => {
    serve({ ...MOVIES, genre: '' });

    renderBuilt('/genre-less');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Other movies' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Northwind' })
    ).toBeDefined();
  });

  it('opens /genre-less under ?tab=series', async () => {
    serve({ ...SERIES, genre: '' });

    renderBuilt('/genre-less?tab=series');

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Other series' })
    ).toBeDefined();
    expect(
      await screen.findByRole('button', { name: 'Harbor Days' })
    ).toBeDefined();
  });
});
