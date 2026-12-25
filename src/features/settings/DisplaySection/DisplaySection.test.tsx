import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { DisplaySection } from './DisplaySection';
import { DisplayPreferenceProvider } from '@/App/DisplayPreferenceProvider/DisplayPreferenceProvider';
import type { Settings } from '@/types';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  okResponse,
  serverErrorResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import * as sectionStyles from '../section.styles';
import * as playbackStyles from '../PlaybackSection/PlaybackSection.styles';

/**
 * 27 — Ultrawide margins, Phase 1 (issue #249).
 *
 * The **Display group**: the `Display` **Group heading** over one **Section
 * card** holding a single row — _Ultrawide margins_, its line, and the
 * `Toggle` on the right, `label="Ultrawide margins"`, reading and writing
 * through `useDisplayPreference`. While the value is `null` the Toggle is not
 * drawn — **Blank until it lands**.
 *
 * Rendered under the real `DisplayPreferenceProvider` over a stubbed `fetch`,
 * so "a press writes through the provider" is asserted as the post it makes.
 */

const SETTINGS_ROUTE = '/api/settings';
const WRITE_ROUTE = '/api/settings/ultrawide-margins';
const TMDB_ROUTE = '/api/settings/tmdb-ratings';

const LINE =
  'Keep everything in the middle of a very wide screen, so the rows fit without turning your head. Smaller screens look the same either way.';

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;

/** What the settings read answers: `'held'` never answers. */
let settingsRead: Settings | 'held';

beforeEach(() => {
  settingsRead = makeSettings();
  fetchMock = vi
    .fn<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
    .mockImplementation((input, init) => {
      const url = String(input);
      if (url === SETTINGS_ROUTE) {
        return settingsRead === 'held'
          ? new Promise<Response>(() => undefined)
          : Promise.resolve(okResponse(settingsRead));
      }
      if (url === WRITE_ROUTE && init?.method === 'POST') {
        const { value } = JSON.parse(String(init.body)) as { value: boolean };
        return Promise.resolve(okResponse({ value }));
      }
      if (url === TMDB_ROUTE && init?.method === 'POST') {
        const { value } = JSON.parse(String(init.body)) as { value: boolean };
        // The server keeps what it was sent, so the next read answers it.
        if (settingsRead !== 'held') {
          settingsRead = { ...settingsRead, tmdbRatings: value };
        }
        return Promise.resolve(okResponse({ value }));
      }
      return Promise.reject(new Error(`Unexpected request: ${url}`));
    });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderSection() {
  return render(
    <ThemeProvider theme={theme}>
      <DisplayPreferenceProvider>
        <DisplaySection />
      </DisplayPreferenceProvider>
    </ThemeProvider>
  );
}

/** The posts issued so far, as the values their bodies carried. */
function postedValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        String(input) === WRITE_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const toggle = () => screen.findByRole('switch', { name: 'Ultrawide margins' });

describe('DisplaySection — the copy', () => {
  it('draws the Display heading over the row’s title and line, verbatim', () => {
    renderSection();

    const heading = screen.getByText('Display');
    const title = screen.getByText('Ultrawide margins');
    const line = screen.getByText(LINE);

    expect(getComputedStyle(heading).textTransform).toBe('uppercase');
    expect(comesBefore(heading, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
  });
});

describe('DisplaySection — the Toggle', () => {
  it('is not drawn while the value is null', () => {
    settingsRead = 'held';
    renderSection();

    expect(screen.getByText('Ultrawide margins')).toBeDefined();
    expect(screen.queryByRole('switch')).toBeNull();
  });

  it('is a switch named Ultrawide margins, off when the stored value is off', async () => {
    renderSection();

    expect((await toggle()).getAttribute('aria-checked')).toBe('false');
  });

  it('reads on when the stored value is on', async () => {
    settingsRead = makeSettings({ ultrawideMargins: true });
    renderSection();

    expect((await toggle()).getAttribute('aria-checked')).toBe('true');
  });

  it('writes through the provider when pressed, and reflects the new value', async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await toggle());

    expect((await toggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedValues()).toEqual([true]));
  });

  it('writes false when pressed from on', async () => {
    settingsRead = makeSettings({ ultrawideMargins: true });
    const user = userEvent.setup();
    renderSection();

    await user.click(await toggle());

    expect((await toggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedValues()).toEqual([false]));
  });
});

/**
 * The row furniture's second caller: `Row`, `RowTitle` and `RowDesc` move up
 * out of the Playback section's styles into the shared `section.styles`, and
 * both sections import them from there — "written twice, extracted once".
 */
describe('the Setting row furniture — exported once, shared', () => {
  const FURNITURE = ['Row', 'RowTitle', 'RowDesc'] as const;
  const source = (path: string) =>
    readFileSync(
      // Joined by `node:path`, not `new URL(`../${path}`, import.meta.url)`:
      // Vite rewrites that dynamic-template shape as an asset glob, and the
      // path comes out `undefined`.
      join(dirname(fileURLToPath(import.meta.url)), '..', path),
      'utf8'
    );

  it('is exported from the shared section styles', () => {
    for (const name of FURNITURE) {
      expect(sectionStyles).toHaveProperty(name);
    }
  });

  it('is no longer exported from the Playback section’s styles', () => {
    for (const name of FURNITURE) {
      expect(playbackStyles).not.toHaveProperty(name);
    }
  });

  it.each([
    'PlaybackSection/PlaybackSection.tsx',
    'DisplaySection/DisplaySection.tsx',
  ])('is imported by %s from the shared section styles', (path) => {
    const imports = source(path).match(
      /import\s*\{([^}]*)\}\s*from\s*'\.\.\/section\.styles'/
    );

    expect(imports).not.toBeNull();
    const names = (imports?.[1] ?? '').split(',').map((name) => name.trim());
    for (const name of FURNITURE) {
      expect(names).toContain(name);
    }
  });
});

/**
 * 43 — TMDB ratings, Phase 1 (issue #369).
 *
 * The Display card's second row, _Fill in ratings from TMDB_, on the same
 * `Row` furniture and `Toggle` as _Ultrawide margins_ and under it: its title,
 * its line, and the switch named for the title, reading and writing
 * `tmdbRatings` through `useDisplayPreference`. Not drawn while `null` —
 * **Blank until it lands**.
 */
const TMDB_TITLE = 'Fill in ratings from TMDB';
const TMDB_LINE =
  "When the family hasn't rated a title, show TMDB's score as its stars, marked TMDB. Your own ratings always come first.";

/** The posts issued to the tmdb-ratings route so far. */
function postedTmdbValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) => String(input) === TMDB_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const tmdbToggle = () => screen.findByRole('switch', { name: TMDB_TITLE });

