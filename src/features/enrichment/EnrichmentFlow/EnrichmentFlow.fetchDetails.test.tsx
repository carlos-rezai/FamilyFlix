import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { SnackbarProvider } from '@/App/SnackbarProvider/SnackbarProvider';
import { DisplayPreferenceContext } from '@/App/useDisplayPreference/useDisplayPreference';
import { EnrichmentFlow } from './EnrichmentFlow';
import type {
  Decision,
  EnrichmentRun,
  EnrichmentSummary,
  LibraryTree,
} from '@/types';
import { theme } from '@/styles/theme';
import {
  conflictResponse,
  createdResponse,
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeDisplayPreferenceApi } from '@/test-support/makeDisplayPreferenceApi/makeDisplayPreferenceApi';
import { makeEnrichmentRun } from '@/test-support/makeEnrichmentRun/makeEnrichmentRun';
import { makeLibraryMovie } from '@/test-support/makeLibraryTitle/makeLibraryTitle';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { snackbarStack } from '@/test-support/snackbarStack/snackbarStack';

/**
 * 94, Library sync, Phase 17 (issue #929): the **Enrichment flow** is **Fetch
 * details**, over _Just this movie_ or _Pick titles_ and nothing wider, in the
 * words of `feat.EnrichmentFlow.dc.html`. Its setup reads a summary of the key,
 * the connection and the folders, and no step says sync.
 */

type FetchFn = (
  input: RequestInfo | URL,
  init?: RequestInit
) => Promise<Response>;

const MOVIES = 'D:\\Movies';

const SUMMARY: EnrichmentSummary = {
  keySet: true,
  online: true,
  libraryFolders: [MOVIES],
};

const LIBRARY: LibraryTree = {
  folders: [{ id: 'f1', path: MOVIES, reachable: true, scanned: true }],
  titles: [
    makeLibraryMovie({ id: 'm1', title: 'Heat', libraryFolderId: 'f1' }),
    makeLibraryMovie({ id: 'm2', title: 'Coco', libraryFolderId: 'f1' }),
  ],
};

const DECISION: Decision = {
  id: 'd1',
  kind: 'missing',
  title: 'Sundial',
  reason: 'Nothing on TMDB matched this title.',
  path: null,
  query: 'Sundial',
};

const RUNNING = makeEnrichmentRun({
  scope: 'single',
  movieId: 'm1',
  total: 8,
  done: 3,
  currentItem: 'Heat',
});

let fetchMock: ReturnType<typeof vi.fn<FetchFn>>;

const isStart = (input: RequestInfo | URL, init?: RequestInit) =>
  String(input) === '/api/enrichment' && init?.method === 'POST';

/** A server holding `held` as the Current run; a start answers `answer`. */
function serve(
  held: EnrichmentRun | null = null,
  answer: () => Response = () => createdResponse(RUNNING)
) {
  fetchMock.mockImplementation((input, init) => {
    if (isStart(input, init)) return Promise.resolve(answer());
    const answers: Record<string, unknown> = {
      '/api/enrichment': SUMMARY,
      '/api/enrichment/current': held,
      '/api/library-tree': LIBRARY,
      '/api/movies/m1': makeMovie({ id: 'm1', title: 'Heat' }),
    };
    const body = answers[String(input)] ?? null;
    return Promise.resolve(
      body === null ? notFoundResponse('Not found') : okResponse(body)
    );
  });
}

