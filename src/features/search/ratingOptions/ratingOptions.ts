import type { FilterOption, RatingBand } from '@/types';
import { HALF_STAR_BANDS, WHOLE_STAR_BANDS } from '@/utils';

/**
 * The row that is the absence of the filter, and always the first one drawn.
 * Exported because the pill announces the same words when no band is set.
 */
export const ALL_RATINGS = 'All ratings';

/** Two bands are the same chip when both ends agree. */
const sameBand = (a: RatingBand, b: RatingBand) =>
  a.from === b.from && a.below === b.below;

/**
 * A chip's label, in stars: the top band `5`; a whole-star band its lowest
 * star and a plus (`3+`); a half-star band its lowest star alone (`2.5`, `0`).
 */
function chipLabel(band: RatingBand): string {
  const stars = String(band.from / 2);
  if (band.below === undefined) {
    return stars;
  }
  return band.below - band.from === 2 ? `${stars}+` : stars;
}

/** Whether a band is one either mode's dropdown offers. */
const isChip = (band: RatingBand) =>
  [...WHOLE_STAR_BANDS, ...HALF_STAR_BANDS].some((chip) =>
    sameBand(chip, band)
  );

/**
 * What the pill shows after its `StarIcon` for the **Rating band** the URL is
 * carrying: the chip's label in either mode, so a band held across a flip of
 * the switch still names itself, or "All ratings" for none. The pill draws
 * its star, then `3+` or `All ratings`, and is named `Rating: 3+`.
 */
export function ratingLabel(band: RatingBand | undefined): string {
  return band !== undefined && isChip(band) ? chipLabel(band) : ALL_RATINGS;
}

/**
 * The rating filter as the dropdown's rows: "All ratings", then the mode's
 * chips strongest first, the whole stars `5`, `4+` down to `0+`, or the half
 * stars `5`, `4.5` down to `0`, in the prototype's order
 * (`FamilyFlix.dc.html`'s `ratingDefs` and `halfStarRatingDefs`).
 *
 * "All ratings" leads, because the way out of a filter belongs under the finger
 * before the filters do, and selecting it reports no band, which is what takes
 * the parameter back off the URL. No row carries a count.
 *
 * The row for the band held reads as chosen; a band from the other mode marks
 * no row.
 *
 * Pure: it builds a fresh list every time and holds nothing between calls.
 */
export function ratingOptions(
  selected: RatingBand | undefined,
  halfStarBands: boolean,
  onSelect: (band: RatingBand | undefined) => void
): FilterOption[] {
  const chips = halfStarBands ? HALF_STAR_BANDS : WHOLE_STAR_BANDS;
  return [
    {
      label: ALL_RATINGS,
      selected: selected === undefined,
      onSelect: () => onSelect(undefined),
    },
    ...chips.map((band) => ({
      label: chipLabel(band),
      selected: selected !== undefined && sameBand(band, selected),
      onSelect: () => onSelect({ ...band }),
    })),
  ];
}
