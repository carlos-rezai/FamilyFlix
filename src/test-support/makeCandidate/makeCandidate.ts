import type { Candidate } from '@/types';

/** One TMDB match for a test, overriding only what it cares about. */
export function makeCandidate(overrides: Partial<Candidate> = {}): Candidate {
  return {
    tmdbId: 1,
    title: 'Harbor Lights',
    year: 1963,
    genre: 'Drama',
    language: 'EN',
    posterUrl: null,
    score: 80,
    ...overrides,
  };
}
