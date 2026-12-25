import type { LibraryTab, RowView } from './browse';

/**
 * The household's settings — what the Settings hub keeps, on the wire and in
 * the `settings` table of the library's database, so a preference travels with
 * the backup beside the movies. See `docs/PRDs/15-settings-hub.md` and
 * `docs/design-logs/15-settings-hub.md`.
 */

/**
 * The **Language pool**: what a subtitle may be filed under, and what both the
 * **Preferred subtitle language** and the **Preferred audio language** are
 * chosen from, in the order the prototype's dropdowns draw it. Spelled once,
 * here, and read by the places that must not drift: the **Movie form**'s
 * Subtitle row, the scanner's language tags, and the Playback card's two
 * pills, _Preferred subtitle language_ and _Preferred audio language_. The
 * `MOVIE_SORTS` precedent: an `as const` list its own union is derived from.
 *
 * A display vocabulary, not a constraint — a stored language is any string,
 * and neither the repository nor the route checks membership.
 */
export const LANGUAGE_POOL = [
  'English',
  'Spanish',
  'French',
  'German',
  'Portuguese',
  'Italian',
  'Dutch',
] as const;

/** One of the names in {@link LANGUAGE_POOL}. */
export type PoolLanguage = (typeof LANGUAGE_POOL)[number];

/**
 * The language a fresh library prefers, and the one an untagged subtitle is
 * filed under. Applied by the server when the row is absent, so no client has
 * to know what it is.
 */
export const DEFAULT_SUBTITLE_LANGUAGE: PoolLanguage = 'English';

/** The **Preferred audio language** a fresh library opens a title on. */
export const DEFAULT_AUDIO_LANGUAGE: PoolLanguage = 'English';

/** **Ultrawide margins** until the household turns it on: off. */
export const DEFAULT_ULTRAWIDE_MARGINS = false;

/** _Fill in ratings from TMDB_ until the household turns it off: on. */
export const DEFAULT_TMDB_RATINGS = true;

/** _Show video quality_ until the household turns it off: on. */
export const DEFAULT_QUALITY_TAGS = true;

/**
 * _First genre only_ (**Lead genre only**) until the household turns it on:
 * off.
 */
export const DEFAULT_LEAD_GENRE_ONLY = false;

/**
 * _Half-star rating filter_ (**Half-star bands**) until the household turns
 * it on: off.
 */
export const DEFAULT_HALF_STAR_BANDS = false;

/** _Moving backdrop_ until the household turns it on: off. */
export const DEFAULT_MOVING_BACKDROP = false;

/** The **Start tab** until the household chooses another: Movies. */
export const DEFAULT_START_TAB: LibraryTab = 'movies';

/** The Movies tab's **Row view** until the household chooses another: By genre. */
export const DEFAULT_MOVIE_ROW_VIEW: RowView = 'genre';

/** The Series tab's **Row view** until the household chooses another: All. */
export const DEFAULT_SERIES_ROW_VIEW: RowView = 'all';

/**
 * What `GET /api/settings` answers: every preference the household keeps, the
 * default already applied. `subtitleLanguage` and `audioLanguage` are strings
 * rather than {@link PoolLanguage}s because the pool is a vocabulary, not a
 * constraint.
 */
export interface Settings {
  /** Which track the player uses whenever subtitles are shown. */
  subtitleLanguage: string;
  /** Which audio track the player opens a title on, when it has several. */
  audioLanguage: string;
  /** Whether every screen but the player sits in the centred **Content frame**. */
  ultrawideMargins: boolean;
  /** Whether an unrated title draws its TMDB score as its stars. */
  tmdbRatings: boolean;
  /** Whether a Poster card draws its **Quality tag** (_Show video quality_). */
  qualityTags: boolean;
  /** Whether a title shows only under its first genre (**Lead genre only**). */
  leadGenreOnly: boolean;
  /** Whether the Rating pill lists half-star bands (**Half-star bands**). */
  halfStarBands: boolean;
  /** Whether a title's page plays its **Backdrop clip** (**Moving backdrop**). */
  movingBackdrop: boolean;
  /** Which **Library tab** the app opens on. */
  startTab: LibraryTab;
  /** The Movies tab's **Row view**. */
  movieRowView: RowView;
  /** The Series tab's **Row view**. */
  seriesRowView: RowView;
}

/**
 * What the Storage group reads: where the managed media lives, how much of the
 * disk it takes, and how many movies that is.
 */
export interface StorageReport {
  /** The managed media directory, as the server resolved it. */
  mediaPath: string;
  /** The bytes under it, summed. */
  bytesUsed: number;
  /** How many movies the library holds. */
  movieCount: number;
}
