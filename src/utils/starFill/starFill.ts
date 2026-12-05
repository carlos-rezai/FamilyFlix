/** What one star is worth, as a percent of the whole strip. */
const PERCENT_PER_STAR = 20;

/**
 * How full star `nth` (1 to 5) is drawn, as 0 to 100 of itself, for a 0 to 100
 * `percent`. Unrounded, so a score is drawn at its exact value; `null`
 * (unrated) fills nothing, and a score past either end is clamped.
 */
export function starFill(percent: number | null, nth: number): number {
  const stars = (percent ?? 0) / PERCENT_PER_STAR;
  return Math.max(0, Math.min(1, stars - (nth - 1))) * 100;
}