describe('DisplaySection — Fill in ratings from TMDB, the copy', () => {
  it('draws the second row’s title and line, verbatim, under Ultrawide margins', () => {
    renderSection();

    const first = screen.getByText('Ultrawide margins');
    const title = screen.getByText(TMDB_TITLE);
    const line = screen.getByText(TMDB_LINE);

    expect(comesBefore(first, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
  });

  it('draws the title on the same row furniture as Ultrawide margins', () => {
    renderSection();

    const first = screen.getByText('Ultrawide margins');
    const title = screen.getByText(TMDB_TITLE);

    expect(title.tagName).toBe(first.tagName);
    expect(title.className).toBe(first.className);
  });
});

describe('DisplaySection — Fill in ratings from TMDB, the Toggle', () => {
  it('is not drawn while the value is null', () => {
    settingsRead = 'held';
    renderSection();

    expect(screen.getByText(TMDB_TITLE)).toBeDefined();
    expect(screen.queryByRole('switch', { name: TMDB_TITLE })).toBeNull();
  });

  it('is a switch named for the row, on when the stored value is on', async () => {
    renderSection();

    expect((await tmdbToggle()).getAttribute('aria-checked')).toBe('true');
  });

  it('reads off when the stored value is off', async () => {
    settingsRead = makeSettings({ tmdbRatings: false });
    renderSection();

    expect((await tmdbToggle()).getAttribute('aria-checked')).toBe('false');
  });

  it('writes false through the provider when pressed from on, and reflects it', async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await tmdbToggle());

    expect((await tmdbToggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedTmdbValues()).toEqual([false]));
    expect(postedValues()).toEqual([]);
  });

  it('writes true when pressed from off', async () => {
    settingsRead = makeSettings({ tmdbRatings: false });
    const user = userEvent.setup();
    renderSection();

    await user.click(await tmdbToggle());

    expect((await tmdbToggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedTmdbValues()).toEqual([true]));
  });

  it('leaves the Ultrawide margins switch as it was', async () => {
    const user = userEvent.setup();
    renderSection();

    await user.click(await tmdbToggle());

    expect((await toggle()).getAttribute('aria-checked')).toBe('false');
  });

  it('survives a reload — the next mount reads back what was written', async () => {
    const user = userEvent.setup();
    const first = renderSection();
    await user.click(await tmdbToggle());
    await waitFor(() => expect(postedTmdbValues()).toEqual([false]));
    first.unmount();

    renderSection();

    expect((await tmdbToggle()).getAttribute('aria-checked')).toBe('false');
  });
});

