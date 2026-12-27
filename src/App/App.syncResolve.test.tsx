import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import App from './App';
import {
  fakeSyncApi,
  type FakeSyncState,
} from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeFinishedSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import type { ImportProblemDetail } from '@/types';

/**
 * 94, Library sync, Phase 6 (issue #917): the slice's walk through the real
 * route table. _Resolve_ on a **Problem** of the sync's review opens the
 * **Movie form** filled with what was found; a save, a skip or Back comes back
 * to the review, the row gone after the first two. A refusal is said on the
 * form, which stays as it was. All of it over `/api/sync/problems/`: the old
 * import's routes are not served here, so a call to one fails.
 */

const CUT = 'E:\\Movies\\Northwind (1990)\\Northwind.mp4';
const BONUS = 'E:\\Movies\\Lighthouse Keepers\\Season 01\\Bonus One.mp4';

const FILM: ImportProblemDetail = {
  id: 'no-video:northwind',
  kind: 'no-video',
  title: 'Northwind (1990)',
  reason: 'More than one video.',
  row: { title: 'Northwind', year: 1990, genres: [] },
  folder: 'E:\\Movies\\Northwind (1990)',
  files: { video: CUT, videos: [CUT], subtitles: [] },
};
const SHOW: ImportProblemDetail = {
  id: 'unplaced:lighthouse',
  kind: 'unplaced',
  title: 'Lighthouse Keepers',
  reason: 'One video has no episode number.',
  row: { title: 'Lighthouse Keepers', year: 2019, genres: [] },
  folder: 'E:\\Movies\\Lighthouse Keepers',
  files: { videos: [BONUS], subtitles: [] },
};
const NO_GENRE: ImportProblemDetail = {
  id: 'missing-meta:heat',
  kind: 'missing-meta',
  title: 'Heat',
  reason: 'It has no genre.',
  movieId: 'm1',
  row: { title: 'Heat', genres: [] },
  files: { videos: [], subtitles: [] },
};

let api: ReturnType<typeof fakeSyncApi>;

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The app on the review of a finished sync that raised one Problem. */
async function openReview(
  detail: ImportProblemDetail,
  state: Partial<FakeSyncState> = {}
) {
  api = fakeSyncApi(
    {
      current: makeFinishedSync({ added: 4, raised: 1, problems: [detail] }),
      details: { [detail.id]: detail },
      ...state,
    },
    {
      '/api/settings': makeSettings(),
      '/api/library-folders': [{ ...makeLibraryFolder(), leftOut: 0 }],
      '/api/genres/pool': { genres: [{ id: 'g1', name: 'Drama' }] },
      '/api/movies/m1': makeMovie({ id: 'm1', title: 'Heat' }),
    }
  );
  vi.stubGlobal('fetch', vi.fn(api.fetch));
  render(
    <MemoryRouter initialEntries={['/settings', '/sync']} initialIndex={1}>
      <App />
      <LocationProbe />
    </MemoryRouter>
  );
  await screen.findByText(detail.reason);
}

/** Tabs to a control, which must draw the focus ring once it is reached. */
async function tabTo(control: HTMLElement): Promise<void> {
  for (let step = 0; step < 60; step += 1) {
    if (document.activeElement === control) {
      expect(
        resolvedStyle(control, { focusVisible: true })['box-shadow']
      ).toContain('0 0 0 3px');
      return;
    }
    await userEvent.tab();
  }
  throw new Error(`never reached by Tab: ${control.textContent}`);
}

const resolveLink = () => screen.findByRole('link', { name: 'Resolve' });
const saveButton = () =>
  screen.findByRole('button', { name: /save & continue/i });
const titleField = () =>
  // An episode's row has one of its own, below the form's.
  screen.getAllByRole('textbox', { name: /title/i })[0] as HTMLInputElement;

/** _Resolve_, then the form once it is filled. */
async function openForm(): Promise<HTMLElement> {
  await userEvent.click(await resolveLink());
  const save = await saveButton();
  expect(pathname()).toBe('/edit');
  return save;
}

/** Back on the review, with the row it was opened from gone. */
async function expectSettled(detail: ImportProblemDetail): Promise<void> {
  await waitFor(() => expect(pathname()).toBe('/sync'));
  await screen.findByRole('heading', { level: 1, name: 'Sync library' });
  await waitFor(() => expect(screen.queryByText(detail.reason)).toBeNull());
}

const sent = (index = 0) => api.presses()[index].body as FormData;

