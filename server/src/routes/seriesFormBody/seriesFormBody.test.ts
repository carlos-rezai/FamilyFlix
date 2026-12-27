// @vitest-environment node
//
// 29 — Add a series refactor (issue 266), Group 3: the series body read.
//
// The parts of a **Series** body read on their own: one `episode` field, one
// `seasonPoster` field, and the **Season posters** a body changes. The body
// read whole, its refusals and their order, is `seriesFormBody.edit.test.ts`'.

import { describe, expect, it } from 'vitest';

import {
  readEpisodeField,
  readSeasonPosterField,
  readSeasonPosters,
  seasonPosterEdits,
  seasonPosterNamer,
  type EpisodeUploads,
} from './seriesFormBody';

/** One `episode` field as the form sends it. */
function episode(
  season: number,
  number: number,
  title = '',
  subtitleLanguages: string[] = []
): string {
  return JSON.stringify({ season, number, title, subtitleLanguages });
}

describe('readEpisodeField — one episode field', () => {
  it('reads the contract’s shape', () => {
    expect(
      readEpisodeField(episode(2, 4, 'The Night Market', ['English', 'Danish']))
    ).toEqual({
      season: 2,
      number: 4,
      title: 'The Night Market',
      subtitleLanguages: ['English', 'Danish'],
    });
  });

  it('trims the title', () => {
    expect(readEpisodeField(episode(1, 1, '  Pilot  '))).toMatchObject({
      title: 'Pilot',
    });
  });

  it('drops a blank title', () => {
    expect(readEpisodeField(episode(1, 1, '   '))).toEqual({
      season: 1,
      number: 1,
      subtitleLanguages: [],
    });
  });

  it('drops a null title', () => {
    expect(
      readEpisodeField(JSON.stringify({ season: 1, number: 1, title: null }))
    ).toEqual({ season: 1, number: 1, subtitleLanguages: [] });
  });

  it('reads missing subtitle languages as none', () => {
    expect(
      readEpisodeField(JSON.stringify({ season: 1, number: 1 }))
    ).toMatchObject({ subtitleLanguages: [] });
  });

  // Issue #312: 0 is a number — a pilot, a special.
  it('reads season 0 and episode 0', () => {
    expect(
      readEpisodeField(JSON.stringify({ season: 0, number: 0 }))
    ).toMatchObject({ season: 0, number: 0 });
  });

  it.each([
    ['text that is not JSON', 'season one'],
    ['JSON that is not an object', '3'],
    ['JSON null', 'null'],
    ['a season below 0', JSON.stringify({ season: -1, number: 1 })],
    ['a number below 0', JSON.stringify({ season: 1, number: -1 })],
    [
      'a season that is not an integer',
      JSON.stringify({ season: 1.5, number: 1 }),
    ],
    [
      'a number that is not an integer',
      JSON.stringify({ season: 1, number: 2.5 }),
    ],
    ['a season sent as a string', JSON.stringify({ season: '1', number: 1 })],
    ['a missing number', JSON.stringify({ season: 1 })],
    [
      'a title that is not a string',
      JSON.stringify({ season: 1, number: 1, title: 3 }),
    ],
    [
      'subtitle languages that are not a list',
      JSON.stringify({ season: 1, number: 1, subtitleLanguages: 'English' }),
    ],
    [
      'a language that is not a string',
      JSON.stringify({
        season: 1,
        number: 1,
        subtitleLanguages: ['English', 2],
      }),
    ],
  ])('answers null for %s', (_, text) => {
    expect(readEpisodeField(text)).toBeNull();
  });
});

/** The parts a body's Season posters landed as, by field. */
function posters(...landed: (string | undefined)[]): EpisodeUploads {
  return { folder: 'harbor-and-vine', episodes: [], seasonPosters: landed };
}

