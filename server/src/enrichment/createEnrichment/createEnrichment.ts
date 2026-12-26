import { randomUUID } from 'node:crypto';
import { posix, sep } from 'node:path';
import type { Readable } from 'node:stream';

import type {
  ConflictChoices,
  Decision,
  DetailsSkipped,
  EnrichField,
  EnrichmentRun,
  EnrichmentSummary,
  Episode,
  FieldConflict,
  LogKind,
  Movie,
  SeasonChoice,
  Series,
  StartEnrichment,
  TitleReference,
} from '@/types';
import { ENRICH_FIELDS } from '@/types';
import { imageUrl } from '@/utils/imageUrl/imageUrl';
import type { LibraryStorage, StillSource } from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import type { Playback } from '../../playback/createPlayback/createPlayback';
import { spellEpisodeTag } from '../../media/episodeTag/episodeTag';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import type { LayoutFill } from '../../import-export/createLayoutFill/createLayoutFill';
import {
  fetchedFields,
  fetchedTvFields,
  releaseYear,
  type FetchedFields,
  type FetchedTvFields,
} from '../fetchedFields/fetchedFields';
import {
  candidatePosterBase,
  CONFLICT_REASON,
  decisionFace,
  type DecisionFace,
  NO_MATCH_REASON,
  noMatchFor,
  titledYear,
  tvDecisionFace,
  tvTitledYear,
} from '../decisionFace/decisionFace';
import { confident, type TitledYear } from '../matchScore/matchScore';
import {
  currentFields,
  currentSeriesFields,
} from '../currentFields/currentFields';
import { lateReserve } from '../../media/lateReserve/lateReserve';
import { planEpisode, type StillKind } from '../planEpisode/planEpisode';
import { planFields } from '../planFields/planFields';
import { planSeason, wantsSeasonPoster } from '../planSeason/planSeason';
import {
  chosenEnrichment,
  chosenSeriesEnrichment,
  movieEnrichment,
  seriesEnrichment,
} from '../plannedEnrichment/plannedEnrichment';
import { searchLadder, type SearchRung } from '../searchLadder/searchLadder';
import { takeFrameStill } from '../takeFrameStill/takeFrameStill';
import type {
  TmdbClient,
  TmdbMovieDetail,
  TmdbMovieResult,
  TmdbOutcome,
  TmdbPoster,
  TmdbTvResult,
  TmdbSeason,
  TmdbTvDetail,
} from '../tmdbClient/tmdbClient';

/** One title a Sync snapshots: a film, or a show with its episodes. */
type Title =
  | { kind: 'movie'; movie: Movie }
  | { kind: 'series'; series: Series };

/** What saving a key came to, as a value the route maps to a status. */
export type SaveKeyOutcome =
  | { kind: 'saved'; key: string }
  | { kind: 'empty' }
  | { kind: 'refused' }
  | { kind: 'unreachable' };

/** What a review search came to, as a value the route maps to a status. */
export type SearchOutcome =
  | { kind: 'ok'; decision: Decision }
  | { kind: 'not-found' }
  | { kind: 'refused' }
  | { kind: 'unreachable' };

/** What a pick came to, as a value the route maps to a status. */
export type PickOutcome =
  | { kind: 'picked' }
  | { kind: 'not-found' }
  | { kind: 'refused' }
  | { kind: 'unreachable' };

/** What a search for a title no run holds came to: the face it answers. */
export type TitleSearchOutcome =
  | { kind: 'ok'; face: DecisionFace }
  | Exclude<SearchOutcome, { kind: 'ok' }>;

/**
 * What a pick for a title no run holds came to: a pick's own, `not-found` the
 * title gone from the library and `not-on-tmdb` the match gone from TMDB.
 */
export type TitlePickOutcome = PickOutcome | { kind: 'not-on-tmdb' };

/** What _Apply choices_ came to, as a value the route maps to a status. */
export type ApplyOutcome = { kind: 'applied' } | { kind: 'not-found' };

/** What choosing a Season's poster came to, as a value the route maps to a status. */
export type SeasonPosterOutcome =
  | { kind: 'chosen'; choice: SeasonChoice }
  | { kind: 'not-offered' }
  | { kind: 'not-found' }
  | { kind: 'unreachable' }
  | { kind: 'failed' };

/** What starting a **Sync** came to, as a value the route maps to a status. */
export type StartEnrichmentOutcome =
  | { kind: 'started'; run: EnrichmentRun }
  | { kind: 'busy' }
  | { kind: 'no-key' }
  | { kind: 'no-title' };

/**
 * The `enrichment/` domain, injected into the router so no route learns there
 * is a TMDB: the key, and the **Current enrichment run** — one in memory, its
 * state machine as closures over the run, `createImporter`'s shape.
 */
