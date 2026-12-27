// @vitest-environment node
//
// 40 — Import review, Phase 2: "Sheet fills on a held title" (issue #332).
//
// `planSheetFields(current, row, kind)` — pure, `planFields`' sibling on the
// import's side: a held title's values in the sheet's shape × its **Sheet
// row** × the kind → `{ fill, differences, proposed }`. An empty field the
// row fills is a **Sheet fill**; a field filled on both sides that differs is
// a **Sheet difference**, never a fill, and its sheet side is `proposed`,
// normalised as a fill is (issue #336). Text is compared trimmed and case-blind, cast
// and genres as sets, the rating as a number, a series' year as its spelled
// **Year range**; a film's year never differs, the title is never in play,
// and Watched only ever marks an unwatched film. The row's genres arrive
// already read onto the **Genre pool**.

import { describe, expect, it } from 'vitest';

import type { SheetRow } from '../readSheet/readSheet';
import type { HeldValues } from '../heldValues/heldValues';
import { marksWatched, planSheetFields } from './planSheetFields';

/** A held title with nothing filled in. */
const BARE: HeldValues = {
  title: 'Die Hard',
  year: null,
  endYear: null,
  genres: [],
  director: null,
  cast: [],
  synopsis: null,
  rating: null,
  status: 'unwatched',
  tmdbId: null,
  tmdbScore: null,
  runtime: null,
  favorite: false,
};

/** A row that names the title and nothing else. */
const BLANK_ROW: SheetRow = {
  type: 'Movie',
  folder: 'Die Hard',
  folderPath: 'Die Hard',
  season: null,
  episode: null,
  airDate: null,
  runtime: null,
  tmdbScore: null,
  tmdbId: null,
  favorite: false,
  videoQuality: null,
  video: null,
  subtitles: [],
  poster: null,
  backdrop: null,
  still: null,
  title: 'Die Hard',
  year: null,
  endYear: null,
  genres: [],
  director: null,
  cast: [],
  synopsis: null,
  rating: null,
  watched: false,
  inProgress: false,
};

const film = (current: Partial<HeldValues>, row: Partial<SheetRow>) =>
  planSheetFields({ ...BARE, ...current }, { ...BLANK_ROW, ...row }, 'movie');

const show = (current: Partial<HeldValues>, row: Partial<SheetRow>) =>
  planSheetFields(
    { ...BARE, title: 'Tidewater', ...current },
    { ...BLANK_ROW, title: 'Tidewater', ...row },
    'series'
  );

/** A plan that neither fills nor raises anything. */
const NOTHING = { fill: {}, differences: [], proposed: {} };

const fieldsOf = (plan: ReturnType<typeof planSheetFields>) =>
  plan.differences.map((difference) => difference.field);

/** Per field: an empty held value, a filled one, and a different filled one. */
const PER_FIELD: [
  string,
  Partial<SheetRow>,
  Partial<HeldValues>,
  Partial<HeldValues>,
][] = [
  [
    'synopsis',
    { synopsis: 'A cop takes on a tower of thieves.' },
    { synopsis: 'A cop takes on a tower of thieves.' },
    { synopsis: 'Christmas in a skyscraper.' },
  ],
  [
    'genres',
    { genres: ['Action', 'Thriller'] },
    { genres: ['Action', 'Thriller'] },
    { genres: ['Comedy'] },
  ],
  [
    'director',
    { director: 'John McTiernan' },
    { director: 'John McTiernan' },
    { director: 'Renny Harlin' },
  ],
  [
    'cast',
    { cast: ['Bruce Willis', 'Alan Rickman'] },
    { cast: ['Bruce Willis', 'Alan Rickman'] },
    { cast: ['Bonnie Bedelia'] },
  ],
  ['rating', { rating: 8 }, { rating: 8 }, { rating: 6 }],
];