beforeEach(() => {
  fetchMock = vi.fn<FetchFn>();
  vi.stubGlobal('fetch', fetchMock);
  serve();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function open(entry: string) {
  render(
    <MemoryRouter initialEntries={[entry]}>
      <ThemeProvider theme={theme}>
        <DisplayPreferenceContext.Provider
          value={makeDisplayPreferenceApi({ tmdbRatings: false })}
        >
          <SnackbarProvider>
            <EnrichmentFlow />
          </SnackbarProvider>
        </DisplayPreferenceContext.Provider>
      </ThemeProvider>
    </MemoryRouter>
  );
}

const FOR_HEAT = '/enrich?movie=m1';

/** What the screen says and names, its labels with it. */
const saysSync = () =>
  /sync/i.test(
    [
      document.body.textContent,
      ...Array.from(document.querySelectorAll('[aria-label]')).map((each) =>
        each.getAttribute('aria-label')
      ),
    ].join(' ')
  );

describe('EnrichmentFlow: Fetch details, its setup', () => {
  it('asks What to fetch, over the one title it was opened for', async () => {
    open(FOR_HEAT);

    const scopes = await screen.findByRole('radiogroup', {
      name: 'What to fetch',
    });

    expect(
      screen.getByRole('heading', { name: 'Fetch details' })
    ).toBeDefined();
    expect(
      within(scopes)
        .getAllByRole('radio')
        .map((card) => card.textContent)
    ).toEqual([expect.stringMatching(/^Just this movie/)]);
    expect(saysSync()).toBe(false);
  });

  it('offers Pick titles alone, chosen, with no title named', async () => {
    open('/enrich');

    const cards = await screen.findAllByRole('radio');

    expect(cards.map((card) => card.textContent)).toEqual([
      'Pick titlesChoose them folder by folder',
    ]);
    expect(cards[0].getAttribute('aria-checked')).toBe('true');
    const start = screen.getByRole<HTMLButtonElement>('button', {
      name: 'Fetch details for 0 titles',
    });
    expect(start.disabled).toBe(true);
    expect(saysSync()).toBe(false);
  });

  it('counts the Pick on its card and on Start, and posts it', async () => {
    open('/enrich');
    fireEvent.click(await screen.findByText(MOVIES));

    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'Pick “Heat”' })
    );

    const start = await screen.findByRole('button', {
      name: 'Fetch details for 1 title',
    });
    expect(screen.getByRole('radio').textContent).toContain(
      '1 title picked from your library'
    );
    start.focus();
    expect(document.activeElement).toBe(start);
    expect(
      resolvedStyle(start, { focusVisible: true })['box-shadow']
    ).toContain('0 0 0 3px');
    fireEvent.click(start);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([i, n]) => isStart(i, n))).toBe(true)
    );
    const [, init] = fetchMock.mock.calls.find(([i, n]) => isStart(i, n)) ?? [];
    expect(JSON.parse(String(init?.body))).toMatchObject({
      scope: 'picked',
      movieIds: ['m1'],
      seriesIds: [],
    });
  });
});

describe('EnrichmentFlow: Fetch details, running and reviewed', () => {
  it('reads Fetching details…, its count announced politely', async () => {
    serve(RUNNING);
    open(FOR_HEAT);

    expect(await screen.findByText('Fetching details…')).toBeDefined();
    const count = screen.getByText('3 of 8 looked up');
    expect(count.closest('[aria-live="polite"]')).not.toBeNull();
    expect(saysSync()).toBe(false);
  });

  it('keeps nothing turning under reduced motion, its words staying', async () => {
    serve(RUNNING);
    open(FOR_HEAT);

    expect(await screen.findByText('Fetching details…')).toBeDefined();
    for (const element of document.body.querySelectorAll('*')) {
      const style = resolvedStyle(element, { reducedMotion: true });
      const animated = (style['animation'] ?? 'none') !== 'none';
      const count = style['animation-iteration-count'] ?? '1';
      expect(animated && !count.startsWith('1')).toBe(false);
    }
  });

  it('offers Fetch again on its review', async () => {
    serve({ ...RUNNING, phase: 'review', done: 8, decisions: [DECISION] });
    open(FOR_HEAT);

    expect(
      await screen.findByRole('button', { name: 'Fetch again' })
    ).toBeDefined();
    expect(saysSync()).toBe(false);
  });
});

describe('EnrichmentFlow: Fetch details over another run', () => {
  it.each<[string, Partial<EnrichmentRun>, string]>([
    [
      'a Pick',
      { scope: 'picked', movieId: undefined },
      "Starting lets go of the picked titles' details waiting for review.",
    ],
    [
      'another movie',
      { movieId: 'm9' },
      "Starting lets go of another movie's details waiting for review.",
    ],
    [
      'another series',
      { movieId: undefined, seriesId: 's9' },
      "Starting lets go of another series' details waiting for review.",
    ],
  ])('says whose review Start lets go of: %s', async (_whose, run, line) => {
    serve({ ...RUNNING, phase: 'review', decisions: [DECISION], ...run });
    open(FOR_HEAT);

    expect(await screen.findByText(line)).toBeDefined();
  });

  it('refuses a second one in an alert, in its own words', async () => {
    serve({ ...RUNNING, movieId: 'm9' }, () =>
      conflictResponse('Details are already being fetched')
    );
    open(FOR_HEAT);

    fireEvent.click(
      await screen.findByRole('button', { name: 'Fetch details' })
    );

    const notice = await within(snackbarStack()).findByRole('alert');
    expect(notice.textContent).toContain('Details are already being fetched.');
  });
});
