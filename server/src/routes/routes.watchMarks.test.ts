// @vitest-environment node
//
// 88, Watched edit, Phases 3, 4 and 6 (issues #825, #826, #828, #829, #831):
// the three routes a mark and its _Undo_ go through, and the two they replaced
// gone. `POST /api/series/:id/watch-marks` answers the changed episodes'
// earlier **Watch states**; `/watch-states`, and a film's
// `POST /api/movies/:id/watch-state`, put them back exactly. Over a real
// listener and a real `:memory:` library, `routes.series`' harness.

import express from 'express';
import { mkdirSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { createImporter } from '../import-backup/createImporter/createImporter';
import { createMedia } from '../media/createMedia/createMedia';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import { createSqliteStorage, type LibraryStorage } from '../library';
import { fixedSlot } from '../test-support/fixedSlot/fixedSlot';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleClipSweep } from '../test-support/idleClipSweep/idleClipSweep';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleSync } from '../test-support/idleSync/idleSync';
import { newMovie } from '../test-support/newMovie/newMovie';
import type {
  EpisodeWatchState,
  Movie,
  SeriesDetail,
  SeriesHomePayload,
  WatchState,
} from '@/types';
import { createLayoutFill } from '../import-backup/createLayoutFill/createLayoutFill';

const storages: LibraryStorage[] = [];
const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  for (const storage of storages.splice(0)) {
    storage.close();
  }
});

/** A fresh library behind a listening API, composed the way `main.ts` does. */
function freshApi(): { storage: LibraryStorage; baseUrl: string } {
  const storage = createSqliteStorage(':memory:');
  storages.push(storage);

  const media = join(sandboxRoot('familyflix-watch-marks-'), 'media');
  mkdirSync(media);
  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, fixedSlot(null), () => null);

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      createImporter({
        storage,
        media: mediaDomain,
        playback,
        librarySheet: idleLibrarySheet(),
        layoutFill: idleLayoutFill(),
        frameFill: idleFrameFill(),
      }),
      createEnrichment({
        storage,
        client: offlineTmdb(),
        media: mediaDomain,
        playback,
        layoutFill: createLayoutFill({
          storage,
          media: mediaDomain,
          librarySheet: idleLibrarySheet(),
        }),
      }),
      createLayoutFill({
        storage,
        media: mediaDomain,
        librarySheet: idleLibrarySheet(),
      }),
      idleFrameFill(),
      idleRelocate(),
      idleClipSweep(),
      idleSync()
    )
  );
  const server = app.listen(0);
  servers.push(server);

  const { port } = server.address() as AddressInfo;
  return { storage, baseUrl: `http://127.0.0.1:${port}` };
}

async function getSeries(baseUrl: string): Promise<{
  status: number;
  body: SeriesHomePayload;
}> {
  const response = await fetch(`${baseUrl}/api/series`);
  return {
    status: response.status,
    body: (await response.json()) as SeriesHomePayload,
  };
}

/** POST a JSON body, reading the answer as text so Express's HTML 404 parses. */
async function postJson(
  url: string,
  body: unknown
): Promise<{ status: number; body: { value?: unknown; error?: unknown } }> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await response.text();
  let parsed: { value?: unknown; error?: unknown } = {};
  try {
    parsed = JSON.parse(text) as { value?: unknown; error?: unknown };
  } catch {
    parsed = {};
  }
  return { status: response.status, body: parsed };
}

/** Harbor & Vine: three episodes in season 1, two in season 2. */
function seedTwoSeasons(storage: LibraryStorage): string {
  const series = storage.addSeries({ title: 'Harbor & Vine', year: 2019 });
  for (const [season, number] of [
    [1, 1],
    [1, 2],
    [1, 3],
    [2, 1],
    [2, 2],
  ]) {
    storage.addEpisode(series.id, {
      season,
      number,
      videoPath: `harbor-vine-2019/season-0${season}/e${number}.mp4`,
    });
  }
  return series.id;
}

/** One episode as the series read answers it. */
async function readEpisode(
  baseUrl: string,
  seriesId: string,
  season: number,
  number: number
) {
  const response = await fetch(`${baseUrl}/api/series/${seriesId}`);
  const detail = (await response.json()) as SeriesDetail;
  const episode = detail.seasons
    .find((candidate) => candidate.number === season)
    ?.episodes.find((candidate) => candidate.number === number);
  if (!episode) throw new Error(`no S${season}E${number}`);
  return episode;
}

