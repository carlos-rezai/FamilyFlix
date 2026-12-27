import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { MovieForm } from './MovieForm';
import { theme } from '@/styles/theme';
import type { Genre, ImportProblemDetail, Movie, SeriesDetail } from '@/types';
import {
  LocationProbe,
  pathname,
} from '@/test-support/LocationProbe/LocationProbe';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeEpisode,
  makeSeries,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import {
  conflictResponse,
  noContentResponse,
  notFoundResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { heldFetch } from '@/test-support/heldFetch/heldFetch';
import {
  shownText,
  visibleLabel,
} from '@/test-support/visibleLabel/visibleLabel';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { SyncAround } from '@/test-support/SyncAround/SyncAround';

/**
 * 53, Loading states, Phase 2 (issue #484): a save that waits.
 *
 * The **Movie form**'s save runs on the **Loader timing**, for every job and
 * both kinds: the button locks at once on its idle label, reads _Saving…_ only
 * once the save has run 300ms, and the form leaves only after the 500ms hold,
 * because the leaving follows the save's promise.
 *
 * The form is filled on real timers (a pick goes through `user-event`), and
 * the clock is faked from the press on.
 *
 * A label reads only as drawn: the button lays out both its labels in one
 * cell and hides the one not drawn, so a label counts only outside
 * `aria-hidden` (issue #678).
 */

const POOL: Genre[] = ['Action', 'Comedy', 'Drama'].map((name, index) => ({
  id: `g${index + 1}`,
  name,
}));

const MOVIE: Movie = makeMovie({
  id: 'a1',
  title: 'The Lantern Keeper',
  year: 2019,
  videoPath: 'the-lantern-keeper-2019/lantern.mp4',
});

const SERIES = makeSeries({ id: 'harbor', title: 'Harbor & Vine' });

const PILOT = {
  ...makeEpisode(1, 1),
  title: 'Pilot',
  videoPath: 'harbor-vine/season-01/S01E01.mkv',
};

const DETAIL: SeriesDetail = {
  series: SERIES,
  seasons: [{ number: 1, episodes: [PILOT], next: PILOT, posterPath: null }],
  next: PILOT,
};

/** A run's unfiled film, the record `a1`, as _Resolve_ opens it. */
const PROBLEM: ImportProblemDetail = {
  id: 'p9',
  kind: 'missing-meta',
  title: 'The Lantern Keeper',
  reason:
    "Imported, but the row has no genre, so it won't appear in any genre row.",
  movieId: MOVIE.id,
  row: { title: 'The Lantern Keeper', year: 2019, genres: [] },
  folder: 'C:\\Movies\\The.Lantern.Keeper.2019',
  candidates: [],
  files: { videos: [], subtitles: [] },
};

/** Every write the form has sent: a Resolve's `POST` or an edit's `PATCH`. */
const writes = () =>
  fetchMock.mock.calls.filter(
    ([, init]) => init?.method === 'POST' || init?.method === 'PATCH'
  );

const { fetchMock, respond } = heldFetch((url, init) => {
  if (url === '/api/sync/problems/dismiss') {
    return noContentResponse();
  }
  if (init?.method === 'POST' || init?.method === 'PATCH') {
    return undefined;
  }
  if (url.includes('/api/genres/pool')) {
    return okResponse({ genres: POOL });
  }
  if (url.includes('/api/sync/problems/')) {
    return okResponse(PROBLEM);
  }
  if (url.includes('/api/series/')) {
    return okResponse(DETAIL);
  }
  if (url.includes('/api/movies/')) {
    return okResponse(MOVIE);
  }
  return notFoundResponse('Not here');
});

afterEach(() => {
  vi.useRealTimers();
});

/** The form at the end of `entries`, every read on mount settled. */
async function renderAt(entries: string[]) {
  const view = render(
    <SyncAround>
      <MemoryRouter initialEntries={entries} initialIndex={entries.length - 1}>
        <ThemeProvider theme={theme}>
          <MovieForm />
          <LocationProbe />
        </ThemeProvider>
      </MemoryRouter>
    </SyncAround>
  );
  await act(async () => undefined);
  await act(async () => undefined);
  return view;
}

/** The save button, under whichever label it wears. */
const saveButton = () =>
  screen.getByRole('button', {
    name: /^(save changes|save & continue|saving…)$/i,
  }) as HTMLButtonElement;

const titleField = () =>
  screen.getByRole('textbox', { name: 'Title' }) as HTMLInputElement;

/** Press Save on a faked clock. */
function pressSave() {
  vi.useFakeTimers();
  fireEvent.click(saveButton());
}

interface Job {
  name: string;
  open: () => Promise<unknown>;
  idleLabel: string;
  busyLabel: string;
  answer: () => Response;
  /** Where the form is before it leaves, and where it lands after. */
  at: string;
  landing: string;
}

const JOBS: Job[] = [
  {
    name: 'a movie edit',
    open: async () => {
      await renderAt(['/movie/a1', '/edit?movie=a1']);
      fireEvent.change(titleField(), {
        target: { value: 'The Lantern Keeper (restored)' },
      });
    },
    idleLabel: 'Save changes',
    busyLabel: 'Saving…',
    answer: () => okResponse(MOVIE),
    at: '/edit',
    landing: '/movie/a1',
  },
  {
    name: 'a series edit',
    open: async () => {
      await renderAt(['/series/harbor', '/edit?series=harbor']);
      fireEvent.change(titleField(), { target: { value: 'Harbor and Vine' } });
    },
    idleLabel: 'Save changes',
    busyLabel: 'Saving…',
    answer: () => okResponse(SERIES),
    at: '/edit',
    landing: '/series/harbor',
  },
  {
    name: 'a resolve',
    open: async () => {
      await renderAt(['/settings', '/sync', '/edit?movie=a1&problem=p9']);
    },
    idleLabel: 'Save & continue',
    busyLabel: 'Saving…',
    answer: () => okResponse(MOVIE),
    at: '/edit',
    landing: '/sync',
  },
];

describe.each(JOBS)(
  'MovieForm: $name saves on the Loader timing',
  ({ open, idleLabel, busyLabel, answer, at, landing }) => {
    it(`locks at once on ${idleLabel}, and reads ${busyLabel} only after 300ms`, async () => {
      await open();
      pressSave();

      // Locked at once, but nothing drawn: the idle label, busy and disabled.
      expect(saveButton().disabled).toBe(true);
      expect(saveButton().getAttribute('aria-busy')).toBe('true');
      expect(visibleLabel(saveButton())).toBe(idleLabel);

      await advanceClock(299);
      expect(visibleLabel(saveButton())).toBe(idleLabel);
      expect(shownText(busyLabel)).toEqual([]);

      await advanceClock(1);
      expect(visibleLabel(saveButton())).toBe(busyLabel);
      expect(
        saveButton().querySelector('[aria-live="polite"]')?.textContent
      ).toBe(busyLabel);

      await respond(answer());
      await advanceClock(500);
    });

    it('never draws its busy label for a save under 300ms, and leaves at once', async () => {
      await open();
      pressSave();

      await advanceClock(100);
      expect(visibleLabel(saveButton())).toBe(idleLabel);
      await respond(answer());
      await advanceClock(0);

      expect(pathname()).toBe(landing);
      expect(shownText(busyLabel)).toEqual([]);
    });

    it('leaves only once the 500ms hold is out', async () => {
      await open();
      pressSave();

      // Shown at 300ms; the save lands at 400ms; the hold runs to 800ms.
      await advanceClock(400);
      await respond(answer());

      await advanceClock(399);
      expect(pathname()).toBe(at);
      expect(visibleLabel(saveButton())).toBe(busyLabel);

      await advanceClock(1);
      expect(pathname()).toBe(landing);
    });

    it('sends one request for a double click, locked from the first press', async () => {
      await open();
      vi.useFakeTimers();

      const button = saveButton();
      fireEvent.click(button);
      fireEvent.click(button);
      fireEvent.doubleClick(button);

      expect(button.getAttribute('aria-busy')).toBe('true');
      expect(writes()).toHaveLength(1);

      await respond(answer());
      await advanceClock(500);
    });
  }
);

/** What the two edits owe every screen: story 82 to 84's rules. */
describe.each(JOBS.slice(0, 2))(
  'MovieForm: $name by keyboard, refused and slow',
  ({ open, idleLabel, busyLabel, answer, at }) => {
    it('reaches each of its buttons by Tab, with the focus ring', async () => {
      await open();
      const buttons = screen.getAllByRole('button') as HTMLButtonElement[];
      // The Rating picker's segments keep the browser's own outline.
      const rating = screen.getByRole('group', { name: /your rating/i });
      const wanted = new Set(
        buttons.filter((button) => !button.disabled && !rating.contains(button))
      );

      for (let step = 0; step < 200 && wanted.size > 0; step += 1) {
        await userEvent.tab();
        const focused = document.activeElement as HTMLButtonElement;
        if (wanted.delete(focused)) {
          const ring = resolvedStyle(focused, { focusVisible: true });
          expect(ring['box-shadow'] ?? focused.outerHTML).toContain(
            '0 0 0 3px'
          );
        }
      }

      expect([...wanted].map((button) => button.textContent)).toEqual([]);
    });

    it('draws a refusal as an alert, the form standing with all that was typed', async () => {
      await open();
      const typed = titleField().value;
      pressSave();

      await respond(conflictResponse('Heat already plays this file.'));
      await advanceClock(500);

      expect(screen.getByRole('alert').textContent).toBe(
        'Heat already plays this file.'
      );
      expect(pathname()).toBe(at);
      expect(titleField().value).toBe(typed);
      expect(visibleLabel(saveButton())).toBe(idleLabel);
    });

    it('keeps its busy words under reduced motion, their shine stopped', async () => {
      await open();
      pressSave();
      await advanceClock(300);

      const words = saveButton().querySelector('[aria-live="polite"]');
      expect(words?.textContent).toBe(busyLabel);
      const still = resolvedStyle(words as Element, { reducedMotion: true });
      expect(still['mask-image']).toBe('none');
      expect(still['visibility'] ?? 'visible').toBe('visible');

      await respond(answer());
      await advanceClock(500);
    });
  }
);