describe('planSheetFields: empty versus filled, per field', () => {
  it.each(PER_FIELD)('fills an empty %s from the row', (field, row) => {
    const plan = film({}, row);

    expect(plan.fill).toEqual(row);
    expect(plan.differences).toEqual([]);
    expect(Object.keys(plan.fill)).toEqual([field]);
  });

  it.each(PER_FIELD)(
    'leaves a filled %s alone when the row leaves it blank',
    (_field, _row, held) => {
      expect(film(held, {})).toEqual(NOTHING);
    }
  );

  it.each(PER_FIELD)(
    'neither fills nor raises %s when both sides agree',
    (_field, row, held) => {
      expect(film(held, row)).toEqual(NOTHING);
    }
  );

  it.each(PER_FIELD)(
    'raises %s as a difference, and never fills it, when both are filled and differ',
    (field, row, _held, other) => {
      const plan = film(other, row);

      expect(plan.fill).toEqual({});
      expect(fieldsOf(plan)).toEqual([field]);
      expect(plan.proposed).toEqual(row);
    }
  );

  it('fills a film’s empty year', () => {
    expect(film({}, { year: 1988, endYear: 1988 }).fill).toMatchObject({
      year: 1988,
    });
  });

  it('fills nothing from a row that leaves everything blank', () => {
    expect(film({}, {})).toEqual(NOTHING);
  });

  it('fills several empty fields at once and raises several differences at once', () => {
    const plan = film(
      { director: 'Renny Harlin', rating: 6 },
      {
        synopsis: 'A cop takes on a tower of thieves.',
        genres: ['Action'],
        director: 'John McTiernan',
        rating: 8,
      }
    );

    expect(plan.fill).toEqual({
      synopsis: 'A cop takes on a tower of thieves.',
      genres: ['Action'],
    });
    expect(fieldsOf(plan)).toEqual(['director', 'rating']);
    expect(plan.proposed).toEqual({ director: 'John McTiernan', rating: 8 });
  });

  it('spells both sides of a text difference for display', () => {
    const plan = film(
      { director: 'Renny Harlin' },
      { director: 'John McTiernan' }
    );

    expect(plan.differences).toEqual([
      {
        field: 'director',
        label: 'Director',
        mine: 'Renny Harlin',
        sheet: 'John McTiernan',
      },
    ]);
    expect(plan.proposed).toEqual({ director: 'John McTiernan' });
  });

  it('proposes the sheet’s side normalised as a fill is: text trimmed, blank members dropped', () => {
    const plan = film(
      { director: 'Renny Harlin', cast: ['Bonnie Bedelia'] },
      {
        director: '  John McTiernan ',
        cast: [' Bruce Willis', '', 'Alan Rickman '],
      }
    );

    expect(plan.proposed).toEqual({
      director: 'John McTiernan',
      cast: ['Bruce Willis', 'Alan Rickman'],
    });
  });
});

describe('planSheetFields: case and whitespace', () => {
  it.each([
    [
      'synopsis',
      { synopsis: '  a cop takes ON a tower.  ' },
      { synopsis: 'A cop takes on a tower.' },
    ],
    [
      'director',
      { director: 'JOHN MCTIERNAN ' },
      { director: 'John McTiernan' },
    ],
    ['cast', { cast: [' bruce willis'] }, { cast: ['Bruce Willis'] }],
    ['genres', { genres: ['action'] }, { genres: ['Action'] }],
  ] as [string, Partial<SheetRow>, Partial<HeldValues>][])(
    'reads %s the same trimmed and case-blind',
    (_field, row, held) => {
      expect(film(held, row)).toEqual(NOTHING);
    }
  );

  it('treats a blank text cell as empty: nothing to fill, nothing to raise', () => {
    expect(film({ director: 'John McTiernan' }, { director: '   ' })).toEqual(
      NOTHING
    );
  });

  it('fills a held field that is only whitespace', () => {
    expect(
      film({ synopsis: '   ' }, { synopsis: 'Christmas in a skyscraper.' }).fill
    ).toEqual({ synopsis: 'Christmas in a skyscraper.' });
  });
});

describe('planSheetFields: cast and genres as sets', () => {
  it('reads cast the same in any order', () => {
    expect(
      film(
        { cast: ['Alan Rickman', 'Bruce Willis'] },
        { cast: ['Bruce Willis', 'Alan Rickman'] }
      )
    ).toEqual(NOTHING);
  });

  it('reads genres the same in any order', () => {
    expect(
      film(
        { genres: ['Thriller', 'Action'] },
        { genres: ['Action', 'Thriller'] }
      )
    ).toEqual(NOTHING);
  });

  it('raises a set with one more member as a difference', () => {
    const plan = film(
      { cast: ['Bruce Willis'] },
      { cast: ['Bruce Willis', 'Alan Rickman'] }
    );

    expect(fieldsOf(plan)).toEqual(['cast']);
    expect(plan.proposed).toEqual({ cast: ['Bruce Willis', 'Alan Rickman'] });
  });
});

describe('planSheetFields: the Genre pool already applied', () => {
  it('fills genres with the pool names the row arrives with', () => {
    expect(film({}, { genres: ['Sci-Fi', 'Drama'] }).fill).toEqual({
      genres: ['Sci-Fi', 'Drama'],
    });
  });

  it('reads a row whose genres were all unknown, so dropped, as blank', () => {
    expect(film({ genres: ['Drama'] }, { genres: [] })).toEqual(NOTHING);
  });
});