export interface Enrichment {
  /** The stored TMDB key, or `null` when none is. */
  key(): string | null;
  /**
   * Ask TMDB about `key` and store it only when TMDB accepts it; a refused or
   * unreachable key leaves whatever was stored before exactly as it was.
   */
  saveKey(key: unknown): Promise<SaveKeyOutcome>;
  /**
   * Start a Sync over the titles in scope, snapshotted so `total` is known
   * before the first request. Answers at once; the run goes on behind it;
   * `no-title` for a single-title Sync the library holds no such film or
   * series for.
   */
  start(options: StartEnrichment): Promise<StartEnrichmentOutcome>;
  /**
   * Whether TMDB would answer a run started now, asked of TMDB itself: `null`
   * when it would, else why not.
   */
  probe(): Promise<DetailsSkipped | null>;
  /** Those of `titles` with a **Sync gap**; one no longer held has none. */
  withGaps(titles: readonly TitleReference[]): TitleReference[];
  /**
   * Fill only what is empty on `titles`, one at a time, overwriting nothing
   * and raising no **Field conflict**: the **Library sync**'s own run.
   * `fetching` is told of each title as it is asked for, and how many are
   * through; `unsettled` of each TMDB could not settle, with the Decision that
   * would list it. Answers once the run is over and dropped: `null` when it went
   * through or was cancelled, else why TMDB stopped it, what was written kept.
   */
  fillGaps(
    titles: readonly TitleReference[],
    fetching: (title: string, done: number) => void,
    unsettled: (title: TitleReference, decision: Decision) => void
  ): Promise<DetailsSkipped | null>;
  /**
   * Search TMDB for `query` as typed, for a title of the library rather than a
   * Decision of the Current run, which is neither read nor touched.
   */
  searchTitle(
    title: TitleReference,
    query: string
  ): Promise<TitleSearchOutcome>;
  /**
   * Fill what is empty on a title from the TMDB match picked for it, and name
   * it by the **Title fix**; the Current run is neither read nor touched.
   */
  pickForTitle(
    title: TitleReference,
    tmdbId: number
  ): Promise<TitlePickOutcome>;
  /** The **Current enrichment run**'s snapshot, or `null` when none is held. */
  current(): EnrichmentRun | null;
  /**
   * _Stop_: abort the request in flight and drop the run, running or
   * finished, and with them any `pickForTitle` in hand. Every row already
   * written stays. Harmless with no run held.
   */
  cancel(): void;
  /**
   * The setup's read: the library's titles and those with **Full details**,
   * when a Sync last reached review, whether a key is stored, whether TMDB
   * answered the server's own probe, and the **Library folders**; with a
   * `since`, also how many titles _Just what was added_ would sync.
   */
  summary(since?: string): Promise<EnrichmentSummary>;
  /**
   * Search TMDB for `query` as typed and put the answer on Decision `id`:
   * candidates in the picker, or the box kept with the line that says so.
   */
  search(id: string, query: string): Promise<SearchOutcome>;
  /**
   * Write the picked film as a Confident one would, count it into
   * `enriched`, and take the row off the list.
   */
  pick(id: string, tmdbId: number): Promise<PickOutcome>;
  /**
   * _Apply choices_: write TMDB's side of every **Field conflict** chosen as
   * `tmdb` on a `conflict` Decision, keep ours for the rest, count the title
   * into `enriched`, and take the row off the list.
   */
  apply(id: string, choices: ConflictChoices): Promise<ApplyOutcome>;
  /** _Skip_: take the row off and write nothing; `false` when none is held. */
  dismiss(id: string): boolean;
  /**
   * A **Season choice** taken: the TMDB image at `path` — one of that
   * season's choices — stored as the season's `S02-poster.jpg`, replacing the
   * held one, and recorded as its **Season poster**. A folder-less series is
   * given its **Media folder** by a **Late reserve** first. `not-found`
   * without a single-series run holding that season; `not-offered` for a path
   * it does not offer; `unreachable` when TMDB was not reached; `failed` when
   * the image could not be stored, which the review draws as the **Poster
   * refusal**. Nothing changes on any of those four.
   */
  chooseSeasonPoster(
    season: number,
    path: string
  ): Promise<SeasonPosterOutcome>;
}

export interface EnrichmentDeps {
  storage: LibraryStorage;
  client: TmdbClient;
  media: Media;
  /** What takes a **Frame still** off an episode's own video. */
  playback: Playback;
  /**
   * The **Layout fill** run after each title's Sync: the one the composition
   * root makes, the routes' own.
   */
  layoutFill: LayoutFill;
}

/**
 * The listed **Library folders** that can be reached now, in the order added.
 */
async function reachableFolders(
  storage: LibraryStorage
): Promise<Array<{ id: string; path: string }>> {
  const reached: Array<{ id: string; path: string }> = [];
  for (const folder of storage.libraryFolders()) {
    // Unreachable — a drive unplugged, a folder moved — is left out.
    if ((await readableFolder(folder.path)) === 'readable') {
      reached.push({ id: folder.id, path: folder.path });
    }
  }
  return reached;
}

/** At most this many posters a **Season choice** offers. */
const SEASON_CHOICE_CAP = 10;

/** The last lines of the log a snapshot carries, the importer's cap. */
const LOG_CAP = 80;

/** Why a title ended without being written, as the run's own value. */
type Stop = 'refused' | 'unreachable';

/** What writing a matched show through came to. */
type ShowWritten =
  | {
      kind: 'written';
      conflicts: FieldConflict[];
      fetched: FetchedTvFields;
    }
  | { kind: 'stop'; stop: Stop };

/** What a search of each kind answers, one result each. */
interface SearchResults {
  movie: TmdbMovieResult;
  tv: TmdbTvResult;
}

/** One kind's search: a rung asked of the client, that kind's results back. */
type Search<T> = (
  client: TmdbClient,
  apiKey: string,
  rung: SearchRung,
  signal?: AbortSignal
) => Promise<TmdbOutcome<T[]>>;

/** Each kind's client call, typed by {@link SearchResults}. */
const SEARCHES: { [K in keyof SearchResults]: Search<SearchResults[K]> } = {
  movie: (client, apiKey, rung, signal) =>
    client.searchMovie(apiKey, rung.query, rung.year, signal),
  tv: (client, apiKey, rung, signal) =>
    client.searchTv(apiKey, rung.query, rung.year, signal),
};

/** A climb's answer: the results and the rung that gave them, or a Stop. */
type Climbed<T> =
  | { kind: 'ok'; value: T[]; rung: SearchRung; later: boolean }
  | { kind: Stop };

/** Each Stop as a **Library sync** gives it. */
const SKIPPED_BY: Readonly<Record<Stop, DetailsSkipped>> = {
  refused: 'refused-key',
  unreachable: 'offline',
};

/**
 * The chips that write nothing over a held value: a Sync refreshes the
 * Original title and the TMDB score whatever its scope, so each is off for a
 * title that holds one.
 */
function gapFields(title: Movie | Series): EnrichField[] {
  return ENRICH_FIELDS.filter(
    (field) =>
      !(field === 'originalTitle' && title.originalTitle) &&
      !(field === 'tmdbScore' && title.tmdbScore !== null)
  );
}

const STOP_LINES: Readonly<Record<Stop, string>> = {
  refused: 'TMDB refused the key.',
  unreachable:
    'Lost the connection, so the sync stopped. Anything already fetched is kept.',
};

/** Each kind of Still's mark on its log line. */
const STILL_MARKS: Readonly<Record<StillKind, string>> = {
  tmdb: '↓',
  frame: '▣',
};