/** The held episode's id, by its numbers. */
function episodeId(
  storage: LibraryStorage,
  seriesId: string,
  season: number,
  number: number
): string {
  const episode = storage
    .listEpisodes(seriesId)
    .find(
      (candidate) => candidate.season === season && candidate.number === number
    );
  if (!episode) throw new Error(`no S${season}E${number}`);
  return episode.id;
}

/** A film 52 minutes in. */
function addFullMovie(storage: LibraryStorage): Movie {
  return storage.addMovie(newMovie({ resumePositionSeconds: 3120 }));
}

// 88, Watched edit, Phase 3 (issue #825): a **Watch mark** over the episodes
// it names, answered with the changed ones' earlier **Watch states**.
describe('POST /api/series/:id/watch-marks', () => {
  const marksUrl = (baseUrl: string, id: string) =>
    `${baseUrl}/api/series/${id}/watch-marks`;

  /** Harbor & Vine with S01E02 ten minutes in; the ids of S01E01 and S01E02. */
  function seedStarted(storage: LibraryStorage) {
    const id = seedTwoSeasons(storage);
    const first = episodeId(storage, id, 1, 1);
    const second = episodeId(storage, id, 1, 2);
    storage.setEpisodeResumePosition(second, 600);
    return { id, first, second };
  }

  it.each([
    ['watched', true, 0, 'watched'],
    ['reset', false, 0, 'unwatched'],
  ] as const)(
    'marks an episode in progress %s and answers its earlier state',
    async (as, watched, resumePositionSeconds, status) => {
      const { storage, baseUrl } = freshApi();
      const { id, second } = seedStarted(storage);
      const { lastWatchedAt } = await readEpisode(baseUrl, id, 1, 2);
      expect(lastWatchedAt).not.toBeNull();

      const answer = await postJson(marksUrl(baseUrl, id), {
        ids: [second],
        as,
      });

      expect(answer.status).toBe(200);
      expect(answer.body).toEqual({
        before: [
          {
            id: second,
            watched: false,
            resumePositionSeconds: 600,
            lastWatchedAt,
          },
        ],
      });
      expect(await readEpisode(baseUrl, id, 1, 2)).toMatchObject({
        watched,
        resumePositionSeconds,
        status,
      });
    }
  );

  it('marks an episode unwatched', async () => {
    const { storage, baseUrl } = freshApi();
    const { id, first } = seedStarted(storage);
    storage.setEpisodeWatched(first, true);

    const { status } = await postJson(marksUrl(baseUrl, id), {
      ids: [first],
      as: 'unwatched',
    });

    expect(status).toBe(200);
    expect((await readEpisode(baseUrl, id, 1, 1)).watched).toBe(false);
  });

  it('answers an empty before when nothing changed', async () => {
    const { storage, baseUrl } = freshApi();
    const { id, first } = seedStarted(storage);

    const { status, body } = await postJson(marksUrl(baseUrl, id), {
      ids: [first],
      as: 'unwatched',
    });

    expect(status).toBe(200);
    expect(body).toEqual({ before: [] });
  });

  it.each([
    ['no ids', () => ({ as: 'watched' })],
    ['an empty list', () => ({ ids: [], as: 'watched' })],
    ['ids that are not a list', (id: string) => ({ ids: id, as: 'watched' })],
    [
      'an id that is not a string',
      (id: string) => ({ ids: [id, 7], as: 'watched' }),
    ],
    ['no mark', (id: string) => ({ ids: [id] })],
    ['an unknown mark', (id: string) => ({ ids: [id], as: 'finished' })],
    ['a boolean mark', (id: string) => ({ ids: [id], as: true })],
  ])('answers 400 for %s, and marks nothing', async (_label, bodyFor) => {
    const { storage, baseUrl } = freshApi();
    const { id, first } = seedStarted(storage);

    const { status, body } = await postJson(
      marksUrl(baseUrl, id),
      bodyFor(first)
    );

    expect(status).toBe(400);
    expect(typeof body.error).toBe('string');
    expect((await readEpisode(baseUrl, id, 1, 1)).watched).toBe(false);
  });

  it('answers 404 for a series the library does not hold, and for a movie’s id', async () => {
    const { storage, baseUrl } = freshApi();
    const { id, first } = seedStarted(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });

    for (const unknown of ['no-such-series', movie.id]) {
      const { status, body } = await postJson(marksUrl(baseUrl, unknown), {
        ids: [first],
        as: 'watched',
      });
      expect(status).toBe(404);
      expect(typeof body.error).toBe('string');
    }
    expect((await readEpisode(baseUrl, id, 1, 1)).watched).toBe(false);
  });

  it('answers 404 for another series’ episode, with nothing written to either', async () => {
    const { storage, baseUrl } = freshApi();
    const { id, first } = seedStarted(storage);
    const other = seedStarted(storage);

    const { status, body } = await postJson(marksUrl(baseUrl, id), {
      ids: [first, other.first],
      as: 'watched',
    });

    expect(status).toBe(404);
    expect(typeof body.error).toBe('string');
    expect((await readEpisode(baseUrl, id, 1, 1)).watched).toBe(false);
    expect((await readEpisode(baseUrl, other.id, 1, 1)).watched).toBe(false);
  });
});

