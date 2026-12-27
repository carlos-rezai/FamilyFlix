import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useNavigate } from 'react-router-dom';

import App from './App';
import { fakeFolderBridge } from '@/test-support/fakeFolderBridge/fakeFolderBridge';
import { fakeFoldersApi } from '@/test-support/fakeFoldersApi/fakeFoldersApi';
import {
  conflictResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { fakeSyncApi } from '@/test-support/fakeSyncApi/fakeSyncApi';
import {
  LocationProbe,
  pathname,
  url,
} from '@/test-support/LocationProbe/LocationProbe';
import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { makeLibraryFolder } from '@/test-support/makeLibraryFolder/makeLibraryFolder';
import { makeMovie } from '@/test-support/makeMovie/makeMovie';
import {
  makeEpisode,
  makeSeries,
} from '@/test-support/makeSeriesDetail/makeSeriesDetail';
import { makeSettings } from '@/test-support/makeSettings/makeSettings';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import type { Episode, ImportProblemDetail, SeriesDetail } from '@/types';

/**
 * 94, Library sync, Phase 16 (issue #928): the **Form memory**, walked through
 * the real route table. A video outside every linked folder is refused, its
 * notice opens Settings to link the folder, and Back finds the **Movie form**
 * as it was left: every value, and every picked file the same `File`. Each
 * history entry has its own, and a save, a cancel, _Skip this one_ and Back out
 * of the form forget it, which a step forward onto the entry shows.
 *
 * The wire is `fakeSyncApi` with `fakeFoldersApi` ahead of it, the containing
 * read answered from the folders linked so far.
 */

const FILMS = 'E:\\Films';
const NEW_FOLDER = 'D:\\More';
const STRAY = 'Heat.stray.mkv';
const NEAP = 'Harbor.S01E02.Neap.mkv';
const EBB = 'Harbor.S01E03.Ebb.mkv';
const STRAY_EPISODE = 'Harbor.S01E09.Stray.mkv';
const PATHS: Record<string, string> = {
  [STRAY]: `${NEW_FOLDER}\\Heat\\${STRAY}`,
  [NEAP]: `${FILMS}\\Harbor (2019)\\${NEAP}`,
  [EBB]: `${FILMS}\\Harbor (2019)\\${EBB}`,
  [STRAY_EPISODE]: `${NEW_FOLDER}\\Harbor\\${STRAY_EPISODE}`,
};

const HEAT = makeMovie({
  id: 'heat',
  title: 'Heat',
  year: 1995,
  genres: [],
  rating: null,
  synopsis: 'Two crews.',
  videoPath: 'Heat (1995)/Heat.1995.mp4',
});
const PILOT: Episode = {
  ...makeEpisode(1, 1),
  title: 'Pilot',
  videoPath: 'Harbor (2019)/Harbor.S01E01.mkv',
};
const HARBOR: SeriesDetail = {
  series: makeSeries({ id: 'harbor', title: 'Harbor' }),
  seasons: [{ number: 1, episodes: [PILOT], next: PILOT, posterPath: null }],
  next: PILOT,
};
const CUT = `${FILMS}\\Northwind (1990)\\Northwind.mp4`;
const PROBLEM: ImportProblemDetail = {
  id: 'no-video:northwind',
  kind: 'no-video',
  title: 'Northwind (1990)',
  reason: 'More than one video.',
  row: { title: 'Northwind', year: 1990, genres: [] },
  folder: `${FILMS}\\Northwind (1990)`,
  files: { video: CUT, videos: [CUT], subtitles: [] },
};

const EDIT = '/edit?movie=heat';
const REVIEWED = makeFinishedSync({ raised: 1, problems: [PROBLEM] });
const LIVE = makeCurrentSync({ id: 'sync-2' });

let api: ReturnType<typeof fakeSyncApi>;
let folders: ReturnType<typeof fakeFoldersApi>;
/** What an edit's save answers. */
let answerSave: () => Response | Promise<Response>;
let edits: FormData[];

const bridge = fakeFolderBridge();

beforeEach(() => {
  for (const [name, path] of Object.entries(PATHS)) {
    bridge.setPathOf(name, path);
  }
  edits = [];
  answerSave = () => okResponse(HEAT);
  folders = fakeFoldersApi({
    folders: [{ ...makeLibraryFolder({ path: FILMS }), leftOut: 0 }],
  });
  api = fakeSyncApi(
    { next: LIVE, details: { [PROBLEM.id]: PROBLEM } },
    {
      '/api/settings': makeSettings(),
      '/api/genres/pool': { genres: [{ id: 'g1', name: 'Western' }] },
      '/api/enrichment': { keySet: true, online: true },
      '/api/movies/heat': HEAT,
      '/api/series/harbor': HARBOR,
    }
  );
  vi.stubGlobal(
    'fetch',
    vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
      const asked = new URL(String(input), 'http://localhost');
      if (asked.pathname === '/api/library-folders/containing') {
        const path = asked.searchParams.get('path') ?? '';
        const holder = folders.state.folders.find((folder) =>
          path.startsWith(`${folder.path}\\`)
        );
        return Promise.resolve(
          okResponse({ libraryFolderId: holder?.id ?? null })
        );
      }
      if (init?.method === 'PATCH') {
        edits.push(init.body as FormData);
        return Promise.resolve(answerSave());
      }
      return folders.answers(input)
        ? folders.fetch(input, init)
        : api.fetch(input, init);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** The browser's own Back and Forward, and a second visit to the edit. */
function Browser() {
  const navigate = useNavigate();
  return (
    <>
      <button onClick={() => navigate(-1)}>browser back</button>
      <button onClick={() => navigate(1)}>browser forward</button>
      <button onClick={() => navigate(EDIT)}>edit Heat again</button>
    </>
  );
}

/** The app at `entry`, `behind` it in the history. */
async function open(entry: string, behind = '/settings') {
  render(
    <MemoryRouter initialEntries={[behind, entry]} initialIndex={1}>
      <App />
      <Browser />
      <LocationProbe />
    </MemoryRouter>
  );
  await formDrawn();
}

const field = (name: string) =>
  screen.getByRole('textbox', { name }) as HTMLInputElement;
const formDrawn = () => screen.findByRole('textbox', { name: 'Description' });
const type = (name: string, value: string) =>
  fireEvent.change(field(name), { target: { value } });
const press = async (name: string | RegExp) =>
  userEvent.click(await screen.findByRole('button', { name }));

/** Pick a file under `label`, the last of that name, and hand it back. */
async function pick(label: RegExp, name: string): Promise<File> {
  const file = new File([`bytes of ${name}`], name);
  const pickers = screen.getAllByLabelText(label);
  await userEvent.upload(pickers[pickers.length - 1], file, {
    applyAccept: false,
  });
  await act(async () => undefined);
  return file;
}

async function pickVideo(name: string) {
  await press(/remove video/i);
  await pick(/choose video file/i, name);
}

const LINK = 'Link a folder in Settings';
const folderField = () =>
  screen.findByRole('textbox', { name: 'Add a folder' });

/** The notice's link, which lands in Settings' path field. */
async function followLink() {
  await press(LINK);
  const path = await folderField();
  expect(url()).toBe('/settings?add=folder');
  expect(document.activeElement).toBe(path);
}

/** A stray video refused, then the link its notice offers. */
async function toSettings() {
  await pickVideo(STRAY);
  await followLink();
}

/** Link the stray's folder, which starts a sync. */
async function linkFolder() {
  fireEvent.change(await folderField(), { target: { value: NEW_FOLDER } });
  await press('Add folder');
  await waitFor(() => expect(api.starts()).toHaveLength(1));
}

async function backToForm() {
  await press('browser back');
  await formDrawn();
  expect(pathname()).toBe('/edit');
}

/** A refusal said as an alert, whatever else on the form is one. */
const alerted = (sentence: string) =>
  waitFor(() =>
    expect(
      screen.getAllByRole('alert').map((alert) => alert.textContent)
    ).toContain(sentence)
  );

/** Press the edit's save, and what it sent. */
async function savedEdit(): Promise<FormData> {
  const before = edits.length;
  await press('Save changes');
  await waitFor(() => expect(edits).toHaveLength(before + 1));
  return edits[before];
}

describe('App: the Form memory, over Settings and back', () => {
  it('keeps a film’s every value and picked file, and takes its video once the folder is linked', async () => {
    answerSave = () => conflictResponse('Heat stray already plays this file.');
    await open(EDIT);
    type('Title', 'Heat, restored');
    type('Year', '1996');
    type('Director', 'M. Mann');
    type('Cast', 'Al Pacino, ');
    type('Description', 'A new synopsis.');
    await press('Western');
    await press('Rate 4 stars');
    const poster = await pick(/choose poster image/i, 'poster.jpg');
    const backdrop = await pick(/choose backdrop image/i, 'backdrop.jpg');
    const track = await pick(/add subtitle/i, 'heat.pt.srt');
    await press(/language for heat\.pt\.srt/i);
    await userEvent.click(screen.getByRole('menuitem', { name: 'Portuguese' }));

    await toSettings();
    await linkFolder();
    await backToForm();

    // Held exactly as typed, the comma included.
    expect(field('Cast').value).toBe('Al Pacino, ');
    // A row added now is a row of its own: removing it leaves the kept one.
    await pick(/add subtitle/i, 'late.srt');
    await press('Remove late.srt');
    await pickVideo(STRAY);
    const body = await savedEdit();

    expect(Object.fromEntries(body)).toMatchObject({
      title: 'Heat, restored',
      year: '1996',
      director: 'M. Mann',
      cast: 'Al Pacino',
      description: 'A new synopsis.',
      genre: 'Western',
      rating: '8',
      videoPath: PATHS[STRAY],
    });
    expect(body.get('poster')).toBe(poster);
    expect(body.get('backdrop')).toBe(backdrop);
    expect(body.getAll('subtitle')).toEqual([track]);
    expect(body.get('subtitle')).toBe(track);
    expect(body.getAll('subtitleLanguage')).toEqual(['Portuguese']);
    // The sync the folder started had already added that video.
    await alerted('Heat stray already plays this file.');
    expect(field('Title').value).toBe('Heat, restored');
  });

  it('keeps a show’s episode rows, their files and its season posters', async () => {
    await open('/edit?series=harbor');
    type('Description', 'Two families.');
    await pick(/add episode files/i, NEAP);
    fireEvent.change(
      screen.getAllByRole('textbox', { name: 'Episode title' })[1],
      { target: { value: 'Neaps' } }
    );
    const still = await pick(/choose still for s01e02/i, 'still.jpg');
    const track = await pick(/add subtitle/i, 'neap.srt');
    const seasonPoster = await pick(/choose poster for season 1/i, 's1.jpg');
    await pick(/add episode files/i, STRAY_EPISODE);

    await followLink();
    await backToForm();

    await pick(/add episode files/i, EBB);
    await press(`Remove ${EBB}`);
    const body = await savedEdit();

    expect(body.get('description')).toBe('Two families.');
    expect(
      body.getAll('episode').map((text) => JSON.parse(String(text)))
    ).toMatchObject([
      { id: PILOT.id, number: 1, videoPath: PILOT.videoPath },
      { number: 2, title: 'Neaps', videoPath: PATHS[NEAP] },
    ]);
    expect(body.get('episodeStill')).toBe(still);
    expect(body.get('episodeSubtitle')).toBe(track);
    expect(body.get('seasonPosterFile')).toBe(seasonPoster);
  });

  it('brings the notice back too, until the video is removed', async () => {
    await open(EDIT);
    await toSettings();
    await backToForm();

    expect(screen.getByRole('button', { name: LINK })).toBeDefined();
    expect(screen.getByText('Heat.1995.mp4')).toBeDefined();
    await press(/remove video/i);
    expect(screen.queryByRole('button', { name: LINK })).toBeNull();
  });

  it('leaves the maintainer in Settings when a save lands there, and forgets', async () => {
    let land: (response: Response) => void = () => undefined;
    answerSave = () => new Promise((resolve) => (land = resolve));
    await open(EDIT);
    type('Title', 'A draft');
    await pickVideo(STRAY);
    await savedEdit();
    await followLink();

    await act(async () => land(okResponse(HEAT)));
    // Past the loader's hold, which a leaving waits on.
    await act(() => new Promise((resolve) => setTimeout(resolve, 1000)));

    expect(pathname()).toBe('/settings');
    await backToForm();
    expect(field('Title').value).toBe('Heat');
  });

  it('is opened by keyboard, the link wearing the focus ring', async () => {
    await open(EDIT);
    await pickVideo(STRAY);
    const link = await screen.findByRole('button', { name: LINK });
    for (let step = 0; document.activeElement !== link; step += 1) {
      if (step === 60) throw new Error('the link is never reached by Tab');
      await userEvent.tab();
    }
    expect(resolvedStyle(link, { focusVisible: true })['box-shadow']).toContain(
      '0 0 0 3px'
    );

    await userEvent.keyboard('{Enter}');

    expect(document.activeElement).toBe(await folderField());
  });
});

describe('App: whose Form memory it is', () => {
  it('gives each history entry its own, the same film’s included', async () => {
    await open(EDIT);
    type('Description', 'The first draft.');
    await toSettings();

    await press('edit Heat again');
    await formDrawn();
    expect(field('Description').value).toBe('Two crews.');
    type('Description', 'The second draft.');
    await toSettings();

    await backToForm();
    expect(field('Description').value).toBe('The second draft.');
    // Past the Settings between them, onto the first.
    await press('browser back');
    await folderField();
    await backToForm();
    expect(field('Description').value).toBe('The first draft.');
  });

  it.each([
    ['a save', 'Save changes', EDIT, 'Heat'],
    ['a cancel', 'Cancel', EDIT, 'Heat'],
    ['the form’s Back', 'Back', EDIT, 'Heat'],
    ['the browser’s Back', 'browser back', EDIT, 'Heat'],
    [
      'Skip this one',
      'Skip this one',
      `/edit?problem=${encodeURIComponent(PROBLEM.id)}`,
      'Northwind',
    ],
    [
      'a Resolve’s save',
      /save & continue/i,
      `/edit?problem=${encodeURIComponent(PROBLEM.id)}`,
      'Northwind',
    ],
  ])('is forgotten by %s', async (_exit, button, entry, held) => {
    api.state.current = REVIEWED;
    await open(entry);
    type('Title', 'A draft');
    await toSettings();
    await backToForm();
    expect(field('Title').value).toBe('A draft');

    await press(button);
    await waitFor(() => expect(pathname()).toBe('/settings'));
    await press('browser forward');
    await formDrawn();

    expect(field('Title').value).toBe(held);
  });
});

describe('App: a Resolve, Settings, and a sync in between', () => {
  /** The review, _Resolve_, a title typed, and the folder linked. */
  async function resolveAndLink() {
    api.state.current = REVIEWED;
    render(
      <MemoryRouter initialEntries={['/settings', '/sync']} initialIndex={1}>
        <App />
        <Browser />
        <LocationProbe />
      </MemoryRouter>
    );
    await userEvent.click(await screen.findByRole('link', { name: 'Resolve' }));
    await formDrawn();
    type('Title', 'North by Wind');
    await toSettings();
    await linkFolder();
  }

  it('comes back with its draft while its Problem is still true, and saves it', async () => {
    await resolveAndLink();
    api.state.current = { ...REVIEWED, id: LIVE.id };

    await backToForm();
    expect(field('Title').value).toBe('North by Wind');
    await press(/save & continue/i);

    await waitFor(() => expect(pathname()).toBe('/sync'));
    expect((api.presses()[0].body as FormData).get('title')).toBe(
      'North by Wind'
    );
  });

  it('returns to the review when that sync no longer raised it', async () => {
    await resolveAndLink();
    api.state.current = makeFinishedSync({ id: LIVE.id });
    api.state.details = {};

    await press('browser back');

    await waitFor(() => expect(pathname()).toBe('/sync'));
    await screen.findByRole('heading', { level: 1, name: 'Sync library' });
  });

  it('keeps the form open under the sentence of a save refused while it runs', async () => {
    const error = 'A sync is running. Try again when it finishes.';
    await resolveAndLink();
    api.state.pressRefusal = { status: 409, error };

    await backToForm();
    await press(/save & continue/i);

    await alerted(error);
    expect(pathname()).toBe('/edit');
    expect(field('Title').value).toBe('North by Wind');
  });
});
