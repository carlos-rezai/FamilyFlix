/**
 * The frontend's view models — a `Movie` narrowed to exactly what a screen
 * renders, with the units already converted. They live here rather than
 * beside the components that render them because more than one feature reads
 * them (see `docs/handoff/COMPONENT-SPEC.md` §5).
 */

import type { DeleteFacts } from './libraryTitles';
import type { WatchStatus } from './movie';
import type { VideoQuality } from './quality';

/**
 * The **Card preferences** a Poster card is mapped under: _Fill in ratings
 * from TMDB_ decides the **Shown rating**, _Show video quality_ whether the
 * card carries its **Quality tag**, **Half-star bands** whether the card prints
 * its rating as a **Percent label**. Each is `true` only once the settings
 * read has landed on.
 */
export interface CardPreferences {
  tmdbRatings: boolean;
  qualityTags: boolean;
  halfStarBands: boolean;
}

/**
 * Which number a star strip prints: `'points'` the **Score label** out of
 * ten, `'percent'` the **Percent label**.
 */
export type ScoreScale = 'points' | 'percent';

/**
 * The view model a `PosterCard` renders from — a `Movie` flattened to exactly
 * what the tile shows, built by the `view()` mapper (`features/library/view.ts`).
 * `rating` and `progress` are 0–100 percents (not stored units), `posterUrl` is
 * a ready image-route URL or `null`, and `g1`/`g2` are the placeholder gradient
 * stops used when there is no poster. `rating` is `null` when nobody has rated
 * the movie, which the tile shows as empty stars with no number — distinct from
 * a stored 0, which reads `0.0`. `ratingSource` says whose rating it is — the
 * household's, or TMDB's while _Fill in ratings from TMDB_ is on — and is
 * `null` exactly when `rating` is.
 */
export interface PosterCardMovie {
  id: string;
  title: string;
  posterUrl: string | null;
  g1: string;
  g2: string;
  rating: number | null;
  ratingSource: RatingSource | null;
  watched: boolean;
  progress: number;
  favorite: boolean;
  /**
   * The title's **Video quality**, drawn as a tag at the Star row's end;
   * `null` draws none.
   */
  quality: VideoQuality | null;
  /**
   * The title's **Detail backdrop** off the image route, or `null` for none:
   * what the **Warm start** decodes ahead when the card is about to open.
   */
  backdropUrl: string | null;
  /**
   * Which number the Star row prints: `'percent'` under **Half-star bands**,
   * `'points'` otherwise.
   */
  scoreScale: ScoreScale;
}

/** Whose rating a **Shown rating** is: the family's own, or TMDB's. */
export type RatingSource = 'household' | 'tmdb';

/**
 * The view model a `ContinueCard` renders from — the wide resume tile on the
 * home screen, built by the `continueView()` mapper
 * (`features/library/home/continueView/continueView.ts`). `posterUrl` is the
 * **Poster URL**, layered over the deterministic gradient stops `g1`/`g2`, or
 * `null` for the **Default poster**. `resumeLabel` arrives as a finished string ("Resume · 1:13 of 1:55", or just
 * the elapsed half when the runtime is unknown) so the molecule stays
 * logic-free, and `progress` is a 0–100 percent.
 */
export interface ContinueCardMovie {
  id: string;
  title: string;
  /**
   * The film's poster off the image route, or `null` for the **Default
   * poster**.
   */
  posterUrl: string | null;
  g1: string;
  g2: string;
  resumeLabel: string;
  progress: number;
  /**
   * Given only for a started **Playlist**'s card: its first four titles, in
   * playing order, drawn in place of the poster under the **Playlist tag**.
   */
  collage?: PosterCollageTile[];
}

/**
 * The view model the movie detail page renders from, built by `detailView()`
 * (`features/movie-detail/detailView/detailView.ts`).
 *
 * It carries **nullable values rather than finished strings**: the meta line
 * cannot collapse into one string because the stars sit in the middle of it, so
 * the page interleaves the surviving segments itself. Every *decision* about an
 * absent field is still made in the mapper — a `null` here means "this segment
 * does not exist", never "render it empty".
 */
