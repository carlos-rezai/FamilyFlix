import { useMemo } from 'react';

import { useHalfStarBands } from '@/App/useHalfStarBands/useHalfStarBands';
import { useQualityTags } from '@/App/useQualityTags/useQualityTags';
import { useTmdbRatings } from '@/App/useTmdbRatings/useTmdbRatings';
import type { CardPreferences } from '@/types';

/**
 * The **Card preferences** every Poster card is mapped under: _Fill in
 * ratings from TMDB_ from `useTmdbRatings`, _Show video quality_ from
 * `useQualityTags` and **Half-star bands** from `useHalfStarBands`, each
 * `true` only once the read has landed on, so a screen rendered without the
 * provider reads them all as off.
 */
export function useCardPreferences(): CardPreferences {
  const tmdbRatings = useTmdbRatings();
  const qualityTags = useQualityTags();
  const halfStarBands = useHalfStarBands() === true;
  // One object per set of values, so a caller's memo holds across renders.
  return useMemo(
    () => ({ tmdbRatings, qualityTags, halfStarBands }),
    [tmdbRatings, qualityTags, halfStarBands]
  );
}