describe('App: a Resolve from the sync’s review', () => {
  it('opens the form on what was found, and saves it back to a shorter review, by keyboard alone', async () => {
    await openReview(FILM);

    await tabTo(await resolveLink());
    await userEvent.keyboard('{Enter}');
    const save = await saveButton();

    expect(document.body.textContent).toContain('Resolving import · Northwind');
    expect(titleField().value).toBe('Northwind');
    expect(screen.getByText('Northwind.mp4')).toBeDefined();
    await userEvent.clear(titleField());
    await userEvent.type(titleField(), 'North by Wind');
    await tabTo(save);
    await userEvent.keyboard('{Enter}');

    await expectSettled(FILM);
    expect(api.presses().map(({ press }) => press)).toEqual([
      `${encodeURIComponent(FILM.id)}/resolve`,
    ]);
    expect(sent().get('title')).toBe('North by Wind');
    expect(sent().get('videoPath')).toBe(CUT);
  });

  it('opens a show with an episode for each video found, and saves it', async () => {
    await openReview(SHOW);

    const save = await openForm();
    expect(titleField().value).toBe('Lighthouse Keepers');
    expect(screen.getByText(/Bonus One\.mp4/)).toBeDefined();
    await userEvent.click(save);

    await expectSettled(SHOW);
    expect(api.presses()[0].press).toBe(
      `${encodeURIComponent(SHOW.id)}/resolve`
    );
    expect(JSON.parse(String(sent().get('episode')))).toMatchObject({
      season: 1,
      number: 1,
      videoPath: BONUS,
    });
  });

  it('edits a film already held, then settles its row', async () => {
    await openReview(NO_GENRE);

    const save = await openForm();
    expect(titleField().value).toBe('Heat');
    await userEvent.click(save);

    await expectSettled(NO_GENRE);
    expect(
      api.calls.filter(({ method }) => method === 'PATCH').map((c) => c.path)
    ).toEqual(['/api/movies/m1']);
    expect(api.presses()).toEqual([
      { press: 'dismiss', body: { ids: [NO_GENRE.id] } },
    ]);
  });

  it('skips it from the form', async () => {
    await openReview(FILM);

    await openForm();
    await userEvent.click(
      screen.getByRole('button', { name: 'Skip this one' })
    );

    await expectSettled(FILM);
    expect(api.presses()).toEqual([
      { press: 'dismiss', body: { ids: [FILM.id] } },
    ]);
  });

  it.each([
    ['film', FILM],
    ['show', SHOW],
  ])(
    'announces why a %s was refused, and keeps the form and the row',
    async (_which, detail) => {
      const error = 'Heat already plays this file.';
      await openReview(detail, { pressRefusal: { status: 409, error } });

      const save = await openForm();
      const filled = titleField().value;
      await userEvent.click(save);

      expect((await screen.findByRole('alert')).textContent).toBe(error);
      expect(pathname()).toBe('/edit');
      expect(titleField().value).toBe(filled);
      expect(api.state.current?.problems).toHaveLength(1);
    }
  );

  it('says politely that a slow save is going, still under reduced motion', async () => {
    await openReview(FILM, { pressHeld: new Promise(() => undefined) });

    const save = await openForm();
    await userEvent.click(save);

    const words = await within(save).findByText('Saving…');
    await waitFor(() =>
      expect(resolvedStyle(words)['visibility'] ?? 'visible').toBe('visible')
    );
    expect(words.getAttribute('aria-live')).toBe('polite');
    // The sweep over the words is what stops; the words stay.
    const still = resolvedStyle(words, { reducedMotion: true });
    expect(still['mask-image']).toBe('none');
    expect(still['visibility'] ?? 'visible').toBe('visible');
    expect(api.presses()).toHaveLength(1);
  });
});

/** Phase 8 (issue #919): the review is the Last sync's, and may move on. */
describe('App: the Last sync’s review', () => {
  it('returns to the review when the Problem being resolved is gone', async () => {
    await openReview(FILM);
    const save = await openForm();
    // A sync run meanwhile no longer raised it.
    api.state.current = makeFinishedSync({ problems: [] });
    api.state.pressRefusal = {
      status: 404,
      error: `No such problem: ${FILM.id}`,
    };

    await userEvent.click(save);

    await expectSettled(FILM);
  });

  it('is counted in Settings, one fewer for each skipped or settled', async () => {
    await openReview(FILM, {
      current: null,
      last: makeFinishedSync({ raised: 3, problems: [FILM, SHOW, NO_GENRE] }),
      details: { [FILM.id]: FILM, [SHOW.id]: SHOW, [NO_GENRE.id]: NO_GENRE },
    });
    const back = () =>
      userEvent.click(screen.getByRole('button', { name: 'Back to Settings' }));

    await back();
    await userEvent.click(
      await screen.findByRole('button', { name: '3 need attention' })
    );
    const [skip] = await screen.findAllByRole('button', { name: 'Skip' });
    await userEvent.click(skip);
    await waitFor(() => expect(api.state.last?.problems).toHaveLength(2));
    await back();
    await userEvent.click(
      await screen.findByRole('button', { name: '2 need attention' })
    );
    await userEvent.click(
      (await screen.findAllByRole('link', { name: 'Resolve' }))[0]
    );
    await userEvent.click(await saveButton());
    await waitFor(() => expect(pathname()).toBe('/sync'));
    await waitFor(() => expect(api.state.last?.problems).toHaveLength(1));
    await back();

    expect(
      await screen.findByRole('button', { name: '1 needs attention' })
    ).toBeDefined();
  });
});
