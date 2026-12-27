import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { MemoryRouter } from 'react-router-dom';

import { MovieForm } from './MovieForm';
import { theme } from '@/styles/theme';
import type { Episode, SeriesDetail } from '@/types';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import {
  conflictResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeEpisode,
  makeSeries,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';

/**
 * 94, Library sync, Phase 15 (issue #927): an edit takes a video only from
 * inside a linked folder, by its path.
 *
 * The picked file's path is read through the **Path bridge** and checked with
 * the containing read. Inside a linked folder it is taken and travels as its
 * path; outside every one the slot stays as it was, and the **Video refusal**
 * (`mol.VideoRefusal`) stands under the field until the next pick or a Remove.
 * Episode files follow the same rule. A browser reads no path, so it draws what
 * the title holds and no picker.
 *
 * The wire is a stubbed `fetch`; the bridge is `fakeFolderBridge`.
 */

const HELD = 'Heat.1995.mp4';
const BETTER = 'Heat.1995.4K.mkv';
const BETTER_PATH = 'E:\\Films\\Heat 4K (1995)\\Heat.1995.4K.mkv';
const STRAY = 'Heat.stray.mkv';
const STRAY_PATH = 'D:\\Downloads\\Heat.stray.mkv';
const NEAP = 'Harbor.S01E02.Neap.Tide.mkv';
const NEAP_PATH = 'E:\\Films\\Harbor (2019)\\Harbor.S01E02.Neap.Tide.mkv';
const STRAY_EPISODE = 'Harbor.S01E03.Stray.mkv';
const STRAY_EPISODE_PATH = 'D:\\Downloads\\Harbor.S01E03.Stray.mkv';

const PATHS: Record<string, string> = {
  [BETTER]: BETTER_PATH,
  [STRAY]: STRAY_PATH,
  [NEAP]: NEAP_PATH,
  [STRAY_EPISODE]: STRAY_EPISODE_PATH,
};

const HEAT = makeMovie({
  id: 'heat',
  title: 'Heat',
  year: 1995,
  videoPath: `Heat (1995)/${HELD}`,
});

const PILOT: Episode = {
  ...makeEpisode(1, 1),
  title: 'Pilot',
  videoPath: 'Harbor (2019)/Harbor.S01E01.Pilot.mkv',
};

const HARBOR: SeriesDetail = {
  series: makeSeries({ id: 'harbor', title: 'Harbor', year: 2019 }),
  seasons: [{ number: 1, episodes: [PILOT], next: PILOT, posterPath: null }],
  next: PILOT,
};

let fetchMock: ReturnType<
  typeof vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
  >
>;
let answerSave: () => Response;
/** The containing read, by the path asked about: a test may hold it. */
let answerContaining: (path: string) => Promise<Response>;

const containing = (path: string) =>
  okResponse({
    libraryFolderId: path.startsWith('E:\\Films') ? 'films' : null,
  });

beforeEach(() => {
  answerSave = () => okResponse(HEAT);
  answerContaining = (path) => Promise.resolve(containing(path));
  fetchMock =
    vi.fn<
      (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>
    >();
  fetchMock.mockImplementation((input, init) => {
    const url = String(input);
    if (init?.method === 'PATCH') {
      return Promise.resolve(answerSave());
    }
    if (url.includes('/api/library-folders/containing')) {
      return answerContaining(
        new URL(url, 'http://localhost').searchParams.get('path') ?? ''
      );
    }
    if (url.includes('/api/genres/pool')) {
      return Promise.resolve(okResponse({ genres: [] }));
    }
    return Promise.resolve(
      okResponse(url.includes('/api/series/') ? HARBOR : HEAT)
    );
  });
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function renderEdit(search: 'movie=heat' | 'series=harbor') {
  render(
    <MemoryRouter initialEntries={['/', `/edit?${search}`]} initialIndex={1}>
      <ThemeProvider theme={theme}>
        <MovieForm />
      </ThemeProvider>
    </MemoryRouter>
  );
  await act(async () => undefined);
  await act(async () => undefined);
}

const videoPicker = () => screen.queryByLabelText(/choose video file/i);
const episodePicker = () => screen.queryByLabelText(/add episode files/i);
const removeVideo = () => screen.getByRole('button', { name: /remove video/i });
const removeOf = (filename: string) =>
  screen.getByRole('button', { name: `Remove ${filename}` });
const save = () =>
  screen.getByRole('button', {
    name: /save changes|saving/i,
  }) as HTMLButtonElement;
const episodeRows = () => screen.queryAllByRole('textbox', { name: 'Episode' });

const REASON = 'That video isn’t in a linked folder.';
const WAY_OUT =
  'FamilyFlix plays videos from where they are, so a new video has to be inside a folder you have linked.';
const notice = () =>
  screen
    .queryAllByRole('alert')
    .find((alert) => alert.textContent?.includes(REASON)) ?? null;

/** Pick `names` in one dialog of the picker `input`. */
async function pick(input: HTMLElement | null, ...names: string[]) {
  if (input === null) {
    throw new Error('no video picker is drawn');
  }
  await userEvent.upload(
    input,
    names.map((name) => new File(['video bytes'], name)),
    { applyAccept: false }
  );
  await act(async () => undefined);
}

/** Empty the slot, then pick into it: the slot draws its picker empty. */
async function pickOver(name: string) {
  fireEvent.click(removeVideo());
  await pick(videoPicker(), name);
}

async function savedBody(): Promise<FormData> {
  fireEvent.click(save());
  const patches = () =>
    fetchMock.mock.calls.filter(([, init]) => init?.method === 'PATCH');
  await waitFor(() => expect(patches()).toHaveLength(1));
  return patches()[0][1]?.body as FormData;
}

const filesIn = (body: FormData) =>
  [...body.values()].filter((value) => value instanceof File);

function readPaths(bridge: ReturnType<typeof fakeFolderBridge>) {
  beforeEach(() => {
    for (const [name, path] of Object.entries(PATHS)) {
      bridge.setPathOf(name, path);
    }
  });
}

describe('MovieForm: a film’s video, in the shell', () => {
  readPaths(fakeFolderBridge());

  it('sends one picked inside a linked folder as its path, no bytes', async () => {
    await renderEdit('movie=heat');
    await pickOver(BETTER);

    expect(screen.getByText(BETTER)).toBeDefined();
    expect(notice()).toBeNull();
    const body = await savedBody();

    expect(body.get('videoPath')).toBe(BETTER_PATH);
    expect(filesIn(body)).toEqual([]);
  });

  it('does not take one outside, the notice standing under the field', async () => {
    await renderEdit('movie=heat');
    await pickOver(STRAY);

    const alert = notice();
    expect(alert?.textContent).toContain(WAY_OUT);
    expect(screen.queryByText(STRAY)).toBeNull();
    expect(comesBefore(screen.getByText('Video'), alert as HTMLElement)).toBe(
      true
    );
    expect(comesBefore(alert as HTMLElement, screen.getByText('Poster'))).toBe(
      true
    );
  });

  it('keeps the video taken before it, and saves that one', async () => {
    await renderEdit('movie=heat');
    await pickOver(STRAY);

    // The old video is back in its slot: a refused pick changes nothing.
    expect(screen.getByText(HELD)).toBeDefined();
    const body = await savedBody();

    expect(body.get('videoPath')).toBe(HEAT.videoPath);
    expect(filesIn(body)).toEqual([]);
  });

  it('refuses one whose path cannot be read', async () => {
    await renderEdit('movie=heat');
    await pickOver('nowhere.mkv');

    expect(notice()).not.toBeNull();
    expect(screen.queryByText('nowhere.mkv')).toBeNull();
  });

  it('takes the notice down on Remove', async () => {
    await renderEdit('movie=heat');
    await pickOver(STRAY);
    expect(notice()).not.toBeNull();

    fireEvent.click(removeVideo());

    expect(notice()).toBeNull();
  });

  it('takes the notice down on the next pick, taken', async () => {
    await renderEdit('movie=heat');
    await pickOver(STRAY);
    expect(notice()).not.toBeNull();

    await pickOver(BETTER);

    expect(notice()).toBeNull();
    expect(screen.getByText(BETTER)).toBeDefined();
  });

  it('draws the server’s refusal of a video another title plays, the form standing', async () => {
    answerSave = () => conflictResponse('Ronin already plays this file.');
    await renderEdit('movie=heat');
    await pickOver(BETTER);

    fireEvent.click(save());

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Ronin already plays this file.'
    );
    expect(screen.getByText(BETTER)).toBeDefined();
  });

  it('takes a poster from anywhere, as bytes, asking about no folder', async () => {
    await renderEdit('movie=heat');
    const poster = new File(['image bytes'], 'heat.jpg');
    await userEvent.upload(
      screen.getByLabelText(/choose poster image/i),
      poster,
      { applyAccept: false }
    );

    const body = await savedBody();

    expect(body.get('poster')).toBe(poster);
    expect(notice()).toBeNull();
  });
});

describe('MovieForm: a show’s episode files, in the shell', () => {
  readPaths(fakeFolderBridge());

  it('takes those inside a linked folder and not the one outside, the notice saying so', async () => {
    await renderEdit('series=harbor');
    await pick(episodePicker(), NEAP, STRAY_EPISODE);

    expect(episodeRows()).toHaveLength(2);
    expect(screen.getByText(NEAP)).toBeDefined();
    expect(screen.queryByText(STRAY_EPISODE)).toBeNull();
    expect(notice()?.textContent).toContain(WAY_OUT);
    expect(
      comesBefore(episodePicker() as HTMLElement, notice() as HTMLElement)
    ).toBe(true);
    const body = await savedBody();

    const episodes = body
      .getAll('episode')
      .map((text) => JSON.parse(String(text)) as { videoPath?: string });
    expect(episodes.map((episode) => episode.videoPath)).toEqual([
      PILOT.videoPath,
      NEAP_PATH,
    ]);
    expect(filesIn(body)).toEqual([]);
  });

  it('takes the notice down on the next pick', async () => {
    await renderEdit('series=harbor');
    await pick(episodePicker(), STRAY_EPISODE);
    expect(notice()).not.toBeNull();

    await pick(episodePicker(), NEAP);

    expect(notice()).toBeNull();
  });

  it('takes the notice down on an episode’s Remove', async () => {
    await renderEdit('series=harbor');
    await pick(episodePicker(), NEAP, STRAY_EPISODE);
    expect(notice()).not.toBeNull();

    fireEvent.click(removeOf(NEAP));

    expect(notice()).toBeNull();
  });
});

describe('MovieForm: a video the server refuses with a 400', () => {
  readPaths(fakeFolderBridge());

  const refusedWith = (error: string) => () =>
    ({
      ok: false,
      status: 400,
      json: () => Promise.resolve({ error }),
    }) as unknown as Response;

  it('draws its sentence as an alert on a film’s edit, the form standing', async () => {
    const sentence = `Not a video file: "${BETTER}"`;
    answerSave = refusedWith(sentence);
    await renderEdit('movie=heat');
    await pickOver(BETTER);

    fireEvent.click(save());

    expect((await screen.findByRole('alert')).textContent).toBe(sentence);
    expect(screen.getByText(BETTER)).toBeDefined();
  });

  it('draws its sentence as an alert on a show’s edit, the form standing', async () => {
    const sentence = 'That video is not in a linked folder.';
    answerSave = refusedWith(sentence);
    await renderEdit('series=harbor');
    await pick(episodePicker(), NEAP);

    fireEvent.click(save());

    expect((await screen.findByRole('alert')).textContent).toBe(sentence);
    expect(episodeRows()).toHaveLength(2);
  });
});

describe('MovieForm: a pick whose check is overtaken', () => {
  readPaths(fakeFolderBridge());

  it('keeps to the last pick, whichever answer lands last', async () => {
    let answerStray: () => void = () => undefined;
    answerContaining = (path) =>
      path === STRAY_PATH
        ? new Promise((resolve) => {
            answerStray = () => resolve(containing(path));
          })
        : Promise.resolve(containing(path));
    await renderEdit('movie=heat');
    fireEvent.click(removeVideo());
    const input = videoPicker();
    await pick(input, STRAY);
    await pick(videoPicker() ?? input, BETTER);

    await act(async () => answerStray());

    expect(screen.getByText(BETTER)).toBeDefined();
    expect(notice()).toBeNull();
  });
});

describe('MovieForm: in a browser', () => {
  it('shows the video a film holds, and no picker for another', async () => {
    await renderEdit('movie=heat');

    expect(screen.getByText(HELD)).toBeDefined();
    // Emptied, if it can be, the slot offers no picker either.
    screen
      .queryAllByRole('button', { name: /remove video/i })
      .forEach((remove) => fireEvent.click(remove));
    expect(videoPicker()).toBeNull();
  });

  it('shows the episodes a show holds, and no picker for more', async () => {
    await renderEdit('series=harbor');

    expect(episodeRows()).toHaveLength(1);
    expect(episodePicker()).toBeNull();
  });
});
