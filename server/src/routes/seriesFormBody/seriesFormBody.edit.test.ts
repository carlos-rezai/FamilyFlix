// @vitest-environment node
//
// 94, Library sync, Phase 14 (issue #926): `readSeriesEditFields`, the field
// half of the body the **Series edit job** and the **Series Resolve** send.
//
// It answers a refusal as a value, and the order of the refusals is
// load-bearing: a body wrong in two ways earns the earlier sentence.

import { describe, expect, it } from 'vitest';

import { readSeriesEditFields, type EpisodeUploads } from './seriesFormBody';

/** The **Genre pool** as this route reads it: the names it holds. */
const POOL = new Set(['Drama', 'Comedy', 'Thriller']);

/** Where an episode's video lies, inside a **Library folder**. */
const videoOf = (season: number, number: number) =>
  `E:/Shows/Harbor and Vine/S0${season}E0${number}.mkv`;

/** One `episode` field as the form sends it. */
function episode(
  season: number,
  number: number,
  title = '',
  subtitleLanguages: string[] = []
): string {
  return JSON.stringify({
    season,
    number,
    title,
    subtitleLanguages,
    videoPath: videoOf(season, number),
  });
}

/** An `episode` field that names no video. */
const videoless = (season: number, number: number): string =>
  JSON.stringify({ season, number, title: '', subtitleLanguages: [] });

/** The parts a body's episodes landed as, with no tracks. */
function landed(count: number): EpisodeUploads {
  return {
    folder: 'harbor-and-vine',
    episodes: Array.from({ length: count }, () => ({
      subtitles: [],
    })),
    seasonPosters: [],
  };
}

/** A body carrying `parts`, the way `readBody` answers one. */
function body(
  parts: [name: string, value: string][]
): Record<string, string[]> {
  const fields: Record<string, string[]> = {};
  for (const [name, value] of parts) {
    (fields[name] ??= []).push(value);
  }
  return fields;
}

/** The least a body can carry and still be a series. */
const ONE_EPISODE = body([
  ['title', 'Harbor and Vine'],
  ['episode', episode(1, 1)],
]);

/** The same, its episode naming no video. */
const NO_VIDEO = body([
  ['title', 'Harbor and Vine'],
  ['episode', videoless(1, 1)],
]);

