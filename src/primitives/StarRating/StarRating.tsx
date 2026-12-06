import type { ScoreScale } from '@/types';
import { starFill, toPercentLabel, toScoreLabel } from '@/utils';

import {
  Root,
  Stars,
  Star,
  StarFill,
  StarGlyph,
  Value,
  Tag,
} from './StarRating.styles';

export interface StarRatingProps {
  /** Fill amount as a 0–100 percent, or `null` when the movie is unrated. */
  rating: number | null;
  /** Each star's square box in px; the glyph is centred in it. */
  size?: number;
  /**
   * Append the value: the **Score label**, out of ten (e.g. "5.4"), or the
   * **Percent label** under `valueScale="percent"`. Ignored when unrated.
   */
  showValue?: boolean;
  /** Which number `showValue` prints; `'points'` by default. */
  valueScale?: ScoreScale;
  /** A small word after the value — whose rating it is. Read as text. */
  tag?: string;
}

const STAR = '★';

/** Five stars, drawn left to right. */
const STARS = [1, 2, 3, 4, 5];

/**
 * Display-only 5-star rating: five boxed stars, each with its accent overlay
 * clipped to `starFill`, so a score is drawn at its exact value (a 5.4 fills
 * two stars and 70% of the third), spaced by the flex gap rather than
 * letter-spacing. The optional number is the **Score label**, the rating out of
 * ten to one decimal. This atom never captures input (see `RatingPicker` for
 * the interactive one).
 *
 * An unrated movie (`null`) and one scored nought are different facts, so the
 * absence drops the *number* and keeps the *stars*: the row is fixed furniture
 * in a fixed-height tile, and removing it would leave the cards in a carousel
 * row sitting at different heights.
 *
 * `tag` draws a rating that is not the household's: the same accent stars
 * with a word after the value. The atom is handed the word and knows nothing
 * about where the rating came from.
 */
export function StarRating({
  rating,
  size = 14,
  showValue = false,
  valueScale = 'points',
  tag,
}: StarRatingProps) {
  const clamped = rating === null ? 0 : Math.max(0, Math.min(100, rating));
  const value =
    valueScale === 'percent' ? toPercentLabel(clamped) : toScoreLabel(clamped);

  return (
    <Root>
      <Stars $size={size}>
        {STARS.map((nth) => (
          <Star key={nth} $size={size}>
            {STAR}
            <StarFill $fill={starFill(clamped, nth)}>
              <StarGlyph $size={size}>{STAR}</StarGlyph>
            </StarFill>
          </Star>
        ))}
      </Stars>
      {showValue && rating !== null ? (
        <Value $size={size}>{value}</Value>
      ) : null}
      {tag !== undefined && rating !== null ? (
        <Tag $size={size}>{tag}</Tag>
      ) : null}
    </Root>
  );
}