// 88, Watched edit, Phase 3 (issue #826): the **Watch states** an _Undo_ posts
// back, each stored exactly and echoed.
describe('POST /api/series/:id/watch-states', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const statesUrl = (baseUrl: string, id: string) =>
    `${baseUrl}/api/series/${id}/watch-states`;
  const marksUrl = (baseUrl: string, id: string) =>
    `${baseUrl}/api/series/${id}/watch-marks`;

  /** Ten minutes in, on a day long past: a state no write today would stamp. */
  const inProgress = (id: string): EpisodeWatchState => ({
    id,
    watched: false,
    resumePositionSeconds: 600,
    lastWatchedAt: '2020-06-01T00:00:00.000Z',
  });

  it('stores each state exactly and echoes them', async () => {
    const { storage, baseUrl } = freshApi();
    const id = seedTwoSeasons(storage);
    const states: EpisodeWatchState[] = [
      inProgress(episodeId(storage, id, 1, 1)),
      {
        id: episodeId(storage, id, 2, 1),
        watched: true,
        resumePositionSeconds: 0,
        lastWatchedAt: null,
      },
    ];

    const { status, body } = await postJson(statesUrl(baseUrl, id), { states });

    expect(status).toBe(200);
    expect(body).toEqual({ states });
    expect(await readEpisode(baseUrl, id, 1, 1)).toMatchObject(states[0]);
    expect(await readEpisode(baseUrl, id, 2, 1)).toMatchObject(states[1]);
  });

  it.each<[string, (good: EpisodeWatchState) => unknown]>([
    ['no states', () => ({})],
    ['an empty list', () => ({ states: [] })],
    ['states that are not a list', (good) => ({ states: good })],
    ['a state that is null', (good) => ({ states: [good, null] })],
    [
      'an id that is not a string',
      (good) => ({ states: [{ ...good, id: 7 }] }),
    ],
    [
      'a flag that is not a boolean',
      (good) => ({ states: [{ ...good, watched: 1 }] }),
    ],
    [
      'seconds that are not whole',
      (good) => ({ states: [{ ...good, resumePositionSeconds: 1.5 }] }),
    ],
    [
      'seconds below 0',
      (good) => ({ states: [{ ...good, resumePositionSeconds: -1 }] }),
    ],
    [
      'seconds that are not a number',
      (good) => ({ states: [{ ...good, resumePositionSeconds: '600' }] }),
    ],
    [
      'a stamp that is not an ISO string',
      (good) => ({ states: [{ ...good, lastWatchedAt: 'yesterday' }] }),
    ],
    [
      'a stamp that is a number',
      (good) => ({ states: [{ ...good, lastWatchedAt: 0 }] }),
    ],
    [
      'no stamp',
      ({ id, watched, resumePositionSeconds }) => ({
        states: [{ id, watched, resumePositionSeconds }],
      }),
    ],
  ])('answers 400 for %s, and stores nothing', async (_label, bodyFor) => {
    const { storage, baseUrl } = freshApi();
    const id = seedTwoSeasons(storage);
    const good = inProgress(episodeId(storage, id, 1, 1));

    const { status, body } = await postJson(
      statesUrl(baseUrl, id),
      bodyFor(good)
    );

    expect(status).toBe(400);
    expect(typeof body.error).toBe('string');
    expect((await readEpisode(baseUrl, id, 1, 1)).status).toBe('unwatched');
  });

  it('answers 404 for a series the library does not hold, and for a movie’s id', async () => {
    const { storage, baseUrl } = freshApi();
    const id = seedTwoSeasons(storage);
    const movie = storage.addMovie({
      title: 'Die Hard',
      videoPath: 'die-hard/dh.mp4',
    });
    const states = [inProgress(episodeId(storage, id, 1, 1))];

    for (const unknown of ['no-such-series', movie.id]) {
      const { status, body } = await postJson(statesUrl(baseUrl, unknown), {
        states,
      });
      expect(status).toBe(404);
      expect(typeof body.error).toBe('string');
    }
    expect((await readEpisode(baseUrl, id, 1, 1)).status).toBe('unwatched');
  });

  it('answers 404 for another series’ episode, with nothing written to either', async () => {
    const { storage, baseUrl } = freshApi();
    const id = seedTwoSeasons(storage);
    const other = seedTwoSeasons(storage);

    const { status, body } = await postJson(statesUrl(baseUrl, id), {
      states: [
        inProgress(episodeId(storage, id, 1, 1)),
        inProgress(episodeId(storage, other, 1, 1)),
      ],
    });

    expect(status).toBe(404);
    expect(typeof body.error).toBe('string');
    expect((await readEpisode(baseUrl, id, 1, 1)).status).toBe('unwatched');
    expect((await readEpisode(baseUrl, other, 1, 1)).status).toBe('unwatched');
  });

  it('marks and undoes a show of 1,500 episodes, each in one body', async () => {
    const { storage, baseUrl } = freshApi();
    const { id } = storage.addSeries({ title: 'The Long Tide' });
    const ids = Array.from(
      { length: 1_500 },
      (_, index) =>
        storage.addEpisode(id, {
          season: 1,
          number: index + 1,
          videoPath: `the-long-tide/season-01/e${index + 1}.mp4`,
        }).id
    );
    const states = ids.map(inProgress);

    const stored = await postJson(statesUrl(baseUrl, id), { states });
    expect(stored.status).toBe(200);
    const marked = await postJson(marksUrl(baseUrl, id), {
      ids,
      as: 'watched',
    });
    expect(marked.status).toBe(200);
    expect(marked.body).toEqual({ before: states });

    const { status, body } = await postJson(statesUrl(baseUrl, id), { states });

    expect(status).toBe(200);
    expect(body).toEqual({ states });
    expect(await readEpisode(baseUrl, id, 1, 1_500)).toMatchObject(
      states[1_499]
    );
  });

  it('leaves the Continue Watching row as it was before the mark', async () => {
    const { storage, baseUrl } = freshApi();
    const older = seedTwoSeasons(storage);
    const newer = seedTwoSeasons(storage);
    const first = episodeId(storage, older, 1, 1);
    const resumeOn = (episode: string, day: string) => {
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(new Date(day));
      storage.setEpisodeResumePosition(episode, 600);
      vi.useRealTimers();
    };
    resumeOn(first, '2020-06-01T00:00:00.000Z');
    resumeOn(episodeId(storage, older, 1, 2), '2020-06-01T00:00:00.000Z');
    resumeOn(episodeId(storage, newer, 1, 1), '2020-06-09T00:00:00.000Z');
    const row = async () => (await getSeries(baseUrl)).body.continueWatching;
    const asItWas = await row();
    expect(asItWas.map((entry) => entry.series.id)).toEqual([newer, older]);

    const { body } = await postJson(marksUrl(baseUrl, older), {
      ids: [first],
      as: 'watched',
    });
    expect(await row()).not.toEqual(asItWas);
    const { before } = body as { before?: EpisodeWatchState[] };
    const undo = await postJson(statesUrl(baseUrl, older), { states: before });

    expect(undo.status).toBe(200);
    expect(await row()).toEqual(asItWas);
  });
});