describe('readSeriesEditFields — the record a body describes', () => {
  it('reads every field the form sends', () => {
    const read = readSeriesEditFields(
      body([
        ['title', 'Harbor and Vine'],
        ['year', '2019–2023'],
        ['creator', 'Ada Lovelace'],
        ['cast', 'Marit Holt'],
        ['cast', 'Peder Vinge'],
        ['description', 'Two families and a harbour.'],
        ['genre', 'Drama'],
        ['genre', 'Comedy'],
        ['rating', '7'],
        ['episode', episode(1, 1, 'Pilot', ['English', 'Danish'])],
        ['episode', episode(1, 2)],
      ]),
      {
        folder: 'harbor-and-vine',
        episodes: [
          {
            subtitles: [
              'harbor-and-vine/season-01/pilot.en.srt',
              'harbor-and-vine/season-01/pilot.da.srt',
            ],
          },
          { subtitles: [] },
        ],
        seasonPosters: [],
      },
      POOL
    );

    expect(read).toEqual({
      ok: true,
      title: 'Harbor and Vine',
      year: 2019,
      endYear: 2023,
      creator: 'Ada Lovelace',
      // `description` is the form's word and `synopsis` the column's, as on
      // the movie's wire.
      synopsis: 'Two families and a harbour.',
      rating: 7,
      cast: ['Marit Holt', 'Peder Vinge'],
      genres: ['Drama', 'Comedy'],
      // Each episode with the paths its parts landed at, its tracks in the
      // order its languages name them.
      episodes: [
        {
          season: 1,
          number: 1,
          title: 'Pilot',
          subtitleLanguages: ['English', 'Danish'],
          videoPath: videoOf(1, 1),
          video: videoOf(1, 1),
          heldTracks: [],
          pickedTracks: [
            {
              path: 'harbor-and-vine/season-01/pilot.en.srt',
              language: 'English',
            },
            {
              path: 'harbor-and-vine/season-01/pilot.da.srt',
              language: 'Danish',
            },
          ],
          still: { kind: 'none' },
        },
        {
          season: 1,
          number: 2,
          subtitleLanguages: [],
          videoPath: videoOf(1, 2),
          video: videoOf(1, 2),
          heldTracks: [],
          pickedTracks: [],
          still: { kind: 'none' },
        },
      ],
    });
  });

  it('trims the title', () => {
    const read = readSeriesEditFields(
      body([
        ['title', '  Harbor and Vine  '],
        ['episode', episode(1, 1)],
      ]),
      landed(1),
      POOL
    );

    expect(read).toMatchObject({ ok: true, title: 'Harbor and Vine' });
  });

  it('reads a lone year as a run of one year', () => {
    const read = readSeriesEditFields(
      body([...pairs(ONE_EPISODE), ['year', '2022']]),
      landed(1),
      POOL
    );

    expect(read).toMatchObject({ ok: true, year: 2022, endYear: 2022 });
  });

  it('reads an open span as a run still going, with no end year', () => {
    const read = readSeriesEditFields(
      body([...pairs(ONE_EPISODE), ['year', '2021–']]),
      landed(1),
      POOL
    );

    expect(read).toMatchObject({ ok: true, year: 2021 });
    expect(read).not.toHaveProperty('endYear');
  });

  it('stores an unreadable year as no year rather than refusing it', () => {
    const read = readSeriesEditFields(
      body([...pairs(ONE_EPISODE), ['year', 'nineteen']]),
      landed(1),
      POOL
    );

    expect(read).toMatchObject({ ok: true });
    expect(read).not.toHaveProperty('year');
    expect(read).not.toHaveProperty('endYear');
  });

  it('reads the creator and the description as optional text', () => {
    const read = readSeriesEditFields(
      body([...pairs(ONE_EPISODE), ['creator', ''], ['description', '']]),
      landed(1),
      POOL
    );

    expect(read).toMatchObject({
      ok: true,
      creator: undefined,
      synopsis: undefined,
    });
  });

  it('leaves every optional field absent for a body carrying only a title and an episode', () => {
    expect(readSeriesEditFields(ONE_EPISODE, landed(1), POOL)).toEqual({
      ok: true,
      title: 'Harbor and Vine',
      creator: undefined,
      synopsis: undefined,
      rating: undefined,
      cast: [],
      genres: [],
      episodes: [
        {
          season: 1,
          number: 1,
          subtitleLanguages: [],
          videoPath: videoOf(1, 1),
          video: videoOf(1, 1),
          heldTracks: [],
          pickedTracks: [],
          still: { kind: 'none' },
        },
      ],
    });
  });
});