export interface MovieDetailModel {
  id: string;
  title: string;
  /** The release year, or `null` when the record has none. */
  year: number | null;
  /** `2h 8m` / `42m` / `2h`, or `null` when the runtime is unknown. */
  runtimeLabel: string | null;
  /** 0–100 percent the stars fill against; `null` when the movie is unrated. */
  ratingPercent: number | null;
  /**
   * The **TMDB rating** as a percent, the picker's placeholder — `null` while
   * _Fill in ratings from TMDB_ is off or no score is held. Never merged into
   * `ratingPercent`.
   */
  tmdbPercent: number | null;
  isWatched: boolean;
  /**
   * The favorite flag — the same one the shelf's heart reads, so a movie
   * favorited on a card arrives here already filled.
   */
  isFavorite: boolean;
  /** The primary button's text — `Play`, or `Resume · 52:00` part-way in. */
  playLabel: string;
  /** Genre names, in the order the record holds them. */
  genres: string[];
  /** The synopsis, or `null` when there is none to clamp. */
  synopsis: string | null;
  /** False only when **both** the director and the cast are missing. */
  hasCredits: boolean;
  /** The director, or "—" when there is none. */
  director: string;
  /** The cast on one readable line, or "—" when there is none. */
  castText: string;
  /** Ready image-route URLs, or `null` → the gradient fallback. */
  posterUrl: string | null;
  backdropUrl: string | null;
  /** Its **Backdrop clip**, or `null` for none: the page stays still. */
  backdropClipUrl: string | null;
  /** The placeholder gradient stops — the same ones the movie's card draws. */
  g1: string;
  g2: string;
  /**
   * The uppercase caption over the Default poster, drawn only when the frame
   * draws no poster; `null` when there is neither a genre nor a year.
   */
  topTag: string | null;
  /** Its **Delete facts**: what the Delete dialog tells. */
  deleteFacts: DeleteFacts;
}

/**
 * A {@link HomeRow} after the frontend has mapped every `Movie` through
 * `view()` — what a `GenreRow` actually renders. Same genre and same **true
 * total** `count`; only the movies are narrowed to their card view models.
 */
export interface GenreRowModel {
  genre: string;
  count: number;
  movies: PosterCardMovie[];
}

/**
 * One row of a `FilterDropdown` menu — the shape the Genre, Sort and Rating
 * dropdowns all build. A view model rather than a component-local type because
 * three different callers construct it from three different sources (genre
 * counts, the sort slugs, the rating thresholds) and only the dropdown renders
 * it.
 */
export interface FilterOption {
  /** The row's visible text, and its accessible name. */
  label: string;
  /** The tally shown at the row's right edge; omitted when there is none. */
  count?: number;
  /** True for the option the dropdown currently shows as its value. */
  selected: boolean;
  /** What choosing the row does. The panel is already closing by then. */
  onSelect: () => void;
}

/** What a Season card draws: `mol.SeasonCard`'s `season` prop. */
export interface SeasonCardSeason {
  number: number;
  /** Read in place of _Season N_ when given — "Specials", say. */
  label?: string;
  episodeCount: number;
  /** Whole episodes watched — a part-watched one is not counted. */
  watchedCount: number;
  /** The series' **Gradient fallback** stops. */
  g1: string;
  g2: string;
  /** The **Season poster**'s url, painted over the gradient; none draws it alone. */
  posterUrl?: string | null;
}

/** What an Episode row draws: `mol.EpisodeRow`'s `episode` prop. */
export interface EpisodeRowEpisode {
  season: number;
  number: number;
  /** `null` reads _Untitled episode_. */
  title: string | null;
  /** Already formatted; `null` draws no line. */
  airDate: string | null;
  /** Which face the **Watched button** wears, and whether the bar is drawn. */
  status: WatchStatus;
  /** 0–100 into the episode; 0 while in progress when its length is unknown. */
  progress: number;
  /** The **Resume label**, or `null` when there is nothing to resume. */
  resumeLabel: string | null;
  /**
   * A fetched **Still**, drawn over the Gradient fallback; absent or `null` for
   * none.
   */
  stillUrl?: string | null;
  /** The series' **Gradient fallback** stops. */
  g1: string;
  g2: string;
}

/** One item of an Episode row's **Episode menu**. */
export interface EpisodeMenuItem {
  label: string;
  onSelect: () => void;
}

/**
 * What the **Series page** draws — `seriesView`'s output, and
 * `page.SeriesPage`'s data-props `tsType`.
 */
