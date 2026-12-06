import type { RatingBand } from '@/types';

/**
 * The whole-star chips' bands, strongest first: `5` (a 10 alone), then `4+`
 * down to `0+`, each a whole star, two **Points**, wide.
 */
export const WHOLE_STAR_BANDS: readonly RatingBand[] = [
  { from: 10 },
  { from: 8, below: 10 },
  { from: 6, below: 8 },
  { from: 4, below: 6 },
  { from: 2, below: 4 },
  { from: 0, below: 2 },
];

/**
 * The half-star chips' bands, strongest first: `5` (a 10 alone), then `4.5`
 * down to `0`, each half a star, one **Point**, wide.
 */
export const HALF_STAR_BANDS: readonly RatingBand[] = [
  { from: 10 },
  ...Array.from({ length: 10 }, (_, index) => ({
    from: 9 - index,
    below: 10 - index,
  })),
];

/**
 * Every band either mode's dropdown offers, the two lists together: the one
 * statement of which bands are chips, read by `parseRatingBand` and by the
 * pill's label, so a band held across a flip of the switch still names itself.
 */
export const RATING_CHIPS: readonly RatingBand[] = [
  ...WHOLE_STAR_BANDS,
  ...HALF_STAR_BANDS,
];

/** A band as the URL carries it: `from-below`, the top band `from` alone. */
export function ratingBandParam(band: RatingBand): string {
  return band.below === undefined
    ? String(band.from)
    : `${band.from}-${band.below}`;
}

/**
 * Reads a URL's `?rating=` as the **Rating band** the library is filtered by,
 * or `undefined` for _All ratings_.
 *
 * A util rather than a feature-local helper because two features read the
 * band from the URL independently, the search feature to draw the pill and
 * the library feature to build the request, and they must agree exactly.
 *
 * Only either mode's chip reads as a band, so a band held across a flip of
 * the switch still reads, and everything else is none: absent, empty, an old
 * saved link's single number such as `7.5`, a band no chip offers, a
 * backwards one or junk.
 * The URL can never narrow the library behind a pill saying _All ratings_.
 */
export function parseRatingBand(value: string | null): RatingBand | undefined {
  if (value === null) {
    return undefined;
  }
  const written = value.trim();
  const band = RATING_CHIPS.find((chip) => ratingBandParam(chip) === written);
  return band === undefined ? undefined : { ...band };
}
