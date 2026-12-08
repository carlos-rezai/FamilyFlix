// @vitest-environment node
//
// 23 — Enrichment refactor (issue #214), Group 2: the picker's Candidates are
// a unit, shaped as log 23's Shapes shape them.
//
// `decisionFace` is pure: a search's results against our title and year → an
// `ambiguous` face with the top three **Candidates** by **Match score**, or a
// `missing` one with the reason it is handed. A Candidate's genre is the
// first of its `genre_ids` the **Genre pool** holds, and its language is
// upper-cased, so the line reads `1982 · Sci-Fi · EN`.

import { describe, expect, it } from 'vitest';

import {
  tmdbMovieResult,
  tmdbTvResult,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { TMDB_OWN_ORIGIN } from '../tmdbOrigin/tmdbOrigin';
import {
  ambiguousReason,
  candidatePosterBase,
  candidatesFor,
  CANDIDATE_CAP,
  CONFLICT_REASON,
  decisionFace,
  NO_MATCH_REASON,
  noMatchFor,
  titledYear,
  tvDecisionFace,
} from './decisionFace';

const OURS = { title: 'The Quiet Coast', year: 2004 };

/** Where the candidates' posters load from: TMDB's own art host. */
const POSTER_BASE = candidatePosterBase(TMDB_OWN_ORIGIN);

describe('candidatesFor: the top three by Match score', () => {
  it('keeps the best three, best first', () => {
    const candidates = candidatesFor(
      OURS,
      [
        tmdbMovieResult(304, 'Quiet', 1971),
        tmdbMovieResult(302, 'Quiet Coast Road', 1990),
        tmdbMovieResult(301, 'The Quiet Coast', 2004),
        tmdbMovieResult(305, 'The Quiet Coast', 1980),
        tmdbMovieResult(303, 'The Quiet Coast', 2005),
      ],
      POSTER_BASE
    );

    expect(candidates).toHaveLength(CANDIDATE_CAP);
    expect(candidates[0]).toMatchObject({ tmdbId: 301, score: 100 });
    expect(candidates.map((each) => each.score)).toEqual(
      [...candidates.map((each) => each.score)].sort((a, b) => b - a)
    );
  });

  it('carries the id, the title and the release year', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004)],
      POSTER_BASE
    );

    expect(candidate).toMatchObject({
      tmdbId: 301,
      title: 'The Quiet Coast',
      year: 2004,
    });
  });

  it('puts the poster on TMDB’s image host', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004)],
      POSTER_BASE
    );

    expect(candidate?.posterUrl).toBe(
      'https://image.tmdb.org/t/p/w185/poster-301.jpg'
    );
  });

  it('answers no poster for a result without one', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004, { poster_path: null })],
      POSTER_BASE
    );

    expect(candidate?.posterUrl).toBeNull();
  });

  it('answers no year for a result with no release date', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004, { release_date: '' })],
      POSTER_BASE
    );

    expect(candidate?.year).toBeNull();
  });
});

describe('candidatesFor: the genre is the pool’s', () => {
  it('names Science Fiction as the pool spells it', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004, { genre_ids: [878] })],
      POSTER_BASE
    );

    expect(candidate?.genre).toBe('Sci-Fi');
  });

  it('passes over a genre the pool does not hold for the first one it does', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004, { genre_ids: [14, 18] })],
      POSTER_BASE
    );

    expect(candidate?.genre).toBe('Drama');
  });

  it('answers no genre when none of them is on the pool', () => {
    const [candidate] = candidatesFor(
      OURS,
      [
        tmdbMovieResult(301, 'The Quiet Coast', 2004, {
          genre_ids: [14, 36, 999],
        }),
      ],
      POSTER_BASE
    );

    expect(candidate?.genre).toBeNull();
  });
});

describe('candidatesFor: the language is upper-cased', () => {
  it('reads en as EN', () => {
    const [candidate] = candidatesFor(
      OURS,
      [tmdbMovieResult(301, 'The Quiet Coast', 2004)],
      POSTER_BASE
    );

    expect(candidate?.language).toBe('EN');
  });

  it('answers no language for an empty one', () => {
    const [candidate] = candidatesFor(
      OURS,
      [
        tmdbMovieResult(301, 'The Quiet Coast', 2004, {
          original_language: '',
        }),
      ],
      POSTER_BASE
    );

    expect(candidate?.language).toBeNull();
  });
});

describe('ambiguousReason: the count spelled out', () => {
  it('names one release in the singular', () => {
    expect(ambiguousReason(1)).toBe(
      'One release shares this title. Pick the right one.'
    );
  });

  it('spells out a count to twenty', () => {
    expect(ambiguousReason(2)).toBe(
      'Two releases share this title. Pick the right one.'
    );
    expect(ambiguousReason(20)).toBe(
      'Twenty releases share this title. Pick the right one.'
    );
  });

  it('writes a numeral past twenty', () => {
    expect(ambiguousReason(21)).toBe(
      '21 releases share this title. Pick the right one.'
    );
  });
});