export interface SeriesPageModel {
  id: string;
  title: string;
  /** The **Year range** — `2022`, `2019–2023`, `2021–` — or `null` with no year. */
  yearLabel: string | null;
  /** `2 seasons · 22 episodes`. */
  countLabel: string;
  /** 0–100 percent the read-only stars fill against; `null` when unrated. */
  ratingPercent: number | null;
  /** Whose rating the stars draw — `null` when unrated. */
  ratingSource: RatingSource | null;
  /** Genre names, in the order the record holds them. */
  genres: string[];
  /** `Resume S02E04` / `Play S01E01`, or a bare `Play` with no episodes. */
  playLabel: string;
  /** The episode the button plays — the series' **Next episode** — or `null`. */
  playEpisodeId: string | null;
  /** `Not started` / `5 of 22 episodes watched` / `All 22 episodes watched`. */
  progressLabel: string;
  /** Every episode watched — the circle's filled face; `false` with none. */
  isWatched: boolean;
  /** The synopsis, or `null` when there is none to clamp. */
  synopsis: string | null;
  /** False only when **both** the creator and the cast are missing. */
  hasCredits: boolean;
  /** The creator, or "—" when there is none. */
  creator: string;
  /** The cast on one readable line, or "—" when there is none. */
  castText: string;
  /** Ready image-route URLs, or `null` → the gradient fallback. */
  posterUrl: string | null;
  backdropUrl: string | null;
  /** Its **Backdrop clip**, or `null` for none: the page stays still. */
  backdropClipUrl: string | null;
  /** The placeholder gradient stops — the same ones the series' card draws. */
  g1: string;
  g2: string;
  /**
   * The uppercase caption over the Default poster, drawn only when the frame
   * draws no poster; `null` when there is neither a genre nor a year.
   */
  topTag: string | null;
  /** The series' heart. */
  isFavorite: boolean;
  /** Its **Delete facts**: what the Delete dialog tells. */
  deleteFacts: DeleteFacts;
  /** The Seasons grid, one card per season in order. */
  seasons: SeasonCardSeason[];
}

/** One **Episode row**'s model: what `EpisodeRow` draws, and whose it is. */
export interface SeasonEpisodeModel extends EpisodeRowEpisode {
  id: string;
}

/**
 * What the **Season page** draws for one season — `seasonView`'s output, and
 * `page.SeasonPage`'s data-props `tsType`.
 */
export interface SeasonPageModel {
  seriesId: string;
  seriesTitle: string;
  /** The series' **Backdrop**, drawn behind the page as on the **Series page**. */
  backdropUrl: string | null;
  g1: string;
  g2: string;
  seasonNumber: number;
  seasonLabel: string;
  /** _Resume E04_ / _Play E01_. */
  playLabel: string;
  /** The episode that button plays, or `null` for a season with none. */
  playEpisodeId: string | null;
  /** `8 episodes`. */
  countLabel: string;
  /** `3 watched`. */
  watchedLabel: string;
  episodes: SeasonEpisodeModel[];
  /** The _Other seasons_ grid, a card per season but this one, in order. */
  otherSeasons: SeasonCardSeason[];
}

/**
 * One title of a `PosterCollage`: its poster, over its **Gradient fallback**.
 */
export interface PosterCollageTile {
  posterUrl: string | null;
  g1: string;
  g2: string;
}

/** The view model a `PlaylistCard` renders from. */
export interface PlaylistCardPlaylist {
  name: string;
  /** _3 titles · 5h 10m_, or _Empty_. */
  meta: string;
  /** Its **Loop** is on. */
  loop: boolean;
  /** The first four titles', in playing order; empty for an empty playlist. */
  collage: PosterCollageTile[];
}

/** One item of a `PlaylistItemRow`'s ⋯. */
export interface PlaylistRowMenuItem {
  label: string;
  /** Drawn, but not usable now: _Move up_ on the first row. */
  disabled?: boolean;
  onSelect: () => void;
}

/** The view model a `PlaylistItemRow` renders from. */
export interface PlaylistItemRowItem {
  /** From 1. */
  position: number;
  title: string;
  /** _1995 · 2h 50m_; empty when nothing is known, which draws no line. */
  sub: string;
  /** _Movie_, _Series_ or _Season 2_. */
  tag: string;
  /** _Resume · S01E04_ or _Up next_ on the row the playlist is on. */
  currentLabel: string | null;
  backdropUrl: string | null;
  g1: string;
  g2: string;
}