// 88, Watched edit, Phase 6 (issue #831): the **Watch state** a film's _Undo_
// posts back, stored exactly and echoed.
describe('POST /api/movies/:id/watch-state', () => {
  function postWatchState(baseUrl: string, id: string, body: unknown) {
    return fetch(`${baseUrl}/api/movies/${id}/watch-state`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  /** On a day long past: a stamp no write today would make. */
  const IN_PROGRESS: WatchState = {
    watched: false,
    resumePositionSeconds: 600,
    lastWatchedAt: '2020-06-01T00:00:00.000Z',
  };

  it.each<[string, WatchState]>([
    ['in progress', IN_PROGRESS],
    [
      'watched, with no stamp',
      { watched: true, resumePositionSeconds: 0, lastWatchedAt: null },
    ],
  ])('stores a state %s exactly and echoes it', async (_label, state) => {
    const { storage, baseUrl } = freshApi();
    const { id } = addFullMovie(storage);
    storage.markWatched(id);

    const response = await postWatchState(baseUrl, id, state);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(state);
    expect(storage.getMovie(id)).toMatchObject(state);
  });

  it.each<[string, unknown]>([
    ['an empty body', {}],
    ['a list', [IN_PROGRESS]],
    ['a flag that is not a boolean', { ...IN_PROGRESS, watched: 1 }],
    [
      'seconds that are not whole',
      { ...IN_PROGRESS, resumePositionSeconds: 1.5 },
    ],
    ['seconds below 0', { ...IN_PROGRESS, resumePositionSeconds: -1 }],
    [
      'seconds that are not a number',
      { ...IN_PROGRESS, resumePositionSeconds: '600' },
    ],
    [
      'a stamp that is not an ISO string',
      { ...IN_PROGRESS, lastWatchedAt: 'yesterday' },
    ],
    ['no stamp', { watched: false, resumePositionSeconds: 600 }],
  ])('answers 400 for %s, and stores nothing', async (_label, body) => {
    const { storage, baseUrl } = freshApi();
    const { id } = addFullMovie(storage);
    const before = storage.getMovie(id);

    const response = await postWatchState(baseUrl, id, body);

    expect(response.status).toBe(400);
    const { error } = (await response.json()) as { error?: unknown };
    expect(typeof error).toBe('string');
    expect(storage.getMovie(id)).toEqual(before);
  });

  it.each<[string, (storage: LibraryStorage) => string]>([
    ['a film the library does not hold', () => 'no-such-movie'],
    [
      'a series’ id',
      (storage) => storage.addSeries({ title: 'The Long Tide' }).id,
    ],
  ])('answers 404 for %s', async (_label, idIn) => {
    const { storage, baseUrl } = freshApi();

    const response = await postWatchState(baseUrl, idIn(storage), IN_PROGRESS);

    expect(response.status).toBe(404);
    // The route's own answer, not the server's for a path it doesn't know.
    expect(response.headers.get('content-type')).toMatch(/json/);
    const { error } = (await response.json()) as { error?: unknown };
    expect(typeof error).toBe('string');
  });
});

// 88, Watched edit, Phase 4 (issue #828): a season is marked through
// `POST /api/series/:id/watch-marks`, so its own route is gone.
describe('POST /api/series/:id/seasons/:n/watched', () => {
  it.each([true, false])(
    'answers 404 for a season the series has, and marks nothing (%s)',
    async (value) => {
      const { storage, baseUrl } = freshApi();
      const id = seedTwoSeasons(storage);
      storage.setEpisodeWatched(episodeId(storage, id, 1, 1), true);

      const { status } = await postJson(
        `${baseUrl}/api/series/${id}/seasons/1/watched`,
        { value }
      );

      expect(status).toBe(404);
      const marks = storage.listEpisodes(id).map((episode) => episode.watched);
      expect(marks).toEqual([true, false, false, false, false]);
    }
  );
});

// Issue #829: so is a whole show, and its route is gone with it.
describe('POST /api/series/:id/watched', () => {
  it.each([true, false])(
    'answers 404 for a series the library holds, and marks nothing (%s)',
    async (value) => {
      const { storage, baseUrl } = freshApi();
      const id = seedTwoSeasons(storage);
      storage.setEpisodeWatched(episodeId(storage, id, 1, 1), true);

      const { status } = await postJson(`${baseUrl}/api/series/${id}/watched`, {
        value,
      });

      expect(status).toBe(404);
      const marks = storage.listEpisodes(id).map((episode) => episode.watched);
      expect(marks).toEqual([true, false, false, false, false]);
    }
  );
});
