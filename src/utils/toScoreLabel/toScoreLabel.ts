/**
 * The **Score label**: a 0–100 rating percent printed as points out of ten,
 * always to one decimal, so a whole score reads `7.0` rather than `7` and a
 * 6.6 and a 7.4 print apart.
 *
 * Both star strips print this number and neither owns it: the display
 * `StarRating` renders it bare, the interactive `RatingPicker` appends
 * ` / 10`. `null` never reaches here; what each strip prints for an unrated
 * title is its own copy.
 */
export function toScoreLabel(percent: number): string {
  return (percent / 10).toFixed(1);
}