/**
 * 49, Start on Series, Phase 5 (issue #430).
 *
 * The Display card's third row, _Start on_: its title, its line, and the
 * **Pill tabs** (`Movies`, `Series`) on the right, a group named for the
 * title, reading and writing the **Start tab** through
 * `useDisplayPreference`. Not drawn while `startTab` is `null`: **Blank
 * until it lands**. A refused save puts the old pill back; no snackbar on
 * either outcome. The row knows nothing of the library, so an empty one
 * draws it all the same.
 *
 * 89, Playlists, Phase 2 (issue #838): Playlists is a third pill, and the line
 * names it.
 */
const START_ROUTE = '/api/settings/start-tab';
const START_TITLE = 'Start on';
const START_LINE =
  'Which shelf FamilyFlix opens on. You can still switch between Movies, Series and Playlists at the top of the library.';

/** Wraps the shared stub so the start-tab route answers, or refuses. */
function answerStartTab(outcome: 'keep' | 'refuse') {
  const base = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url === START_ROUTE && init?.method === 'POST') {
      if (outcome === 'refuse') {
        return Promise.resolve(serverErrorResponse());
      }
      const { value } = JSON.parse(String(init.body)) as { value: string };
      return Promise.resolve(okResponse({ value }));
    }
    if (url.startsWith('/api/movies') || url.startsWith('/api/series')) {
      return Promise.resolve(okResponse([]));
    }
    return base
      ? base(input, init)
      : Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The posts issued to the start-tab route so far. */
