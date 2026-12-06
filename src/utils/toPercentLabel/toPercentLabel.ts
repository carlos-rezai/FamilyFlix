/**
 * The **Percent label**: a 0–100 rating percent printed whole with a `%`, so
 * an 87 reads `87%` and a float carrying binary noise rounds to its percent.
 * What a Poster card prints under **Half-star bands** in place of the
 * **Score label** (`toScoreLabel`'s sibling). `null` never reaches here.
 */
export function toPercentLabel(percent: number): string {
  return `${Math.round(percent)}%`;
}