describe('readSeriesEditFields — the refusals', () => {
  /** The sentence a refused read answers, or `null` for a body it took. */
  const sentence = (
    fields: Record<string, string[]>,
    uploads: EpisodeUploads = landed(1)
  ): string | null => {
    const read = readSeriesEditFields(fields, uploads, POOL);
    return read.ok ? null : read.error;
  };

  it('answers every refusal as a 400', () => {
    expect(readSeriesEditFields(body([]), landed(0), POOL)).toEqual({
      ok: false,
      status: 400,
      error: 'Body must carry a title',
    });
  });

  it('refuses a body with no title at all', () => {
    expect(sentence(body([['episode', episode(1, 1)]]))).toBe(
      'Body must carry a title'
    );
  });

  it('refuses a title that is only whitespace', () => {
    expect(
      sentence(
        body([
          ['title', '   '],
          ['episode', episode(1, 1)],
        ])
      )
    ).toBe('Body must carry a title');
  });

  it('refuses an episode field that is not the contract’s, quoting it', () => {
    expect(
      sentence(
        body([
          ['title', 'Harbor and Vine'],
          ['episode', 'season one'],
        ])
      )
    ).toBe('Invalid episode field: "season one"');
  });

  it('refuses a body with no episode', () => {
    expect(sentence(body([['title', 'Harbor and Vine']]), landed(0))).toBe(
      'Body must carry at least one episode'
    );
  });

  it('refuses an episode named twice, by its tag', () => {
    expect(
      sentence(
        body([
          ['title', 'Harbor and Vine'],
          ['episode', episode(1, 3)],
          ['episode', episode(1, 3)],
        ]),
        landed(2)
      )
    ).toBe('Duplicate episode: S01E03');
  });

  it('refuses in the words of the part the route would not take', () => {
    expect(
      sentence(ONE_EPISODE, {
        ...landed(1),
        refused: 'Not a video file: "notes.txt"',
      })
    ).toBe('Not a video file: "notes.txt"');
  });

  it('refuses an episode that names no video, by its tag', () => {
    expect(
      sentence(
        body([
          ['title', 'Harbor and Vine'],
          ['episode', episode(1, 1)],
          ['episode', videoless(1, 2)],
        ]),
        landed(2)
      )
    ).toBe('Episode S01E02 has no video');
  });

  it('refuses an episode with fewer tracks than it names languages, by its tag', () => {
    expect(
      sentence(
        body([
          ['title', 'Harbor and Vine'],
          ['episode', episode(1, 1, '', ['English'])],
        ])
      )
    ).toBe('Episode S01E01 is missing a subtitle');
  });

  it('refuses a rating that is not one, quoting it', () => {
    expect(sentence(body([...pairs(ONE_EPISODE), ['rating', 'ten']]))).toBe(
      'Invalid rating: "ten"'
    );
  });

  it('refuses a genre the pool does not hold, naming it', () => {
    expect(sentence(body([...pairs(ONE_EPISODE), ['genre', 'Western']]))).toBe(
      'Unknown genre: Western'
    );
  });
});

describe('readSeriesEditFields — the order the refusals are checked in', () => {
  const sentence = (
    fields: Record<string, string[]>,
    uploads: EpisodeUploads
  ): string | null => {
    const read = readSeriesEditFields(fields, uploads, POOL);
    return read.ok ? null : read.error;
  };

  it('refuses a missing title ahead of a missing episode', () => {
    expect(sentence(body([]), landed(0))).toBe('Body must carry a title');
  });

  it('refuses a duplicate episode ahead of a refused part', () => {
    expect(
      sentence(
        body([
          ['title', 'Harbor and Vine'],
          ['episode', episode(1, 3)],
          ['episode', episode(1, 3)],
        ]),
        { ...landed(2), refused: 'Unexpected part: "extra"' }
      )
    ).toBe('Duplicate episode: S01E03');
  });

  it('refuses a refused part ahead of a missing video', () => {
    expect(
      sentence(NO_VIDEO, {
        ...landed(1),
        refused: 'Not a video file: "notes.txt"',
      })
    ).toBe('Not a video file: "notes.txt"');
  });

  it('refuses a missing video ahead of a bad rating', () => {
    expect(
      sentence(body([...pairs(NO_VIDEO), ['rating', 'ten']]), landed(1))
    ).toBe('Episode S01E01 has no video');
  });

  it('refuses a bad rating ahead of an unknown genre', () => {
    expect(
      sentence(
        body([...pairs(ONE_EPISODE), ['rating', 'ten'], ['genre', 'Western']]),
        landed(1)
      )
    ).toBe('Invalid rating: "ten"');
  });
});

/** A body's fields back as the parts they were read from, to add to. */
function pairs(fields: Record<string, string[]>): [string, string][] {
  return Object.entries(fields).flatMap(([name, values]) =>
    values.map((value): [string, string] => [name, value])
  );
}