function postedStartTabs(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        String(input) === START_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

type StartPill = 'Movies' | 'Series' | 'Playlists';

const pill = (name: StartPill) => screen.findByRole('button', { name });

const pressed = async (name: StartPill) =>
  (await pill(name)).getAttribute('aria-pressed');

describe('DisplaySection: Start on, the copy', () => {
  it('draws the third row’s title and line, verbatim, under Fill in ratings from TMDB', () => {
    renderSection();

    const tmdbLine = screen.getByText(TMDB_LINE);
    const title = screen.getByText(START_TITLE);
    const line = screen.getByText(START_LINE);

    expect(comesBefore(tmdbLine, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
  });

  it('draws the title on the same row furniture as the other rows', () => {
    renderSection();

    const first = screen.getByText('Ultrawide margins');
    const title = screen.getByText(START_TITLE);

    expect(title.tagName).toBe(first.tagName);
    expect(title.className).toBe(first.className);
  });
});

describe('DisplaySection: Start on, the Pill tabs', () => {
  it('draws no pills while the read is pending', () => {
    settingsRead = 'held';
    renderSection();

    expect(screen.getByText(START_TITLE)).toBeDefined();
    expect(screen.queryByRole('group', { name: START_TITLE })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Movies' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Series' })).toBeNull();
  });

  it('is a group named Start on with the stored Movies pill pressed', async () => {
    renderSection();

    expect(
      await screen.findByRole('group', { name: START_TITLE })
    ).toBeDefined();
    expect(await pressed('Movies')).toBe('true');
    expect(await pressed('Series')).toBe('false');
  });

  it('presses the Series pill when Series is stored', async () => {
    settingsRead = makeSettings({ startTab: 'series' });
    renderSection();

    expect(await pressed('Series')).toBe('true');
    expect(await pressed('Movies')).toBe('false');
  });

  it('posts the other pill when pressed, and presses it', async () => {
    answerStartTab('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await pill('Series'));

    expect(await pressed('Series')).toBe('true');
    expect(await pressed('Movies')).toBe('false');
    await waitFor(() => expect(postedStartTabs()).toEqual(['series']));
  });

  it('posts Playlists when its pill is pressed, and keeps it pressed', async () => {
    answerStartTab('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await pill('Playlists'));

    await waitFor(() => expect(postedStartTabs()).toEqual(['playlists']));
    expect(await pressed('Playlists')).toBe('true');
    expect(await pressed('Movies')).toBe('false');
  });

  it('presses the old pill again when the save is refused', async () => {
    answerStartTab('refuse');
    const user = userEvent.setup();
    renderSection();

    await user.click(await pill('Series'));

    await waitFor(() => expect(postedStartTabs()).toEqual(['series']));
    await waitFor(async () => expect(await pressed('Movies')).toBe('true'));
    expect(await pressed('Series')).toBe('false');
  });

  it.each(['keep', 'refuse'] as const)(
    'shows no snackbar when the save is answered %s',
    async (outcome) => {
      answerStartTab(outcome);
      const user = userEvent.setup();
      renderSection();

      await user.click(await pill('Series'));
      await waitFor(() => expect(postedStartTabs()).toEqual(['series']));
      await waitFor(async () =>
        expect(await pressed(outcome === 'keep' ? 'Series' : 'Movies')).toBe(
          'true'
        )
      );

      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );

  it('draws the row with an empty library', async () => {
    answerStartTab('keep');
    renderSection();

    expect(screen.getByText(START_TITLE)).toBeDefined();
    expect(screen.getByText(START_LINE)).toBeDefined();
    expect(await pressed('Movies')).toBe('true');
  });
});

/**
 * 70, Video quality, Phase 4 (issue #669).
 *
 * _Show video quality_, the row after _Fill in ratings from TMDB_ and before
 * _Start on_, on the same `Row` furniture: its title, its line, and a
 * `Toggle` named for the title, reading and writing `qualityTags` through
 * `useDisplayPreference`. Not drawn until the read lands (**Blank until it
 * lands**); no snackbar on either outcome of a save.
 */
const QUALITY_ROUTE = '/api/settings/quality-tags';
const QUALITY_TITLE = 'Show video quality';
// 73, Header fit (issue #696): the line drops the quality filter's sentence.
const QUALITY_LINE =
  'Tag each poster with how sharp its video is: 4K, 1080p, 720p, 480p or SD.';

/** A household whose _Show video quality_ reads `on`. */
const withQualityTags = (on: boolean): Settings =>
  makeSettings({ qualityTags: on });

/**
 * Wraps the shared stub so the quality-tags route keeps what it is sent (and
 * the next read answers it), or refuses.
 */
function answerQualityTags(outcome: 'keep' | 'refuse') {
  const base = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url === QUALITY_ROUTE && init?.method === 'POST') {
      if (outcome === 'refuse') {
        return Promise.resolve(serverErrorResponse());
      }
      const { value } = JSON.parse(String(init.body)) as { value: boolean };
      if (settingsRead !== 'held') {
        settingsRead = { ...settingsRead, qualityTags: value } as Settings;
      }
      return Promise.resolve(okResponse({ value }));
    }
    return base
      ? base(input, init)
      : Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The posts issued to the quality-tags route so far. */
function postedQualityValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        String(input) === QUALITY_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const qualityToggle = () =>
  screen.findByRole('switch', { name: QUALITY_TITLE });

describe('DisplaySection: Show video quality, the copy', () => {
  it('draws the row’s title and line, verbatim, after Fill in ratings from TMDB and before Start on', () => {
    settingsRead = withQualityTags(true);
    renderSection();

    const tmdb = screen.getByText(TMDB_TITLE);
    const title = screen.getByText(QUALITY_TITLE);
    const line = screen.getByText(QUALITY_LINE);
    const start = screen.getByText(START_TITLE);

    expect(comesBefore(tmdb, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
    expect(comesBefore(line, start)).toBe(true);
  });

  it('draws the title on the same row furniture as the other rows', () => {
    settingsRead = withQualityTags(true);
    renderSection();

    const tmdb = screen.getByText(TMDB_TITLE);
    const title = screen.getByText(QUALITY_TITLE);

    expect(title.tagName).toBe(tmdb.tagName);
    expect(title.className).toBe(tmdb.className);
  });
});

describe('DisplaySection: Show video quality, the Toggle', () => {
  it('is not drawn until the read lands', () => {
    settingsRead = 'held';
    renderSection();

    expect(screen.getByText(QUALITY_TITLE)).toBeDefined();
    expect(screen.queryByRole('switch', { name: QUALITY_TITLE })).toBeNull();
  });

  it.each([true, false])('reflects the stored value, %s', async (on) => {
    settingsRead = withQualityTags(on);
    renderSection();

    expect((await qualityToggle()).getAttribute('aria-checked')).toBe(
      String(on)
    );
  });

  it('writes false through the provider when pressed from on, and reflects it', async () => {
    settingsRead = withQualityTags(true);
    answerQualityTags('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await qualityToggle());

    expect((await qualityToggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedQualityValues()).toEqual([false]));
    expect(postedTmdbValues()).toEqual([]);
    expect(postedValues()).toEqual([]);
  });

  it('writes true when pressed from off', async () => {
    settingsRead = withQualityTags(false);
    answerQualityTags('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await qualityToggle());

    expect((await qualityToggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedQualityValues()).toEqual([true]));
  });

  it('survives a reload: the next mount reads back what was written', async () => {
    settingsRead = withQualityTags(true);
    answerQualityTags('keep');
    const user = userEvent.setup();
    const first = renderSection();
    await user.click(await qualityToggle());
    await waitFor(() => expect(postedQualityValues()).toEqual([false]));
    first.unmount();

    renderSection();

    expect((await qualityToggle()).getAttribute('aria-checked')).toBe('false');
  });

  it.each(['keep', 'refuse'] as const)(
    'shows no snackbar when the save is answered %s',
    async (outcome) => {
      settingsRead = withQualityTags(true);
      answerQualityTags(outcome);
      const user = userEvent.setup();
      renderSection();

      await user.click(await qualityToggle());
      await waitFor(() => expect(postedQualityValues()).toEqual([false]));
      await waitFor(async () =>
        expect((await qualityToggle()).getAttribute('aria-checked')).toBe(
          outcome === 'keep' ? 'false' : 'true'
        )
      );

      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );
});

/**
 * 81, Lead genre only, Phase 2 (issue #765).
 *
 * _First genre only_, the row after _Show video quality_ and before _Start
 * on_, on the same `Row` furniture: its title, its line, and a `Toggle` named
 * for the title, reading and writing `leadGenreOnly` through
 * `useDisplayPreference`. The whole row is not drawn until the read lands; a
 * press saves the flipped value, with no snackbar on either outcome.
 */
const LEAD_ROUTE = '/api/settings/lead-genre-only';
const LEAD_TITLE = 'First genre only';
const LEAD_LINE =
  "Show each title only under its first genre, so it sits in one row and on one genre page. Off, a title shows under every genre it's filed in.";

/** A household whose _First genre only_ reads `on`. */
const withLeadGenreOnly = (on: boolean): Settings =>
  ({ ...makeSettings(), leadGenreOnly: on }) as Settings;

/**
 * Wraps the shared stub so the lead-genre-only route keeps what it is sent
 * (and the next read answers it), or refuses.
 */
function answerLeadGenreOnly(outcome: 'keep' | 'refuse') {
  const base = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url === LEAD_ROUTE && init?.method === 'POST') {
      if (outcome === 'refuse') {
        return Promise.resolve(serverErrorResponse());
      }
      const { value } = JSON.parse(String(init.body)) as { value: boolean };
      if (settingsRead !== 'held') {
        settingsRead = { ...settingsRead, leadGenreOnly: value } as Settings;
      }
      return Promise.resolve(okResponse({ value }));
    }
    return base
      ? base(input, init)
      : Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The posts issued to the lead-genre-only route so far. */
function postedLeadValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) => String(input) === LEAD_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const leadToggle = () => screen.findByRole('switch', { name: LEAD_TITLE });

describe('DisplaySection: First genre only, the row', () => {
  it('draws its title and line while the read is pending, and the switch once it lands', async () => {
    let land: (response: Response) => void = () => undefined;
    const read = new Promise<Response>((resolve) => {
      land = resolve;
    });
    const base = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((input, init) =>
      String(input) === SETTINGS_ROUTE
        ? read
        : base
          ? base(input, init)
          : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    );
    renderSection();

    expect(screen.getByText(LEAD_TITLE)).toBeDefined();
    expect(screen.getByText(LEAD_LINE)).toBeDefined();
    expect(screen.queryByRole('switch', { name: LEAD_TITLE })).toBeNull();

    land(okResponse(withLeadGenreOnly(false)));

    expect(await leadToggle()).toBeDefined();
  });

  it('draws its title and line, verbatim, after Show video quality and before Start on', async () => {
    settingsRead = withLeadGenreOnly(false);
    renderSection();

    const title = await screen.findByText(LEAD_TITLE);
    const line = screen.getByText(LEAD_LINE);
    const quality = screen.getByText(QUALITY_LINE);
    const start = screen.getByText(START_TITLE);

    expect(comesBefore(quality, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
    expect(comesBefore(line, start)).toBe(true);
  });

  it('draws the title on the same row furniture as the other rows', async () => {
    settingsRead = withLeadGenreOnly(false);
    renderSection();

    const title = await screen.findByText(LEAD_TITLE);
    const quality = screen.getByText(QUALITY_TITLE);

    expect(title.tagName).toBe(quality.tagName);
    expect(title.className).toBe(quality.className);
  });

  it.each([true, false])('reflects the stored value, %s', async (on) => {
    settingsRead = withLeadGenreOnly(on);
    renderSection();

    expect((await leadToggle()).getAttribute('aria-checked')).toBe(String(on));
  });

  it('saves true when pressed from off, and to no other route', async () => {
    settingsRead = withLeadGenreOnly(false);
    answerLeadGenreOnly('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await leadToggle());

    expect((await leadToggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedLeadValues()).toEqual([true]));
    expect(postedQualityValues()).toEqual([]);
    expect(postedTmdbValues()).toEqual([]);
    expect(postedValues()).toEqual([]);
  });

  it('saves false when pressed from on', async () => {
    settingsRead = withLeadGenreOnly(true);
    answerLeadGenreOnly('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await leadToggle());

    expect((await leadToggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedLeadValues()).toEqual([false]));
  });

  it.each(['keep', 'refuse'] as const)(
    'shows no snackbar when the save is answered %s',
    async (outcome) => {
      settingsRead = withLeadGenreOnly(false);
      answerLeadGenreOnly(outcome);
      const user = userEvent.setup();
      renderSection();

      await user.click(await leadToggle());
      await waitFor(() => expect(postedLeadValues()).toEqual([true]));
      await waitFor(async () =>
        expect((await leadToggle()).getAttribute('aria-checked')).toBe(
          outcome === 'keep' ? 'true' : 'false'
        )
      );

      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );
});

/**
 * 83, Rating bands, Phase 3 (issue #780).
 *
 * _Half-star rating filter_, the row after _First genre only_ and before
 * _Start on_, on the same `Row` furniture: its title, its line, and a
 * `Toggle` named for the title, reading and writing `halfStarBands` through
 * `useDisplayPreference`. The whole row is not drawn until the read lands; a
 * press saves the flipped value, with no snackbar on either outcome.
 */
const HALF_ROUTE = '/api/settings/half-star-bands';
const HALF_TITLE = 'Half-star rating filter';
const HALF_LINE =
  "Pick ratings by half stars, so 2.5 shows titles from 2.5 to 2.9 stars, and show each poster's rating as a percent. Off, the filter picks whole stars and posters show the score out of ten.";

/** A household whose _Half-star rating filter_ reads `on`. */
const withHalfStarBands = (on: boolean): Settings =>
  makeSettings({ halfStarBands: on });

/**
 * Wraps the shared stub so the half-star-bands route keeps what it is sent
 * (and the next read answers it), or refuses.
 */
function answerHalfStarBands(outcome: 'keep' | 'refuse') {
  const base = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url === HALF_ROUTE && init?.method === 'POST') {
      if (outcome === 'refuse') {
        return Promise.resolve(serverErrorResponse());
      }
      const { value } = JSON.parse(String(init.body)) as { value: boolean };
      if (settingsRead !== 'held') {
        settingsRead = { ...settingsRead, halfStarBands: value };
      }
      return Promise.resolve(okResponse({ value }));
    }
    return base
      ? base(input, init)
      : Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The posts issued to the half-star-bands route so far. */
function postedHalfValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) => String(input) === HALF_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const halfToggle = () => screen.findByRole('switch', { name: HALF_TITLE });

describe('DisplaySection: Half-star rating filter, the row', () => {
  it('is absent while the read is pending, and drawn once it lands', async () => {
    let land: (response: Response) => void = () => undefined;
    const read = new Promise<Response>((resolve) => {
      land = resolve;
    });
    const base = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((input, init) =>
      String(input) === SETTINGS_ROUTE
        ? read
        : base
          ? base(input, init)
          : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    );
    renderSection();

    expect(screen.queryByText(HALF_TITLE)).toBeNull();
    expect(screen.queryByText(HALF_LINE)).toBeNull();
    expect(screen.queryByRole('switch', { name: HALF_TITLE })).toBeNull();

    land(okResponse(withHalfStarBands(false)));

    expect(await halfToggle()).toBeDefined();
    expect(screen.getByText(HALF_TITLE)).toBeDefined();
  });

  it('draws its title and line, verbatim, after First genre only and before Start on', async () => {
    settingsRead = withHalfStarBands(false);
    renderSection();

    const title = await screen.findByText(HALF_TITLE);
    const line = screen.getByText(HALF_LINE);
    const lead = screen.getByText(LEAD_LINE);
    const start = screen.getByText(START_TITLE);

    expect(comesBefore(lead, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
    expect(comesBefore(line, start)).toBe(true);
  });

  it('draws the title on the same row furniture as the other rows', async () => {
    settingsRead = withHalfStarBands(false);
    renderSection();

    const title = await screen.findByText(HALF_TITLE);
    const lead = screen.getByText(LEAD_TITLE);

    expect(title.tagName).toBe(lead.tagName);
    expect(title.className).toBe(lead.className);
  });

  it.each([true, false])('reflects the stored value, %s', async (on) => {
    settingsRead = withHalfStarBands(on);
    renderSection();

    expect((await halfToggle()).getAttribute('aria-checked')).toBe(String(on));
  });

  it('saves true when pressed from off, and to no other route', async () => {
    settingsRead = withHalfStarBands(false);
    answerHalfStarBands('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await halfToggle());

    expect((await halfToggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedHalfValues()).toEqual([true]));
    expect(postedLeadValues()).toEqual([]);
    expect(postedQualityValues()).toEqual([]);
    expect(postedTmdbValues()).toEqual([]);
    expect(postedValues()).toEqual([]);
  });

  it('saves false when pressed from on', async () => {
    settingsRead = withHalfStarBands(true);
    answerHalfStarBands('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await halfToggle());

    expect((await halfToggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedHalfValues()).toEqual([false]));
  });

  it.each(['keep', 'refuse'] as const)(
    'shows no snackbar when the save is answered %s',
    async (outcome) => {
      settingsRead = withHalfStarBands(false);
      answerHalfStarBands(outcome);
      const user = userEvent.setup();
      renderSection();

      await user.click(await halfToggle());
      await waitFor(() => expect(postedHalfValues()).toEqual([true]));
      await waitFor(async () =>
        expect((await halfToggle()).getAttribute('aria-checked')).toBe(
          outcome === 'keep' ? 'true' : 'false'
        )
      );

      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );
});

/**
 * 92, Moving backdrop, Phase 2 (issue #892).
 *
 * _Moving backdrop_, the row after _Half-star rating filter_ and before
 * _Start on_, on the same `Row` furniture: its title, its line, and a
 * `Toggle` named for the title, reading and writing `movingBackdrop` through
 * `useDisplayPreference`. The whole row is not drawn until the read lands; a
 * press saves the flipped value, with no snackbar on either outcome.
 */
const MOVING_ROUTE = '/api/settings/moving-backdrop';
const MOVING_TITLE = 'Moving backdrop';
const MOVING_LINE =
  'Play a short, silent clip from the movie or show behind its page. FamilyFlix makes the clips little by little in the background and keeps them in its media folder, about 1 MB each. Off, the page shows its picture.';

/** A household whose _Moving backdrop_ reads `on`. */
const withMovingBackdrop = (on: boolean): Settings =>
  makeSettings({ movingBackdrop: on });

/**
 * Wraps the shared stub so the moving-backdrop route keeps what it is sent
 * (and the next read answers it), or refuses.
 */
function answerMovingBackdrop(outcome: 'keep' | 'refuse') {
  const base = fetchMock.getMockImplementation();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (url === MOVING_ROUTE && init?.method === 'POST') {
      if (outcome === 'refuse') {
        return Promise.resolve(serverErrorResponse());
      }
      const { value } = JSON.parse(String(init.body)) as { value: boolean };
      if (settingsRead !== 'held') {
        settingsRead = { ...settingsRead, movingBackdrop: value };
      }
      return Promise.resolve(okResponse({ value }));
    }
    return base
      ? base(input, init)
      : Promise.reject(new Error(`Unexpected request: ${url}`));
  });
}

/** The posts issued to the moving-backdrop route so far. */
function postedMovingValues(): unknown[] {
  return fetchMock.mock.calls
    .filter(
      ([input, init]) =>
        String(input) === MOVING_ROUTE && init?.method === 'POST'
    )
    .map(
      ([, init]) => (JSON.parse(String(init?.body)) as { value: unknown }).value
    );
}

const movingToggle = () => screen.findByRole('switch', { name: MOVING_TITLE });

describe('DisplaySection: Moving backdrop, the row', () => {
  it('is absent while the read is pending, and drawn once it lands', async () => {
    let land: (response: Response) => void = () => undefined;
    const read = new Promise<Response>((resolve) => {
      land = resolve;
    });
    const base = fetchMock.getMockImplementation();
    fetchMock.mockImplementation((input, init) =>
      String(input) === SETTINGS_ROUTE
        ? read
        : base
          ? base(input, init)
          : Promise.reject(new Error(`Unexpected request: ${String(input)}`))
    );
    renderSection();

    expect(screen.queryByText(MOVING_TITLE)).toBeNull();
    expect(screen.queryByText(MOVING_LINE)).toBeNull();
    expect(screen.queryByRole('switch', { name: MOVING_TITLE })).toBeNull();

    land(okResponse(withMovingBackdrop(false)));

    expect(await movingToggle()).toBeDefined();
    expect(screen.getByText(MOVING_TITLE)).toBeDefined();
  });

  it('draws its title and line, verbatim, after Half-star rating filter and before Start on', async () => {
    settingsRead = withMovingBackdrop(false);
    renderSection();

    const title = await screen.findByText(MOVING_TITLE);
    const line = screen.getByText(MOVING_LINE);
    const half = screen.getByText(HALF_LINE);
    const start = screen.getByText(START_TITLE);

    expect(comesBefore(half, title)).toBe(true);
    expect(comesBefore(title, line)).toBe(true);
    expect(comesBefore(line, start)).toBe(true);
  });

  it('draws the title on the same row furniture as the other rows', async () => {
    settingsRead = withMovingBackdrop(false);
    renderSection();

    const title = await screen.findByText(MOVING_TITLE);
    const half = screen.getByText(HALF_TITLE);

    expect(title.tagName).toBe(half.tagName);
    expect(title.className).toBe(half.className);
  });

  it.each([true, false])('reflects the stored value, %s', async (on) => {
    settingsRead = withMovingBackdrop(on);
    renderSection();

    expect((await movingToggle()).getAttribute('aria-checked')).toBe(
      String(on)
    );
  });

  it('saves true when pressed from off, and to no other route', async () => {
    settingsRead = withMovingBackdrop(false);
    answerMovingBackdrop('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await movingToggle());

    expect((await movingToggle()).getAttribute('aria-checked')).toBe('true');
    await waitFor(() => expect(postedMovingValues()).toEqual([true]));
    expect(postedLeadValues()).toEqual([]);
    expect(postedQualityValues()).toEqual([]);
    expect(postedTmdbValues()).toEqual([]);
    expect(postedValues()).toEqual([]);
  });

  it('saves false when pressed from on', async () => {
    settingsRead = withMovingBackdrop(true);
    answerMovingBackdrop('keep');
    const user = userEvent.setup();
    renderSection();

    await user.click(await movingToggle());

    expect((await movingToggle()).getAttribute('aria-checked')).toBe('false');
    await waitFor(() => expect(postedMovingValues()).toEqual([false]));
  });

  it.each(['keep', 'refuse'] as const)(
    'shows no snackbar when the save is answered %s',
    async (outcome) => {
      settingsRead = withMovingBackdrop(false);
      answerMovingBackdrop(outcome);
      const user = userEvent.setup();
      renderSection();

      await user.click(await movingToggle());
      await waitFor(() => expect(postedMovingValues()).toEqual([true]));
      await waitFor(async () =>
        expect((await movingToggle()).getAttribute('aria-checked')).toBe(
          outcome === 'keep' ? 'true' : 'false'
        )
      );

      expect(screen.queryByRole('status')).toBeNull();
      expect(screen.queryByRole('alert')).toBeNull();
    }
  );
});