describe('decisionFace', () => {
  it('is ambiguous for several releases, their count its reason', () => {
    const face = decisionFace(
      OURS,
      'The Quiet Coast',
      [
        tmdbMovieResult(301, 'The Quiet Coast', 2004),
        tmdbMovieResult(303, 'The Quiet Coast', 2005),
      ],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face).toMatchObject({
      kind: 'ambiguous',
      reason: 'Two releases share this title. Pick the right one.',
      query: 'The Quiet Coast',
    });
    expect(face.kind === 'ambiguous' && face.candidates).toHaveLength(2);
  });

  it('is ambiguous for one release that was not Confident', () => {
    const face = decisionFace(
      OURS,
      'The Quiet Coast',
      [tmdbMovieResult(303, 'The Quiet Coast', 2005)],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face).toMatchObject({
      kind: 'ambiguous',
      reason: 'One release shares this title. Pick the right one.',
    });
  });

  it('is missing for no results, with the title’s reason', () => {
    expect(
      decisionFace(OURS, 'The Quiet Coast', [], NO_MATCH_REASON, POSTER_BASE)
    ).toEqual({
      kind: 'missing',
      reason: 'Nothing on TMDB matched this title, with or without its year.',
      query: 'The Quiet Coast',
    });
  });

  it('is missing for no results, with a typed query’s reason', () => {
    expect(
      decisionFace(
        OURS,
        'Quiet Cost',
        [],
        noMatchFor('Quiet Cost'),
        POSTER_BASE
      )
    ).toEqual({
      kind: 'missing',
      reason: 'Nothing on TMDB matched “Quiet Cost”.',
      query: 'Quiet Cost',
    });
  });
});

describe('the reasons and the scoring shape', () => {
  it('says why a conflict waits', () => {
    expect(CONFLICT_REASON).toBe(
      'TMDB has different values for fields you already filled in.'
    );
  });

  it('reads a result as its title and release year', () => {
    expect(titledYear(tmdbMovieResult(1, 'Sundial', 2004))).toEqual({
      title: 'Sundial',
      year: 2004,
    });
  });
});

// 38 — Title editing (issue #306): a series gets Decisions too. A TV search
// result names itself `name` and dates itself `first_air_date`, so the face
// has a TV variant reading those — the Candidate it draws is shaped exactly
// as a film's, its year the first air year, its genre the pool's.
describe('tvDecisionFace: a series’ search as the Decision’s face', () => {
  const SHOW = { title: 'The Hollow Coast', year: 2018 };

  it('is ambiguous for several shows, their count its reason', () => {
    const face = tvDecisionFace(
      SHOW,
      'The Hollow Coast',
      [
        tmdbTvResult(71001, 'The Hollow Coast', 2018),
        tmdbTvResult(71002, 'The Hollow Coast', 2023),
      ],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face).toMatchObject({
      kind: 'ambiguous',
      reason: 'Two releases share this title. Pick the right one.',
      query: 'The Hollow Coast',
    });
    expect(face.kind === 'ambiguous' && face.candidates).toHaveLength(2);
  });

  it('reads each candidate’s name and first air year, best first', () => {
    const face = tvDecisionFace(
      SHOW,
      'The Hollow Coast',
      [
        tmdbTvResult(71002, 'Hollow', 1999),
        tmdbTvResult(71001, 'The Hollow Coast', 2018),
      ],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face.kind === 'ambiguous' && face.candidates[0]).toEqual({
      tmdbId: 71001,
      title: 'The Hollow Coast',
      year: 2018,
      genre: 'Drama',
      language: 'EN',
      posterUrl: 'https://image.tmdb.org/t/p/w185/poster-71001.jpg',
      score: 100,
    });
  });

  it('answers no year for a show with no first air date', () => {
    const face = tvDecisionFace(
      SHOW,
      'The Hollow Coast',
      [tmdbTvResult(71001, 'The Hollow Coast', 2018, { first_air_date: '' })],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face.kind === 'ambiguous' && face.candidates[0]?.year).toBeNull();
  });

  it('names a TV genre as the pool spells it', () => {
    const face = tvDecisionFace(
      SHOW,
      'The Hollow Coast',
      [tmdbTvResult(71001, 'The Hollow Coast', 2018, { genre_ids: [10765] })],
      NO_MATCH_REASON,
      POSTER_BASE
    );

    expect(face.kind === 'ambiguous' && face.candidates[0]?.genre).toBe(
      'Sci-Fi'
    );
  });

  it('is missing for no results, with the reason it is handed', () => {
    expect(
      tvDecisionFace(SHOW, 'The Hollow Coast', [], NO_MATCH_REASON, POSTER_BASE)
    ).toEqual({
      kind: 'missing',
      reason: 'Nothing on TMDB matched this title, with or without its year.',
      query: 'The Hollow Coast',
    });
  });
});