describe('planSheetFields: the rating', () => {
  it('fills an empty rating', () => {
    expect(film({}, { rating: 7 }).fill).toEqual({ rating: 7 });
  });

  it('fills a rating of 0 — a number, not a blank', () => {
    expect(film({}, { rating: 0 }).fill).toEqual({ rating: 0 });
  });

  it('raises a different rating as a difference', () => {
    const plan = film({ rating: 4 }, { rating: 9 });

    expect(plan.fill).toEqual({});
    expect(fieldsOf(plan)).toEqual(['rating']);
    expect(plan.proposed).toEqual({ rating: 9 });
  });

  it.each([
    [7, '3½ ★'],
    [8, '4 ★'],
    [1, '½ ★'],
    [0, 'No stars'],
  ])('spells a rating of %i as %s', (units, spelled) => {
    const plan = film({ rating: 6 }, { rating: units });

    expect(plan.differences).toEqual([
      { field: 'rating', label: 'Rating', mine: '3 ★', sheet: spelled },
    ]);
  });

  it('raises 0 against a held rating as a difference', () => {
    const plan = film({ rating: 4 }, { rating: 0 });

    expect(fieldsOf(plan)).toEqual(['rating']);
    expect(plan.proposed).toEqual({ rating: 0 });
  });
});

describe('planSheetFields: a film’s year', () => {
  it('is never a difference', () => {
    expect(film({ year: 1990 }, { year: 1988, endYear: 1988 })).toEqual(
      NOTHING
    );
  });
});

describe('planSheetFields: a series’ Year range', () => {
  it('fills an empty range, its end year with it', () => {
    expect(show({}, { year: 2019, endYear: 2023 }).fill).toEqual({
      year: 2019,
      endYear: 2023,
    });
  });

  it('agrees with the same range', () => {
    expect(
      show({ year: 2019, endYear: 2023 }, { year: 2019, endYear: 2023 })
    ).toEqual(NOTHING);
  });

  it('raises a different end year as a difference, spelled as a range', () => {
    const plan = show(
      { year: 2019, endYear: 2023 },
      { year: 2019, endYear: 2024 }
    );

    expect(plan.fill).toEqual({});
    expect(plan.differences).toEqual([
      { field: 'year', label: 'Year', mine: '2019–2023', sheet: '2019–2024' },
    ]);
    expect(plan.proposed).toEqual({ year: 2019, endYear: 2024 });
  });

  it('raises an open run against a closed one', () => {
    const plan = show(
      { year: 2021, endYear: null },
      { year: 2021, endYear: 2021 }
    );

    expect(plan.differences).toEqual([
      { field: 'year', label: 'Year', mine: '2021–', sheet: '2021' },
    ]);
    expect(plan.proposed).toEqual({ year: 2021, endYear: 2021 });
  });

  it('proposes an open run with its end year cleared', () => {
    const plan = show(
      { year: 2019, endYear: 2023 },
      { year: 2021, endYear: null }
    );

    expect(plan.proposed).toEqual({ year: 2021, endYear: null });
  });
});

describe('planSheetFields: Created by', () => {
  it('fills a series’ empty creator as a film’s director', () => {
    expect(show({}, { director: 'Ines Duarte' }).fill).toEqual({
      director: 'Ines Duarte',
    });
  });

  it('labels a series’ creator difference Created by', () => {
    const plan = show({ director: 'Mara Quinn' }, { director: 'Ines Duarte' });

    expect(plan.differences).toEqual([
      {
        field: 'director',
        label: 'Created by',
        mine: 'Mara Quinn',
        sheet: 'Ines Duarte',
      },
    ]);
    expect(plan.proposed).toEqual({ director: 'Ines Duarte' });
  });
});

describe('planSheetFields: Watched only marks', () => {
  it('marks an unwatched film watched', () => {
    expect(film({ status: 'unwatched' }, { watched: true }).fill).toEqual({
      watched: true,
    });
  });

  it('leaves a watched film as it is', () => {
    expect(film({ status: 'watched' }, { watched: true })).toEqual(NOTHING);
  });

  it('leaves a film in progress as it is', () => {
    expect(film({ status: 'in-progress' }, { watched: true })).toEqual(NOTHING);
  });

  it('never unmarks a watched film', () => {
    expect(film({ status: 'watched' }, { watched: false })).toEqual(NOTHING);
  });

  it('never marks a series', () => {
    expect(show({ status: 'unwatched' }, { watched: true })).toEqual(NOTHING);
  });
});