describe('readSeasonPosterField — one seasonPoster field', () => {
  it('reads a season alone, and a season with its held path', () => {
    expect(readSeasonPosterField('{"season":2}')).toEqual({ season: 2 });
    expect(
      readSeasonPosterField('{"season":0,"path":"harbor/S00-poster.jpg"}')
    ).toEqual({ season: 0, path: 'harbor/S00-poster.jpg' });
  });

  it.each([
    ['text that is not JSON', 'season 2'],
    ['JSON that is not an object', '2'],
    ['a null', 'null'],
    ['no season', '{}'],
    ['a season that is not a whole number', '{"season":1.5}'],
    ['a negative season', '{"season":-1}'],
    ['a season as text', '{"season":"2"}'],
    ['an empty path', '{"season":2,"path":""}'],
    ['a path that is not a string', '{"season":2,"path":7}'],
  ])('reads %s as no field', (_, text) => {
    expect(readSeasonPosterField(text)).toBeNull();
  });
});

describe('readSeasonPosters — the fields paired with their files', () => {
  it('reads a field with a file as picked, with a path as kept, and with neither as removed', () => {
    const read = readSeasonPosters(
      {
        seasonPoster: [
          '{"season":1}',
          '{"season":2,"path":"harbor-and-vine/S02-poster.jpg"}',
          '{"season":3}',
        ],
      },
      posters('harbor-and-vine/S01-poster.jpg')
    );

    expect(read).toEqual({
      ok: true,
      changes: [
        { season: 1, kind: 'picked', file: 'harbor-and-vine/S01-poster.jpg' },
        { season: 2, kind: 'keep' },
        { season: 3, kind: 'remove' },
      ],
    });
  });

  it('reads a body with no seasonPoster field as no change', () => {
    expect(readSeasonPosters({}, posters())).toEqual({ ok: true, changes: [] });
  });

  it('refuses a field that is not the contract’s, quoting it', () => {
    expect(readSeasonPosters({ seasonPoster: ['{}'] }, posters())).toEqual({
      ok: false,
      status: 400,
      error: 'Invalid season poster field: "{}"',
    });
  });

  it('refuses a season sent twice, naming it', () => {
    expect(
      readSeasonPosters(
        { seasonPoster: ['{"season":2}', '{"season":2}'] },
        posters()
      )
    ).toEqual({
      ok: false,
      status: 400,
      error: 'Season poster sent twice: season 2',
    });
  });
});

describe('seasonPosterEdits — the changes a save writes', () => {
  it('stores a picked file, takes a removed one away, and leaves a kept one out', () => {
    expect(
      seasonPosterEdits(
        [
          { season: 1, kind: 'picked', file: 'reserved/S01-poster.jpg' },
          { season: 2, kind: 'keep' },
          { season: 3, kind: 'remove' },
        ],
        (path) => path.replace('reserved/', 'harbor-and-vine/')
      )
    ).toEqual([
      { season: 1, posterPath: 'harbor-and-vine/S01-poster.jpg' },
      { season: 3, posterPath: null },
    ]);
  });

  it('answers no edit for no change', () => {
    expect(seasonPosterEdits([], (path) => path)).toEqual([]);
  });
});

describe('seasonPosterNamer — a free name beside the held posters', () => {
  it('answers the season’s own name when no held poster has it', () => {
    const name = seasonPosterNamer(['harbor-and-vine/S01-poster.jpg']);

    expect(name(2, '.jpg')).toBe('S02-poster.jpg');
  });

  it('numbers a taken name before its extension', () => {
    const name = seasonPosterNamer(['harbor-and-vine/S02-poster.jpg']);

    expect(name(2, '.jpg')).toBe('S02-poster-2.jpg');
  });

  it('numbers past every taken name', () => {
    const name = seasonPosterNamer([
      'harbor-and-vine/S02-poster.jpg',
      'harbor-and-vine/S02-poster-2.jpg',
    ]);

    expect(name(2, '.jpg')).toBe('S02-poster-3.jpg');
  });

  it('keeps the picked file’s extension', () => {
    const name = seasonPosterNamer(['harbor-and-vine/S02-poster.png']);

    expect(name(2, '.png')).toBe('S02-poster-2.png');
    expect(name(2, '.webp')).toBe('S02-poster.webp');
  });
});
