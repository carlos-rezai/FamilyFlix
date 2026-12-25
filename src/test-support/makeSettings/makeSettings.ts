import {
  DEFAULT_AUDIO_LANGUAGE,
  DEFAULT_HALF_STAR_BANDS,
  DEFAULT_LEAD_GENRE_ONLY,
  DEFAULT_MOVIE_ROW_VIEW,
  DEFAULT_MOVING_BACKDROP,
  DEFAULT_SERIES_ROW_VIEW,
  DEFAULT_START_TAB,
  DEFAULT_SUBTITLE_LANGUAGE,
  DEFAULT_QUALITY_TAGS,
  DEFAULT_TMDB_RATINGS,
  DEFAULT_ULTRAWIDE_MARGINS,
  type Settings,
} from '@/types';

/**
 * Build a complete `Settings` for a test, overriding only what that test
 * cares about.
 *
 * The specimen is the household's defaults, built from the shared
 * `DEFAULT_*` constants, so a new preference's default is spelled once and
 * reaches every fixture through this builder alone.
 *
 * The record's *shape* lives here; the *specimen* a test wants does not. A
 * file that needs a different household passes overrides at its call site,
 * `makeMovie`'s rule: the builder never grows a parameter per specimen.
 */
export function makeSettings(overrides: Partial<Settings> = {}): Settings {
  return {
    subtitleLanguage: DEFAULT_SUBTITLE_LANGUAGE,
    audioLanguage: DEFAULT_AUDIO_LANGUAGE,
    ultrawideMargins: DEFAULT_ULTRAWIDE_MARGINS,
    tmdbRatings: DEFAULT_TMDB_RATINGS,
    qualityTags: DEFAULT_QUALITY_TAGS,
    leadGenreOnly: DEFAULT_LEAD_GENRE_ONLY,
    halfStarBands: DEFAULT_HALF_STAR_BANDS,
    movingBackdrop: DEFAULT_MOVING_BACKDROP,
    startTab: DEFAULT_START_TAB,
    movieRowView: DEFAULT_MOVIE_ROW_VIEW,
    seriesRowView: DEFAULT_SERIES_ROW_VIEW,
    ...overrides,
  };
}