describe('planSheetFields: the title is never in play', () => {
  it('neither fills nor raises a title the row spells differently', () => {
    expect(
      planSheetFields(
        { ...BARE, title: 'DIE HARD' },
        { ...BLANK_ROW, title: 'Die Hard: Christmas Edition' },
        'movie'
      )
    ).toEqual(NOTHING);
  });

  it('never names the title among a series’ fills', () => {
    const plan = planSheetFields(
      { ...BARE, title: 'tidewater' },
      { ...BLANK_ROW, title: 'Tidewater', synopsis: 'A ferry crew.' },
      'series'
    );

    expect(plan.fill).toEqual({ synopsis: 'A ferry crew.' });
  });
});

// 59, Rebuild whole, Phase 4 (issue #551): a held title's empty fields are
// filled. The TMDB id, TMDB rating and Runtime fill only where the held title
// has none; `Favorite` `Yes` hearts and `No` never unhearts; an Episode row's
// `Watched` marks a held unwatched episode. None is ever a **Sheet
// difference**.

describe('planSheetFields: TMDB id, TMDB rating and Runtime fill only where none', () => {
  it('fills a film’s empty TMDB id, TMDB rating and Runtime', () => {
    expect(film({}, { tmdbId: 562, tmdbScore: 7.8, runtime: 132 })).toEqual({
      fill: { tmdbId: 562, tmdbScore: 7.8, runtime: 132 },
      differences: [],
      proposed: {},
    });
  });

  it('fills a series’ empty TMDB id and TMDB rating', () => {
    expect(show({}, { tmdbId: 1399, tmdbScore: 8.1 }).fill).toEqual({
      tmdbId: 1399,
      tmdbScore: 8.1,
    });
  });

  it('keeps a held TMDB id and TMDB rating, raising no difference, while it fills an empty Runtime', () => {
    const plan = film(
      { tmdbId: 562, tmdbScore: 7.8 },
      { tmdbId: 999, tmdbScore: 5.5, runtime: 132 }
    );

    expect(plan).toEqual({
      fill: { runtime: 132 },
      differences: [],
      proposed: {},
    });
    expect(film({ runtime: 132 }, { runtime: 999, tmdbId: 562 })).toEqual({
      fill: { tmdbId: 562 },
      differences: [],
      proposed: {},
    });
  });

  it('keeps a held series’ TMDB id, raising no difference, while it fills an empty TMDB rating', () => {
    const plan = show({ tmdbId: 1399 }, { tmdbId: 7, tmdbScore: 8.1 });

    expect(plan).toEqual({
      fill: { tmdbScore: 8.1 },
      differences: [],
      proposed: {},
    });
  });

  it('fills a TMDB rating of 0, a number rather than a blank', () => {
    expect(film({}, { tmdbScore: 0 }).fill).toEqual({ tmdbScore: 0 });
  });
});

describe('planSheetFields: Favorite only hearts', () => {
  it('hearts a film not hearted on Yes, and leaves a hearted one under No or Yes', () => {
    expect(film({ favorite: false }, { favorite: true })).toEqual({
      fill: { favorite: true },
      differences: [],
      proposed: {},
    });
    expect(film({ favorite: true }, { favorite: false })).toEqual(NOTHING);
    expect(film({ favorite: true }, { favorite: true })).toEqual(NOTHING);
  });

  it('hearts a series not hearted on Yes, and leaves a hearted one under No', () => {
    expect(show({ favorite: false }, { favorite: true }).fill).toEqual({
      favorite: true,
    });
    expect(show({ favorite: true }, { favorite: false })).toEqual(NOTHING);
  });
});

describe('marksWatched: an Episode row’s Watched only marks', () => {
  const episodeRow = (watched: boolean): SheetRow => ({
    ...BLANK_ROW,
    type: 'Episode',
    title: 'Pilot',
    watched,
  });

  it('marks a held unwatched episode watched', () => {
    expect(marksWatched('unwatched', episodeRow(true))).toBe(true);
  });

  it('leaves a watched or in-progress episode as it is, and never unmarks one', () => {
    // Paired with the mark above, so the rule must read the status.
    expect(marksWatched('unwatched', episodeRow(true))).toBe(true);
    expect(marksWatched('watched', episodeRow(true))).toBe(false);
    expect(marksWatched('in-progress', episodeRow(true))).toBe(false);
    expect(marksWatched('watched', episodeRow(false))).toBe(false);
  });

  it('marks nothing for an In progress or Unwatched row', () => {
    // Both read as not Watched, so neither marks an unwatched episode.
    expect(marksWatched('unwatched', episodeRow(false))).toBe(false);
  });
});
