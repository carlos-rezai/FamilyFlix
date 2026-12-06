import { useId } from 'react';

import { IconBase, type IconProps } from './IconBase';

/**
 * The star on the 24×24 box, its left and right points on the box's edges, so
 * a share of the box's width is that share of the star.
 */
const STAR_PATH =
  'M12 0.59L14.83 9.31L24 9.31L16.58 14.69L19.42 23.41L12 18.02L4.58 23.41L7.42 14.69L0 9.31L9.17 9.31Z';

/** The unfilled share of a star: a dim white over any background. */
const REST = 'rgba(255, 255, 255, 0.22)';

export type StarIconProps = IconProps & {
  /** How much of the star is filled, left to right, 0–100. */
  filled?: number;
};

/**
 * The one star the app draws: every `StarRating` strip, the `RatingPicker`'s
 * stars, the Rating pill's leading star and the Enrichment note's. Filled
 * `filled`% from the left (100 by default) in `currentColor`, the rest in a
 * dim white: a hard split, its gradient's two stops at the same offset, so a
 * 3½ fills exactly half the fourth star. How much each star of a strip fills
 * is `starFill`'s rule, not this atom's. The gradient id comes from `useId`,
 * stripped as `LogoLoader`'s are, so stars on one screen never share one.
 */
export function StarIcon({ filled = 100, ...props }: StarIconProps) {
  const id = useId();
  const gradientId = `star-fill-${id.replace(/[^A-Za-z0-9_-]/g, '')}`;
  return (
    <IconBase {...props}>
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="1" y2="0">
          <stop offset={`${filled}%`} stopColor="currentColor" />
          <stop offset={`${filled}%`} stopColor={REST} />
        </linearGradient>
      </defs>
      <path d={STAR_PATH} fill={`url(#${gradientId})`} />
    </IconBase>
  );
}
