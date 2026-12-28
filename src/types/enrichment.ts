/**
 * The **Enrichment** contracts both build targets read: what a **Fetch
 * details** is asked to do, the **Current enrichment run**'s snapshot as
 * `GET /api/enrichment/current` answers it, and the setup's summary. See
 * `docs/PRDs/23-enrichment.md` and `docs/design-logs/23-enrichment.md`.
 */

/**
 * The ten **Enrichment field** chips — what a **Fetch details** may fill — in
 * the prototype's chip order. An `as const` list its union is derived from, on
 * `SHEET_COLUMNS`' precedent: the server validates a start against it and the
 * setup draws its chips off it.
 */
export const ENRICH_FIELDS = [
  'synopsis',
  'poster',
  'backdrop',
  'runtime',
  'year',
  'genres',
  'director',
  'cast',
  'originalTitle',
  'tmdbScore',
] as const;

/** One of the fields in {@link ENRICH_FIELDS}. */
export type EnrichField = (typeof ENRICH_FIELDS)[number];

/** Each field's label: the chip's, and a **Field conflict**'s row. */
export const ENRICH_FIELD_LABELS: Readonly<Record<EnrichField, string>> = {
  synopsis: 'Synopsis',
  poster: 'Poster',
  backdrop: 'Backdrop',
  runtime: 'Runtime',
  year: 'Year',
  genres: 'Genres',
  director: 'Director',
  cast: 'Cast',
  originalTitle: 'Original title',
  tmdbScore: 'TMDB score',
};

/** The **Enrichment scopes**: one title, or those a **Pick** names. */
export const ENRICH_SCOPES = ['single', 'picked'] as const;

/** One of the scopes in {@link ENRICH_SCOPES}. */
export type EnrichScope = (typeof ENRICH_SCOPES)[number];

/**
 * What the setup and the Sync card read: the key, the connection, the folders.
 */
export interface EnrichmentSummary {
  keySet: boolean;
  online: boolean;
  /** The reachable **Library folders**' paths, in the order added. */
  libraryFolders: string[];
}

/** One TMDB answer an `ambiguous` **Decision** offers. */
export interface Candidate {
  tmdbId: number;
  title: string;
  year: number | null;
  genre: string | null;
  language: string | null;
  posterUrl: string | null;
  /** 0–100. */
  score: number;
}

/** The five fields a filled value can disagree with TMDB on. */
export type ConflictField =
  | 'synopsis'
  | 'year'
  | 'genres'
  | 'director'
  | 'cast';

/** One field of a `conflict` **Decision**: ours beside TMDB's. */
export interface FieldConflict {
  field: ConflictField;
  label: string;
  mine: string;
  tmdb: string;
}

/** Which side of a **Field conflict** _Apply choices_ keeps. */
export type FieldChoice = 'mine' | 'tmdb';

/** _Apply choices_' body: the side chosen for each conflicting field. */
export type ConflictChoices = Partial<Record<ConflictField, FieldChoice>>;

/** A title the run could not settle on its own, for the review. */
export type Decision = {
  id: string;
  title: string;
  reason: string;
  /**
   * The title's Library folder joined to its Source folder; `null` when
   * unknown.
   */
  path: string | null;
  /** What TMDB was last asked for this title — the search box's prefill. */
  query: string;
} & (
  | { kind: 'ambiguous'; candidates: Candidate[] }
  | { kind: 'missing' }
  | { kind: 'conflict'; fields: FieldConflict[] }
);

/** The kind of a **Decision**: `ambiguous`, `missing` or `conflict`. */
export type DecisionKind = Decision['kind'];

/** Where a run is: fetching, or waiting on review. */
export type EnrichmentPhase = 'running' | 'review';

/** How a line of the **Activity log** is drawn. */
export type LogKind =
  | 'info'
  | 'scan'
  | 'path'
  | 'success'
  | 'warning'
  | 'error';

/** One line of the **Activity log**, capped on the snapshot. */
export interface LogLine {
  text: string;
  kind: LogKind;
}

/** The **Current enrichment run**'s snapshot. */
export interface EnrichmentRun {
  id: string;
  phase: EnrichmentPhase;
  scope: EnrichScope;
  /** The film a `single` run belongs to; absent on a `picked` one. */
  movieId?: string;
  /** The series a `single` run belongs to; absent on a `picked` one. */
  seriesId?: string;
  startedAt: string;
  /** Known up front: the titles in scope, snapshotted at start. */
  total: number;
  done: number;
  enriched: number;
  currentItem: string | null;
  log: LogLine[];
  decisions: Decision[];
  written: { sheet: boolean; posters: boolean };
  /**
   * A single-series run's **Season choices**, one per Season on disk the run
   * read, in season order; absent on any other run.
   */
  seasons?: SeasonChoice[];
}

/** One TMDB poster a Season may take: the season's own, or the series'. */
export interface SeasonPosterChoice {
  /** TMDB's `file_path` — what the route is posted. */
  path: string;
  /** The image on `image.tmdb.org`, for the card. */
  url: string;
  source: 'season' | 'series';
}

/**
 * A **Season choice**: a Season's held **Season poster** through the image
 * route (`null` with none) and at most ten TMDB posters it may take instead —
 * the season's own first, then the series'.
 */
export interface SeasonChoice {
  season: number;
  posterUrl: string | null;
  choices: SeasonPosterChoice[];
}

/**
 * The **Title reference**: which title a thing is about, its kind and its id.
 * The server keys each **Decision** with one, and the Enrichment flow reads its
 * single title as one. Never on the wire: `Decision` carries no kind of title,
 * and `StartEnrichment` names a `movieId` or a `seriesId`.
 */
export interface TitleReference {
  kind: 'movie' | 'series';
  id: string;
}

/** What `POST /api/enrichment` is sent. */
export interface StartEnrichment {
  scope: EnrichScope;
  movieId?: string;
  /** A `single` run names exactly one of `movieId` and `seriesId`. */
  seriesId?: string;
  /** A `picked` run names its **Pick**'s movies, and only it does. */
  movieIds?: string[];
  /** A `picked` run names its **Pick**'s series, and only it does. */
  seriesIds?: string[];
  fields: EnrichField[];
}