export function createEnrichment({
  storage,
  client,
  media,
  playback,
  layoutFill,
}: EnrichmentDeps): Enrichment {
  let run: EnrichmentRun | null = null;
  /** Where a Decision's candidate thumbnails load from: the client's origin. */
  const posterBase = candidatePosterBase(client.origin);
  /** Aborts the Current run's requests in flight — _Stop_'s handle. */
  let abort: AbortController | null = null;
  /** The cancel of the picks for a title in hand, which no run holds. */
  let abortPicks = new AbortController();
  /** Each Decision of the Current run → the title it is about. */
  const decided = new Map<string, TitleReference>();
  /** The fields the Current run fills — what a pick writes too. */
  let runFields: readonly EnrichField[] = [];
  /** Each `conflict` Decision → what TMDB answered, for _Apply choices_. */
  const disputed = new Map<string, FetchedFields>();

  function key(): string | null {
    return storage.tmdbKey();
  }

  async function saveKey(candidate: unknown): Promise<SaveKeyOutcome> {
    if (typeof candidate !== 'string' || candidate.trim().length === 0) {
      return { kind: 'empty' };
    }
    // A pasted key often carries the whitespace around it; TMDB's never does.
    const trimmed = candidate.trim();
    const outcome = await client.authenticate(trimmed);
    if (outcome !== 'accepted') {
      return { kind: outcome };
    }
    storage.setTmdbKey(trimmed);
    return { kind: 'saved', key: trimmed };
  }

  function log(current: EnrichmentRun, text: string, kind: LogKind): void {
    current.log.push({ text, kind });
    if (current.log.length > LOG_CAP) {
      current.log.splice(0, current.log.length - LOG_CAP);
    }
  }

  /**
   * Climb the **Search ladder**: each rung asked in turn, stopping at the
   * first with results. `unreachable` or `refused` on any rung stops the
   * climb and is the outcome; a ladder nobody answered gives the last rung's
   * empty list.
   */
  async function searchTitled<K extends keyof SearchResults>(
    apiKey: string,
    kind: K,
    rungs: readonly SearchRung[],
    signal?: AbortSignal
  ): Promise<Climbed<SearchResults[K]>> {
    let last: Climbed<SearchResults[K]> = {
      kind: 'ok',
      value: [],
      rung: rungs[0],
      later: false,
    };
    for (const [index, rung] of rungs.entries()) {
      const answer = await SEARCHES[kind](client, apiKey, rung, signal);
      if (answer.kind === 'refused' || answer.kind === 'unreachable') {
        return { kind: answer.kind };
      }
      // A rung TMDB answered `404` holds nothing: the next rung is asked.
      const results = answer.kind === 'ok' ? answer.value : [];
      last = { kind: 'ok', value: results, rung, later: index > 0 };
      if (results.length > 0) break;
    }
    return last;
  }

  /**
   * A title whose recorded TMDB id TMDB no longer holds: unsettled, a
   * `missing` Decision for the review, never a Stop.
   */
  function notOnTmdb(title: Movie | Series): {
    kind: 'unsettled';
    reason: string;
    decision: Decision;
  } {
    const ours: TitledYear = { title: title.title, year: title.year };
    return {
      kind: 'unsettled',
      reason: 'no result on TMDB',
      decision: {
        id: randomUUID(),
        title: title.title,
        path: sourcePath(title.id),
        ...decisionFace(ours, title.title, [], NO_MATCH_REASON, posterBase),
      },
    };
  }

  /** `↳ found as “…”` when a rung past the first answered. */
  function logFoundAs<T>(current: EnrichmentRun, climbed: Climbed<T>): void {
    if (climbed.kind === 'ok' && climbed.later && climbed.value.length > 0) {
      log(current, `↳ found as “${climbed.rung.query}”`, 'info');
    }
  }

  /** TMDB's detail for a movie: by its `tmdb_id`, else a Confident search. */
  async function lookUp(
    current: EnrichmentRun,
    apiKey: string,
    movie: Movie,
    signal: AbortSignal
  ): Promise<
    | { kind: 'found'; detail: TmdbMovieDetail }
    | { kind: 'unsettled'; reason: string; decision: Decision }
    | { kind: 'stop'; stop: Stop }
  > {
    let id = movie.tmdbId;
    if (id === null) {
      const search = await searchTitled(
        apiKey,
        'movie',
        searchLadder(movie.title, movie.year),
        signal
      );
      if (search.kind !== 'ok') {
        return { kind: 'stop', stop: search.kind };
      }
      logFoundAs(current, search);
      const ours: TitledYear = { title: movie.title, year: movie.year };
      const asked: TitledYear = { title: ours.title, year: search.rung.year };
      if (!confident(asked, search.value.map(titledYear))) {
        return {
          kind: 'unsettled',
          reason:
            search.value.length === 0
              ? 'no result on TMDB'
              : 'several possible matches',
          decision: {
            id: randomUUID(),
            title: movie.title,
            path: sourcePath(movie.id),
            ...decisionFace(
              ours,
              movie.title,
              search.value,
              NO_MATCH_REASON,
              posterBase
            ),
          },
        };
      }
      id = search.value[0].id;
    }
    const detail = await client.movie(apiKey, id, signal);
    if (detail.kind === 'not-found') {
      return notOnTmdb(movie);
    }
    if (detail.kind !== 'ok') {
      return { kind: 'stop', stop: detail.kind };
    }
    return { kind: 'found', detail: detail.value };
  }

  /**
   * One image streamed into a title's **Media folder** as `name`; `null` when
   * the image could not be stored. `folder` is asked only once the image has
   * arrived and the run goes on, so a **Late reserve** reserves nothing for an
   * image that never came; a folder it cannot give is an image not stored.
   */
  async function storeImage(
    current: EnrichmentRun,
    folder: () => string,
    path: string,
    name: string,
    signal: AbortSignal
  ): Promise<string | null> {
    const image = await client.image(path, signal);
    if (image.kind !== 'ok' || signal.aborted) {
      return null;
    }
    try {
      const stored = await media.storeNamed(folder(), name, image.value);
      log(current, `↓ ${name}  →  ${stored}`, 'scan');
      return stored;
    } catch {
      return null;
    }
  }

  /**
   * The **Layout fill** after a title's Sync: each file it wrote logged as
   * `↓ poster.jpg  →  <path>`, a folder it could not write as a Warning. It
   * never fails the run, whatever the disk answers.
   */
  async function fillTitle(
    current: EnrichmentRun,
    titleId: string
  ): Promise<void> {
    try {
      const outcome = await layoutFill.fill(titleId);
      for (const line of outcome.lines) log(current, line.text, line.kind);
    } catch {
      // A title folder that cannot be filled never keeps a Sync from going on.
    }
  }

  /**
   * Plan and write one Confident title: its columns, id and images. Answers
   * the **Field conflicts** the plan left for the review, and what TMDB said.
   */
  async function write(
    current: EnrichmentRun,
    movie: Movie,
    detail: TmdbMovieDetail,
    fields: readonly EnrichField[],
    signal: AbortSignal
  ): Promise<{ conflicts: FieldConflict[]; fetched: FetchedFields }> {
    const fetched = fetchedFields(detail);
    const { fill, conflicts } = planFields({
      current: currentFields(movie),
      fetched,
      fields,
      scope: current.scope,
    });

    const enrichment = movieEnrichment(detail.id, fill);
    // The film's **Media folder**, one **Late reserve** for its poster and
    // backdrop, reserved only once one of them has arrived to store.
    const movieFolder = lateReserve({ storage, media }, 'movie', movie);
    if (fill.poster) {
      const stored = await storeImage(
        current,
        movieFolder,
        fill.poster,
        'poster.jpg',
        signal
      );
      if (stored !== null) enrichment.posterPath = stored;
    }
    if (fill.backdrop) {
      const stored = await storeImage(
        current,
        movieFolder,
        fill.backdrop,
        'backdrop.jpg',
        signal
      );
      if (stored !== null) enrichment.backdropPath = stored;
    }

    // A Stop while the images streamed writes nothing more.
    if (signal.aborted) return { conflicts, fetched };
    storage.enrichMovie(movie.id, enrichment);
    return { conflicts, fetched };
  }

  /** TMDB's detail for a series: by its `tmdb_id`, else a Confident search. */
  async function lookUpSeries(
    current: EnrichmentRun,
    apiKey: string,
    series: Series,
    signal: AbortSignal
  ): Promise<
    | { kind: 'found'; detail: TmdbTvDetail }
    | { kind: 'unsettled'; reason: string; decision: Decision }
    | { kind: 'stop'; stop: Stop }
  > {
    let id = series.tmdbId;
    if (id === null) {
      const search = await searchTitled(
        apiKey,
        'tv',
        searchLadder(series.title, series.year),
        signal
      );
      if (search.kind !== 'ok') {
        return { kind: 'stop', stop: search.kind };
      }
      logFoundAs(current, search);
      const ours: TitledYear = { title: series.title, year: series.year };
      const asked: TitledYear = { title: ours.title, year: search.rung.year };
      if (!confident(asked, search.value.map(tvTitledYear))) {
        return {
          kind: 'unsettled',
          reason:
            search.value.length === 0
              ? 'no result on TMDB'
              : 'several possible matches',
          decision: {
            id: randomUUID(),
            title: series.title,
            path: sourcePath(series.id),
            ...tvDecisionFace(
              ours,
              series.title,
              search.value,
              NO_MATCH_REASON,
              posterBase
            ),
          },
        };
      }
      id = search.value[0].id;
    }
    const detail = await client.tv(apiKey, id, signal);
    if (detail.kind === 'not-found') {
      return notOnTmdb(series);
    }
    if (detail.kind !== 'ok') {
      return { kind: 'stop', stop: detail.kind };
    }
    return { kind: 'found', detail: detail.value };
  }

  /**
   * Plan and write one Confident series at show level: its columns, creator,
   * year range, id and images. Answers the **Field conflicts** the plan left
   * for the review under the run's own scope, and what TMDB said — `write`'s
   * shape, so a series with a conflict has its gaps written as a film's are.
   * Its images go into `seriesFolder`, the show's **Late reserve**.
   */
  async function writeSeries(
    current: EnrichmentRun,
    series: Series,
    seriesFolder: () => string,
    episodes: readonly Episode[],
    detail: TmdbTvDetail,
    fields: readonly EnrichField[],
    signal: AbortSignal
  ): Promise<{ conflicts: FieldConflict[]; fetched: FetchedTvFields }> {
    const fetched: FetchedTvFields = fetchedTvFields(detail);
    const { fill, conflicts } = planFields({
      current: currentSeriesFields(series),
      fetched,
      fields,
      scope: current.scope,
    });

    const enrichment = seriesEnrichment(
      detail.id,
      fill,
      series,
      fetched,
      fields
    );
    if (fill.poster) {
      const stored = await storeImage(
        current,
        seriesFolder,
        fill.poster,
        'poster.jpg',
        signal
      );
      if (stored !== null) enrichment.posterPath = stored;
    }
    if (fill.backdrop) {
      const stored = await storeImage(
        current,
        seriesFolder,
        fill.backdrop,
        'backdrop.jpg',
        signal
      );
      if (stored !== null) enrichment.backdropPath = stored;
    }

    if (signal.aborted) return { conflicts, fetched };
    storage.enrichSeries(series.id, enrichment);
    return { conflicts, fetched };
  }

  /**
   * One season's episodes on disk against TMDB's, by episode number: title and
   * air date when empty, always; the still under Poster — TMDB's, else a
   * **Frame still** off the episode's own video, taken by `takeFrameStill`,
   * the one the **Frame fill** takes too; the runtime under Runtime.
   * Never a Decision, never the watch state.
   */
  async function writeEpisodes(
    current: EnrichmentRun,
    seriesFolder: () => string,
    seasonNumber: number,
    episodes: readonly Episode[],
    season: TmdbSeason,
    fields: readonly EnrichField[],
    stillSources: ReadonlyMap<string, StillSource>,
    signal: AbortSignal
  ): Promise<void> {
    for (const episode of episodes) {
      const stem = posix.basename(
        episode.videoPath,
        posix.extname(episode.videoPath)
      );
      const theirs = season.episodes.find(
        (each) => each.episode_number === episode.number
      );

      const { enrichment, still } = planEpisode(
        episode,
        theirs,
        fields,
        stillSources.get(episode.id) ?? null
      );
      // The held **Frame still** TMDB's still replaces, once it is written.
      let replacedFrame: string | null = null;
      if (still?.kind === 'frame') {
        const taken = await takeFrameStill(
          { playback, media },
          { ...episode, season: seasonNumber },
          seriesFolder,
          signal
        );
        if (signal.aborted) return;
        const mark = STILL_MARKS.frame;
        if (taken.kind === 'stored') {
          enrichment.stillPath = taken.stored;
          enrichment.stillSource = 'frame';
          log(current, `${mark} ${taken.name}  →  ${taken.stored}`, 'scan');
        } else if (taken.kind === 'none' && taken.reason !== 'aborted') {
          // The gradient stays, but the log says why (issue #390).
          const words = taken.reason.replace('-', ' ');
          log(current, `${mark} ${stem}  no frame: ${words}`, 'scan');
        }
        // A still that cannot be stored leaves the gradient drawn.
      } else if (still?.kind === 'tmdb') {
        const picture = await tmdbStill(still.path, signal);
        if (signal.aborted) return;
        if (picture !== null) {
          const mark = STILL_MARKS.tmdb;
          const name = `${stem}.still.jpg`;
          try {
            const stored = await media.storeNamed(
              seriesFolder(),
              name,
              picture,
              seasonNumber
            );
            replacedFrame = still.replaces;
            enrichment.stillPath = stored;
            enrichment.stillSource = still.kind;
            log(current, `${mark} ${name}  →  ${stored}`, 'scan');
          } catch {
            // A still that cannot be stored leaves the gradient drawn.
          }
        }
      }

      if (signal.aborted) return;
      if (Object.keys(enrichment).length > 0) {
        storage.enrichEpisode(episode.id, enrichment);
      }
      if (replacedFrame !== null) media.removeFile(replacedFrame);
    }
  }

  /** TMDB's still as a stream, or `null` when the image did not come. */
  async function tmdbStill(
    path: string,
    signal: AbortSignal
  ): Promise<Readable | null> {
    const image = await client.image(path, signal);
    return image.kind === 'ok' ? image.value : null;
  }

  /**
   * One matched show written: at show level, then every season it has on
   * disk — never season 0 — given its **Season poster**, then its episodes
   * read and matched by episode number. One **Late reserve** serves the whole
   * pass, so a folder-less show's poster, backdrop, Season posters and Stills
   * all land in the one Media folder it reserves when the first image arrives.
   */
  async function writeShow(
    current: EnrichmentRun,
    apiKey: string,
    series: Series,
    detail: TmdbTvDetail,
    fields: readonly EnrichField[],
    signal: AbortSignal
  ): Promise<ShowWritten> {
    // A series gone mid-run reads as no seasons, as its episodes would.
    const seasons = storage.getSeriesDetail(series.id)?.seasons ?? [];
    const episodes = seasons.flatMap((season) => season.episodes);
    // The show's **Media folder**, one **Late reserve** for the whole pass:
    // its images, its Season posters and its Stills all go under it, and it is
    // reserved only once one of them has arrived to store.
    const seriesFolder = lateReserve({ storage, media }, 'series', series);
    // Each episode's **Still source**, read once for the whole show.
    const stillSources = storage.stillSourcesOf(series.id);
    const { conflicts, fetched } = await writeSeries(
      current,
      series,
      seriesFolder,
      episodes,
      detail,
      fields,
      signal
    );
    const written: ShowWritten = {
      kind: 'written',
      conflicts,
      fetched,
    };

    // A single-series run offers each season a choice of posters: its own,
    // then the show's.
    const choosing =
      current.scope === 'single' && current.seriesId === series.id;
    let showImages: TmdbPoster[] = [];
    if (choosing) {
      const asked = await client.seriesImages(apiKey, detail.id, signal);
      if (signal.aborted) return written;
      if (asked.kind === 'refused' || asked.kind === 'unreachable') {
        return { kind: 'stop', stop: asked.kind };
      }
      showImages = asked.kind === 'ok' ? asked.value : [];
    }
    const offered = new Map<number, SeasonChoice['choices']>();

    for (const season of seasons.filter((each) => each.number > 0)) {
      if (signal.aborted) return written;
      const theirs = await client.season(
        apiKey,
        detail.id,
        season.number,
        signal
      );
      if (signal.aborted) return written;
      if (theirs.kind === 'not-found') {
        // TMDB answered, and lists no such season: its episodes still go
        // through, each with no TMDB episode, so each takes a Frame still.
        log(
          current,
          `⚠ ${series.title}: TMDB has no season ${season.number}`,
          'warning'
        );
        await writeEpisodes(
          current,
          seriesFolder,
          season.number,
          season.episodes,
          { season_number: season.number, poster_path: null, episodes: [] },
          fields,
          stillSources,
          signal
        );
        continue;
      }
      if (theirs.kind !== 'ok') return { kind: 'stop', stop: theirs.kind };
      // No default poster: the season's images, in any language, instead.
      let images: TmdbPoster[] = [];
      const noDefault =
        wantsSeasonPoster(season, fields) && !theirs.value.poster_path;
      if (choosing || noDefault) {
        const asked = await client.seasonImages(
          apiKey,
          detail.id,
          season.number,
          signal
        );
        if (signal.aborted) return written;
        if (asked.kind === 'refused' || asked.kind === 'unreachable') {
          return { kind: 'stop', stop: asked.kind };
        }
        images = asked.kind === 'ok' ? asked.value : [];
      }
      if (choosing) {
        offered.set(
          season.number,
          [
            ...images.map((each) => posterChoice(each, 'season')),
            ...showImages.map((each) => posterChoice(each, 'series')),
          ].slice(0, SEASON_CHOICE_CAP)
        );
      }
      const { poster } = planSeason(
        season,
        theirs.value,
        fields,
        noDefault ? images : []
      );
      if (poster !== null) {
        const name = `${spellEpisodeTag(season.number)}-poster.jpg`;
        const stored = await storeImage(
          current,
          seriesFolder,
          poster,
          name,
          signal
        );
        if (signal.aborted) return written;
        if (stored !== null) {
          storage.setSeasonPoster(series.id, season.number, stored);
        }
      }
      await writeEpisodes(
        current,
        seriesFolder,
        season.number,
        season.episodes,
        theirs.value,
        fields,
        stillSources,
        signal
      );
    }
    if (choosing) {
      // Read afresh, so each choice carries the poster the pass left held.
      const held = storage.getSeriesDetail(series.id)?.seasons ?? [];
      current.seasons = [...offered].map(([number, choices]) => ({
        season: number,
        posterUrl: imageUrl(
          held.find((each) => each.number === number)?.posterPath ?? null
        ),
        choices,
      }));
    }
    return written;
  }

  /** One TMDB poster offered to a Season, by its path and its source. */
  function posterChoice(
    image: TmdbPoster,
    source: 'season' | 'series'
  ): SeasonChoice['choices'][number] {
    return {
      path: image.file_path,
      url: `${posterBase}${image.file_path}`,
      source,
    };
  }

  /**
   * The **Season choice** `Enrichment.chooseSeasonPoster` names: the held
   * poster replaced under a free name, in the folder the show's **Late
   * reserve** answers.
   */
  async function chooseSeasonPoster(
    season: number,
    path: string
  ): Promise<SeasonPosterOutcome> {
    const current = run;
    const seriesId = current?.seriesId;
    const held = current?.seasons?.find((each) => each.season === season);
    if (current === null || seriesId === undefined || held === undefined) {
      return { kind: 'not-found' };
    }
    if (!held.choices.some((choice) => choice.path === path)) {
      return { kind: 'not-offered' };
    }
    // A series deleted while its review is open: no run holds that season.
    const show = storage.getSeries(seriesId);
    if (show === null) return { kind: 'not-found' };
    const image = await client.image(path);
    if (image.kind !== 'ok') return { kind: 'unreachable' };
    // Never the held poster's own name: the same name is the same url, and
    // the page would go on drawing the image it already loaded.
    const previous =
      storage
        .getSeriesDetail(seriesId)
        ?.seasons.find((each) => each.number === season)?.posterPath ?? null;
    const tag = spellEpisodeTag(season);
    const free =
      previous !== null && posix.basename(previous) === `${tag}-poster.jpg`
        ? `${tag}-poster-2.jpg`
        : `${tag}-poster.jpg`;
    const folder = lateReserve({ storage, media }, 'series', show);
    let stored: string;
    try {
      stored = await media.storeNamed(folder(), free, image.value);
      storage.setSeasonPoster(seriesId, season, stored);
    } catch {
      return { kind: 'failed' };
    }
    if (previous !== null && previous !== stored) media.removeFile(previous);
    held.posterUrl = imageUrl(stored);
    return { kind: 'chosen', choice: structuredClone(held) };
  }

  /** One series through: looked up, then written as `writeShow` writes it. */
  async function syncSeries(
    current: EnrichmentRun,
    apiKey: string,
    series: Series,
    fields: readonly EnrichField[],
    signal: AbortSignal
  ): Promise<
    ShowWritten | { kind: 'unsettled'; reason: string; decision: Decision }
  > {
    const found = await lookUpSeries(current, apiKey, series, signal);
    if (found.kind !== 'found') return found;
    return writeShow(current, apiKey, series, found.detail, fields, signal);
  }

  /**
   * A `conflict` Decision on the list for a title the plan disagreed with,
   * what TMDB answered held for _Apply choices_.
   */
  function raiseConflict(
    current: EnrichmentRun,
    reference: TitleReference,
    title: Movie | Series,
    conflicts: FieldConflict[],
    fetched: FetchedFields
  ): string {
    const decision: Decision = {
      id: randomUUID(),
      title: title.title,
      reason: CONFLICT_REASON,
      path: sourcePath(title.id),
      query: title.title,
      kind: 'conflict',
      fields: conflicts,
    };
    current.decisions.push(decision);
    decided.set(decision.id, reference);
    disputed.set(decision.id, fetched);
    log(
      current,
      `⚠ ${title.title}: differs from what you filled in`,
      'warning'
    );
    return decision.id;
  }

  /** A title as the log names it: `Title (Year)`, or the title alone. */
  function named(movie: Movie | Series): string {
    return movie.year === null ? movie.title : `${movie.title} (${movie.year})`;
  }

  /** The run ends into review, and the library remembers when it synced. */
  function reachReview(current: EnrichmentRun): void {
    current.currentItem = null;
    current.phase = 'review';
    try {
      storage.setEnrichmentLastSyncedAt(new Date().toISOString());
    } catch {
      // A stamp that cannot be written never keeps a run from its review.
    }
  }

  /**
   * The run behind `start` and `fillGaps`: one title at a time, then review.
   * Answers what stopped it short, or `null`.
   */
  async function go(
    current: EnrichmentRun,
    apiKey: string,
    titles: readonly Title[],
    fieldsOf: (title: Movie | Series) => readonly EnrichField[],
    signal: AbortSignal,
    fetching?: (title: string, done: number) => void,
    unsettled?: (title: TitleReference, decision: Decision) => void
  ): Promise<Stop | null> {
    let stopped: Stop | null = null;
    const raise = (reference: TitleReference, decision: Decision): void => {
      current.decisions.push(decision);
      decided.set(decision.id, reference);
      unsettled?.(reference, decision);
    };
    for (const title of titles) {
      const fields = fieldsOf(recordOf(title));
      fetching?.(recordOf(title).title, current.done);
      if (title.kind === 'series') {
        const { series } = title;
        current.currentItem = series.title;
        let outcome: Awaited<ReturnType<typeof syncSeries>> | null;
        try {
          outcome = await syncSeries(current, apiKey, series, fields, signal);
        } catch {
          outcome = null;
        }
        if (signal.aborted) return null;
        if (outcome === null) {
          log(current, `⚠ ${series.title}: could not be saved`, 'warning');
        } else if (outcome.kind === 'stop') {
          log(current, STOP_LINES[outcome.stop], 'error');
          stopped = outcome.stop;
          break;
        } else if (outcome.kind === 'unsettled') {
          raise({ kind: 'series', id: series.id }, outcome.decision);
          log(current, `⚠ ${series.title}: ${outcome.reason}`, 'warning');
        } else if (outcome.conflicts.length > 0) {
          raiseConflict(
            current,
            { kind: 'series', id: series.id },
            series,
            outcome.conflicts,
            outcome.fetched
          );
        } else {
          current.enriched += 1;
          log(current, `✓ Matched   ${named(series)}`, 'success');
        }
        await fillTitle(current, series.id);
        if (signal.aborted) return null;
        current.done += 1;
        continue;
      }

      const { movie } = title;
      current.currentItem = movie.title;
      const found = await lookUp(current, apiKey, movie, signal);
      // A Stop dropped the run: nothing more is written or logged.
      if (signal.aborted) return null;
      if (found.kind === 'stop') {
        log(current, STOP_LINES[found.stop], 'error');
        stopped = found.stop;
        break;
      }
      if (found.kind === 'unsettled') {
        raise({ kind: 'movie', id: movie.id }, found.decision);
        log(current, `⚠ ${movie.title}: ${found.reason}`, 'warning');
      } else {
        try {
          const { conflicts, fetched } = await write(
            current,
            movie,
            found.detail,
            fields,
            signal
          );
          if (signal.aborted) return null;
          if (conflicts.length > 0) {
            raiseConflict(
              current,
              { kind: 'movie', id: movie.id },
              movie,
              conflicts,
              fetched
            );
          } else {
            current.enriched += 1;
            log(current, `✓ Matched   ${named(movie)}`, 'success');
          }
        } catch {
          if (signal.aborted) return null;
          log(current, `⚠ ${movie.title}: could not be saved`, 'warning');
        }
      }
      await fillTitle(current, movie.id);
      if (signal.aborted) return null;
      current.done += 1;
    }

    if (stopped === null) {
      log(
        current,
        `✓ Sync complete: ${current.enriched} enriched, ${current.decisions.length} need a decision.`,
        'success'
      );
    }
    reachReview(current);
    return stopped;
  }

  /**
   * The titles a start's options name, snapshotted — the films, then the
   * series; `null` for a single or picked title the library does not hold.
   */
  function titlesFor(options: StartEnrichment): Title[] | null {
    if (options.scope === 'picked') {
      const movies = (options.movieIds ?? []).map((id) => storage.getMovie(id));
      const shows = (options.seriesIds ?? []).map((id) =>
        storage.getSeries(id)
      );
      if (movies.includes(null) || shows.includes(null)) {
        return null;
      }
      return [
        ...movies.flatMap((movie): Title[] =>
          movie === null ? [] : [{ kind: 'movie', movie }]
        ),
        ...shows.flatMap((series): Title[] =>
          series === null ? [] : [{ kind: 'series', series }]
        ),
      ];
    }
    if (options.scope !== 'single') {
      return [
        ...storage
          .moviesInScope(options.scope, options.since)
          .map((movie): Title => ({ kind: 'movie', movie })),
        ...storage
          .seriesInScope(options.scope, options.since)
          .map((series): Title => ({ kind: 'series', series })),
      ];
    }
    if (options.seriesId !== undefined) {
      const series = storage.getSeries(options.seriesId);
      return series === null ? null : [{ kind: 'series', series }];
    }
    const movie =
      options.movieId === undefined ? null : storage.getMovie(options.movieId);
    return movie === null ? null : [{ kind: 'movie', movie }];
  }

  async function start(
    options: StartEnrichment
  ): Promise<StartEnrichmentOutcome> {
    if (run !== null && run.phase === 'running') {
      return { kind: 'busy' };
    }
    const apiKey = storage.tmdbKey();
    if (apiKey === null) {
      return { kind: 'no-key' };
    }
    const titles = titlesFor(options);
    if (titles === null) {
      return { kind: 'no-title' };
    }

    const { current } = begin(
      apiKey,
      titles,
      {
        scope: options.scope,
        ...(options.scope === 'single' && options.movieId !== undefined
          ? { movieId: options.movieId }
          : {}),
        ...(options.scope === 'single' && options.seriesId !== undefined
          ? { seriesId: options.seriesId }
          : {}),
      },
      options.fields,
      () => options.fields
    );
    return { kind: 'started', run: structuredClone(current) };
  }

  /** A run that has just started, held by nobody yet. */
  function freshRun(
    about: Pick<EnrichmentRun, 'scope' | 'movieId' | 'seriesId'>,
    total: number
  ): EnrichmentRun {
    return {
      id: randomUUID(),
      phase: 'running',
      ...about,
      startedAt: new Date().toISOString(),
      total,
      done: 0,
      enriched: 0,
      currentItem: null,
      log: [],
      decisions: [],
      written: { sheet: false, posters: false },
    };
  }

  /** Make a run over `titles` the Current one and set it going. */
  function begin(
    apiKey: string,
    titles: readonly Title[],
    about: Pick<EnrichmentRun, 'scope' | 'movieId' | 'seriesId'>,
    fields: readonly EnrichField[],
    fieldsOf: (title: Movie | Series) => readonly EnrichField[],
    fetching?: (title: string, done: number) => void,
    unsettled?: (title: TitleReference, decision: Decision) => void
  ): { current: EnrichmentRun; over: Promise<Stop | null> } {
    const current = freshRun(about, titles.length);
    log(current, 'Contacting api.themoviedb.org …', 'info');
    log(
      current,
      `Looking up ${titles.length} title${titles.length === 1 ? '' : 's'} by name and year.`,
      'info'
    );
    run = current;
    decided.clear();
    disputed.clear();
    runFields = fields;
    const controller = new AbortController();
    abort = controller;

    const over = go(
      current,
      apiKey,
      titles,
      fieldsOf,
      controller.signal,
      fetching,
      unsettled
    ).catch(() => {
      if (!controller.signal.aborted) reachReview(current);
      return null;
    });
    return { current, over };
  }

  async function probe(): Promise<DetailsSkipped | null> {
    const apiKey = storage.tmdbKey();
    if (apiKey === null) {
      return 'no-key';
    }
    const answer = await client.authenticate(apiKey);
    return answer === 'accepted' ? null : SKIPPED_BY[answer];
  }

  function withGaps(titles: readonly TitleReference[]): TitleReference[] {
    if (titles.length === 0) {
      return [];
    }
    const gaps = new Set(
      [
        ...storage.moviesInScope('missing'),
        ...storage.seriesInScope('missing'),
      ].map(({ id }) => id)
    );
    return titles.filter(({ id }) => gaps.has(id));
  }

  async function fillGaps(
    titles: readonly TitleReference[],
    fetching: (title: string, done: number) => void,
    unsettled: (title: TitleReference, decision: Decision) => void
  ): Promise<DetailsSkipped | null> {
    const apiKey = storage.tmdbKey();
    if (apiKey === null) {
      return 'no-key';
    }
    const held = titles.flatMap((reference) => titleOf(reference) ?? []);
    const { current, over } = begin(
      apiKey,
      held,
      // Its plan fills what is empty and disagrees with nothing.
      { scope: 'missing' },
      ENRICH_FIELDS,
      gapFields,
      fetching,
      unsettled
    );
    const stop = await over;
    // Nobody reviews it, so nothing of it is kept.
    if (run === current) drop();
    return stop === null ? null : SKIPPED_BY[stop];
  }

  function current(): EnrichmentRun | null {
    return run === null ? null : structuredClone(run);
  }

  function cancel(): void {
    drop();
    abortPicks.abort();
    abortPicks = new AbortController();
  }

  /** The run gone, its request in flight aborted. */
  function drop(): void {
    abort?.abort();
    abort = null;
    run = null;
    decided.clear();
    disputed.clear();
  }

  /** The Current run's Decision `id` and the title it is about, or `null`. */
  function held(
    id: string
  ): { current: EnrichmentRun; decision: Decision; title: Title } | null {
    const current = run;
    const reference = decided.get(id);
    const decision = current?.decisions.find((each) => each.id === id);
    if (current === null || reference === undefined || decision === undefined) {
      return null;
    }
    const title = titleOf(reference);
    return title === null ? null : { current, decision, title };
  }

  /** The title a reference names, read afresh; `null` once it is gone. */
  function titleOf(reference: TitleReference): Title | null {
    if (reference.kind === 'series') {
      const series = storage.getSeries(reference.id);
      return series === null ? null : { kind: 'series', series };
    }
    const movie = storage.getMovie(reference.id);
    return movie === null ? null : { kind: 'movie', movie };
  }

  /** The record a title holds, a film or a show. */
  function recordOf(title: Title): Movie | Series {
    return title.kind === 'movie' ? title.movie : title.series;
  }

  /** The Decision off the list, and its movie forgotten. */
  function settle(current: EnrichmentRun, id: string): void {
    current.decisions = current.decisions.filter((each) => each.id !== id);
    decided.delete(id);
    disputed.delete(id);
  }

  /** TMDB asked for `query` as typed, for a title: the face of its answer. */
  async function askFor(
    apiKey: string,
    title: Title,
    query: string
  ): Promise<{ kind: 'ok'; face: DecisionFace } | { kind: Stop }> {
    const record = recordOf(title);
    const ours: TitledYear = { title: record.title, year: record.year };
    const typed = query.trim();
    const rungs = searchLadder(typed, null);
    const missing = noMatchFor(typed);
    if (title.kind === 'series') {
      const answer = await searchTitled(apiKey, 'tv', rungs);
      if (answer.kind !== 'ok') return { kind: answer.kind };
      return {
        kind: 'ok',
        face: tvDecisionFace(ours, typed, answer.value, missing, posterBase),
      };
    }
    const answer = await searchTitled(apiKey, 'movie', rungs);
    if (answer.kind !== 'ok') return { kind: answer.kind };
    return {
      kind: 'ok',
      face: decisionFace(ours, typed, answer.value, missing, posterBase),
    };
  }

  async function search(id: string, query: string): Promise<SearchOutcome> {
    const found = held(id);
    const apiKey = storage.tmdbKey();
    if (found === null) return { kind: 'not-found' };
    if (apiKey === null) return { kind: 'refused' };
    const { current, decision, title } = found;
    const answer = await askFor(apiKey, title, query);
    if (answer.kind !== 'ok') return answer;
    const next: Decision = {
      id: decision.id,
      title: decision.title,
      path: decision.path,
      ...answer.face,
    };
    // A Skip or a new run while TMDB answered leaves nothing to put back.
    if (run !== current || !decided.has(id)) return { kind: 'not-found' };
    current.decisions = current.decisions.map((each) =>
      each.id === id ? next : each
    );
    return { kind: 'ok', decision: structuredClone(next) };
  }

  async function searchTitle(
    reference: TitleReference,
    query: string
  ): Promise<TitleSearchOutcome> {
    const title = titleOf(reference);
    const apiKey = storage.tmdbKey();
    if (title === null) return { kind: 'not-found' };
    if (apiKey === null) return { kind: 'refused' };
    const answer = await askFor(apiKey, title, query);
    // Deleted while TMDB answered.
    return titleOf(reference) === null ? { kind: 'not-found' } : answer;
  }

  /**
   * TMDB's detail for the match picked, written onto the title, which takes
   * TMDB's name when `fixesTitle`. `stillWanted` is asked once TMDB has
   * answered, before anything is written.
   */
  async function writePicked(
    current: EnrichmentRun,
    apiKey: string,
    title: Title,
    tmdbId: number,
    fields: readonly EnrichField[],
    fixesTitle: boolean,
    signal: AbortSignal,
    stillWanted: () => boolean
  ): Promise<TitlePickOutcome> {
    if (title.kind === 'series') {
      const { series } = title;
      const detail = await client.tv(apiKey, tmdbId, signal);
      if (detail.kind === 'not-found') return { kind: 'not-on-tmdb' };
      if (detail.kind !== 'ok') return { kind: detail.kind };
      if (!stillWanted()) return { kind: 'not-found' };
      const written = await writeShow(
        current,
        apiKey,
        series,
        detail.value,
        fields,
        signal
      );
      if (signal.aborted) return { kind: 'not-found' };
      // Written beside the show's columns, whatever its seasons came to.
      if (fixesTitle) {
        storage.enrichSeries(
          series.id,
          titleFix(series, detail.value.name, detail.value.first_air_date)
        );
      }
      if (written.kind === 'stop') return { kind: written.stop };
    } else {
      const { movie } = title;
      const detail = await client.movie(apiKey, tmdbId, signal);
      if (detail.kind === 'not-found') return { kind: 'not-on-tmdb' };
      if (detail.kind !== 'ok') return { kind: detail.kind };
      if (!stillWanted()) return { kind: 'not-found' };
      await write(current, movie, detail.value, fields, signal);
      if (signal.aborted) return { kind: 'not-found' };
      if (fixesTitle) {
        storage.enrichMovie(
          movie.id,
          titleFix(movie, detail.value.title, detail.value.release_date)
        );
      }
    }
    return { kind: 'picked' };
  }

  async function pickForTitle(
    reference: TitleReference,
    tmdbId: number
  ): Promise<TitlePickOutcome> {
    const title = titleOf(reference);
    const apiKey = storage.tmdbKey();
    if (title === null) return { kind: 'not-found' };
    if (apiKey === null) return { kind: 'refused' };
    const { signal } = abortPicks;
    return writePicked(
      // A run of its own that nobody holds: the scope is all that is read.
      freshRun({ scope: 'missing' }, 1),
      apiKey,
      title,
      tmdbId,
      gapFields(recordOf(title)),
      true,
      signal,
      () => !signal.aborted && titleOf(reference) !== null
    );
  }

  async function pick(id: string, tmdbId: number): Promise<PickOutcome> {
    const found = held(id);
    const apiKey = storage.tmdbKey();
    if (found === null) return { kind: 'not-found' };
    if (apiKey === null) return { kind: 'refused' };
    const { current, decision, title } = found;
    const outcome = await writePicked(
      current,
      apiKey,
      title,
      tmdbId,
      runFields,
      // The Title fix: a pick from a missing or ambiguous row names the title.
      decision.kind !== 'conflict',
      abort?.signal ?? new AbortController().signal,
      () => run === current && decided.has(id)
    );
    if (outcome.kind === 'not-on-tmdb') return { kind: 'not-found' };
    if (outcome.kind !== 'picked') return outcome;
    settle(current, id);
    current.enriched += 1;
    log(current, `✓ Matched   ${named(recordOf(title))}`, 'success');
    return { kind: 'picked' };
  }

  /**
   * The **Title fix**: TMDB's title as the title, and its year only when ours
   * is blank — a year we hold is kept.
   */
  function titleFix(
    ours: Movie | Series,
    theirTitle: string,
    theirDate: string
  ): { title: string; year?: number } {
    const year = releaseYear(theirDate);
    return ours.year === null && year !== null
      ? { title: theirTitle, year }
      : { title: theirTitle };
  }

  async function apply(
    id: string,
    choices: ConflictChoices
  ): Promise<ApplyOutcome> {
    const found = held(id);
    const fetched = disputed.get(id);
    if (
      found === null ||
      found.decision.kind !== 'conflict' ||
      fetched === undefined
    ) {
      return { kind: 'not-found' };
    }
    const { current, decision, title } = found;
    if (title.kind === 'series') {
      storage.enrichSeries(
        title.series.id,
        chosenSeriesEnrichment(decision.fields, choices, fetched)
      );
    } else {
      storage.enrichMovie(
        title.movie.id,
        chosenEnrichment(decision.fields, choices, fetched)
      );
    }
    settle(current, id);
    current.enriched += 1;
    log(current, `✓ Matched   ${named(recordOf(title))}`, 'success');
    return { kind: 'applied' };
  }

  function dismiss(id: string): boolean {
    const current = run;
    if (current === null || !current.decisions.some((each) => each.id === id)) {
      return false;
    }
    settle(current, id);
    return true;
  }

  /**
   * Where a title came from — its Library folder joined to its Source folder,
   * drawn with the trailing separator — or `null` when it has no folder.
   */
  function sourcePath(id: string): string | null {
    const path = storage.sourcePath(id);
    return path === null ? null : `${path}${sep}`;
  }

  async function summary(since?: string): Promise<EnrichmentSummary> {
    const online = await client.reachable();
    return {
      ...storage.enrichmentCounts(since),
      lastSyncedAt: storage.enrichmentLastSyncedAt(),
      keySet: storage.tmdbKey() !== null,
      online,
      libraryFolders: (await reachableFolders(storage)).map(
        (folder) => folder.path
      ),
    };
  }

  return {
    key,
    saveKey,
    start,
    probe,
    withGaps,
    fillGaps,
    searchTitle,
    pickForTitle,
    current,
    cancel,
    summary,
    search,
    pick,
    apply,
    dismiss,
    chooseSeasonPoster,
  };
}
