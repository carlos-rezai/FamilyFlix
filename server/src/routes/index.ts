import { homedir } from 'node:os';
import { basename, resolve } from 'node:path';
import { pipeline } from 'node:stream';

import type {
  Enrichment,
  SaveKeyOutcome,
  SeasonPosterOutcome,
  StartEnrichmentOutcome,
} from '../enrichment/createEnrichment/createEnrichment';
import type { FrameFill } from '../enrichment/createFrameFill/createFrameFill';
import express, {
  type NextFunction,
  type Request,
  type Response,
  type Router,
} from 'express';

import type { LibraryStorage, SeriesUpdate } from '../library';
import { clashSentence } from '../library/folders/folderOverlap/folderOverlap';
import { yearSpan } from '../library/series/yearSpan/yearSpan';
import { episodeVideos } from '../library/leftOut/titleVideos/titleVideos';
import {
  admitFolder,
  type FolderRefusal,
} from '../import-export/admitFolder/admitFolder';
import {
  ImportBusyError,
  ImportPathError,
  ImportStartError,
  ProblemNotFoundError,
  ResolveRefusedError,
  type Importer,
  type ResolveFile,
  type ResolveForm,
  type ReviewOutcome,
} from '../import-export/createImporter/createImporter';
import {
  copyFoundEpisodes,
  type CopiedEpisode,
} from '../import-export/copyFoundEpisodes/copyFoundEpisodes';
import {
  copyFoundArt,
  NO_COPIED_ART,
  type CopiedArt,
  type FoundArt,
} from '../import-export/copyFoundArt/copyFoundArt';
import type { LayoutFill } from '../import-export/createLayoutFill/createLayoutFill';
import { SyncRunningError, type Sync } from '../sync/createSync/createSync';
import type { Relocate } from '../import-export/createRelocate/createRelocate';
import { exportSummary } from '../import-export/exportSummary/exportSummary';
import {
  placeFilmFolder,
  type FilmSource,
} from '../import-export/placeFilmFolder/placeFilmFolder';
import { listedFolderOf } from '../import-export/listedFolderOf/listedFolderOf';
import { foldersToScan } from '../import-export/foldersToScan/foldersToScan';
import { leftOutEntries } from '../import-export/leftOutEntries/leftOutEntries';
import {
  placeFoundVideo,
  placeFoundVideos,
} from '../import-export/placeFoundVideo/placeFoundVideo';
import { placeShowFolder } from '../import-export/placeShowFolder/placeShowFolder';
import { foundPathRefusal } from './foundPathRefusal/foundPathRefusal';
import { heldVideoRefusal } from './heldVideoRefusal/heldVideoRefusal';
import type { ShowFolderRefusal } from '../import-export/readShowFolder/readShowFolder';
import {
  writeExport,
  type ExportRefusal,
} from '../import-export/writeExport/writeExport';
import { exportContent } from '../import-export/exportContent/exportContent';
import type { Media } from '../media/createMedia/createMedia';
import { libraryTree } from '../media/libraryTree/libraryTree';
import { clearPickedDetails } from '../media/clearPickedDetails/clearPickedDetails';
import { deletePickedTitles } from '../media/deletePickedTitles/deletePickedTitles';
import { deleteTitle } from '../media/deleteTitle/deleteTitle';
import { titleFiles } from '../media/titleFiles/titleFiles';
import { readableFolder } from '../media/readableFolder/readableFolder';
import { spaceUsed } from '../media/spaceUsed/spaceUsed';
import { componentBinary } from '../playback/componentBinary/componentBinary';
import type {
  InstallRefusal,
  RemoveRefusal,
} from '../playback/componentSlot/componentSlot';
import type { ClipSweep } from '../playback/createClipSweep/createClipSweep';
import type { Playback } from '../playback/createPlayback/createPlayback';
import { derivedVideoFacts } from '../playback/derivedVideoFacts/derivedVideoFacts';
import { genreChain } from '@/utils/genreChain/genreChain';
import { isLiveRun } from '@/utils/isLiveRun/isLiveRun';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { opensSeriesResolve } from '@/utils/movieFormPath/movieFormPath';
import { exportBody } from './exportBody/exportBody';
import { pickBody } from './pickBody/pickBody';
import { playlistBody } from './playlistBody/playlistBody';
import { playlistCursorBody } from './playlistCursorBody/playlistCursorBody';
import { playlistItemsBody } from './playlistItemsBody/playlistItemsBody';
import { playlistNameBody } from './playlistNameBody/playlistNameBody';
import { wholePlaylistBody } from './wholePlaylistBody/wholePlaylistBody';
import { isRatingValue, MAX_RATING } from './isRatingValue/isRatingValue';
import {
  collectUploads,
  readMovieFields,
  subtitleRows,
} from './movieFormBody/movieFormBody';
import { onlyField } from './onlyField/onlyField';
import { optionalYear } from './optionalYear/optionalYear';
import { readBody, type OnFilePart } from './readBody/readBody';
import {
  collectEpisodeUploads,
  readSeasonPosters,
  readSeriesEditFields,
  readSeriesFields,
  readFoundSeasonPosters,
  seasonPosterEdits,
  seasonPosterNamer,
  stillNamer,
} from './seriesFormBody/seriesFormBody';
import {
  conflictChoicesBody,
  decisionIdsBody,
  seasonPosterBody,
  startEnrichmentBody,
} from './enrichmentBody/enrichmentBody';
import {
  folderScanBody,
  importModeOf,
  importStartBody,
  pickFolderBody,
  problemIdsBody,
  sheetChoicesBody,
} from './importBody/importBody';
import { watchMarksBody } from './watchMarksBody/watchMarksBody';
import {
  watchStateBody,
  watchStatesBody,
} from './watchStatesBody/watchStatesBody';
import {
  DEFAULT_MOVIE_SORT,
  LIBRARY_TABS,
  MOVIE_SORTS,
  ROW_VIEWS,
  type DeleteFacts,
  type EpisodeRead,
  type ExportField,
  type ExportResult,
  type GenreListPayload,
  type GenrePoolPayload,
  type GenreQuery,
  type LibraryFolderView,
  type LibraryQuery,
  type RatingBand,
  type LibraryTab,
  type RowView,
  type Movie,
  type MovieSort,
  type NewEpisode,
  type NewSubtitle,
  type PlaylistItemsAnswer,
  type Series,
  type SeriesDetail,
  type MovieGridPayload,
  type SeriesHomePayload,
  type SeriesRowsPayload,
  type Settings,
  type StorageReport,
  type StoredVideo,
  type Subtitle,
} from '@/types';

/** The two kinds of thing the player plays — each a path segment, `/<kind>s`. */
type PlayableKind = 'movie' | 'episode';

/**
 * What a playback route needs of a row, and all it needs: its **StoredVideo**
 * and its **Subtitle** rows. A movie and an episode are both one, which is how
 * the episode routes share the movie routes' handlers — and how `playback/`
 * never learns there are episodes.
 */
interface PlayableRow extends StoredVideo {
  subtitles: Subtitle[];
}

/** Look a row up by id, or answer its JSON 404 and `null` — `movieOr404`'s shape. */
type PlayableOr404 = (id: string, res: Response) => PlayableRow | null;

/**
 * One kind of **Playable** as the per-kind routes mount it: its path segment,
 * its lookup, and the two watch writes over its own table.
 */
interface PlayableRoutes {
  kind: PlayableKind;
  or404: PlayableOr404;
  setResumePosition(id: string, seconds: number): void;
  setWatched(id: string, value: boolean): void;
}

/**
 * What every single-signal write does once its body has been read and found
 * valid: look the movie up, 404 if it is gone, mutate, and echo `{ value }`
 * back.
 *
 * The 404-before-write check is the reason this exists. It is a correctness
 * rule — never write to a movie that is no longer there — and it was upheld by
 * three routes having remembered to paste the same four lines. That is the
 * class of duplication where the fourth author forgets and the bug is silent.
 * The echo matters as much: it is what lets an optimistic control reconcile
 * against what persisted rather than against what it assumed, and a route that
 * quietly stopped echoing would leave the screen believing itself.
 *
 * **Validation is not in here**, deliberately. What a valid body is stays with
 * each route, because the three genuinely disagree — two accept exactly a
 * boolean, and the rating accepts an allow-list with two distinct rejection
 * messages, one of which guards a write that erases data. A caller reaches this
 * function holding a value it has already vouched for, which is why `value` is
 * typed rather than `unknown`.
 *
 * It stays local to this file, like `isMovieSort` above. Extracting it was
 * considered and declined on the one-folder-per-unit rule's own trigger: that
 * rule is about companion files, and this has none — it is covered through the
 * router by `routes.test.ts`, which is where a route helper's behaviour is
 * observable in the first place. Nor did it leave this file thinner; the three
 * routes it drained are shorter, and the rule it holds is written down once
 * instead of pasted three times, which was the point rather than the volume.
 */
/** A drop missing one of its two halves — the route's own check, and the slot's. */
const MISSING_HALF = 'ffmpeg and ffprobe go together. Add both.';

/** A part that is neither half, or a second of one that already arrived. */
const STRAY_PART = 'Only ffmpeg and ffprobe can be added.';

/** The `409` of a **Playlist** name in use, which the name dialog says. */
const NAME_TAKEN = 'You already have a playlist called that.';

/**
 * What the **Component slot** refused a drop for, as a status and a sentence.
 *
 * The slot names a reason and this names the answer — which is the whole of
 * what keeps errno out of the HTTP layer. `incomplete` says what the
 * missing-half case says, because it *is* that case seen from the other side.
 * `failed` is the swap stopped by something that is neither the lock nor the
 * pair; there is nothing for the maintainer to do about it and nothing true to
 * say beyond that it did not happen, which is what a 500 already means.
 */
const REFUSALS: Record<InstallRefusal, { status: number; error: string }> = {
  incomplete: { status: 400, error: MISSING_HALF },
  'not-a-component': {
    status: 422,
    error: "That isn't a working ffmpeg build.",
  },
  'in-use': {
    status: 409,
    error:
      "The playback component is in use. Stop the film that's playing and try again.",
  },
  failed: {
    status: 500,
    error: 'The playback component could not be replaced.',
  },
};

/**
 * What the **Component slot** refused a remove for, read the same way.
 *
 * `nothing-uploaded` is a `404` because it is a fact about ownership rather
 * than an error: the **Default component** is the installer's, not the
 * maintainer's to take away, and the row that offers no ✕ and this refusal
 * say the same thing. `in-use` is the install's sentence exactly — one
 * condition, one set of words, because it is the same lock.
 */
const REMOVE_REFUSALS: Record<
  RemoveRefusal,
  { status: number; error: string }
> = {
  'nothing-uploaded': {
    status: 404,
    error: 'The default playback component is not removable.',
  },
  'in-use': REFUSALS['in-use'],
  failed: {
    status: 500,
    error: 'The playback component could not be removed.',
  },
};

function writeSignal<V>(
  storage: LibraryStorage,
  req: Request<{ id: string }>,
  res: Response,
  value: V,
  mutate: (id: string, value: V) => void
): void {
  const { id } = req.params;
  if (!storage.getMovie(id)) {
    res.status(404).json({ error: `Unknown movie: ${id}` });
    return;
  }

  mutate(id, value);
  res.json({ value });
}

/**
 * What every read of one movie does first: look it up, and 404 if it is gone.
 *
 * `writeSignal`'s counterpart, and it exists for the same reason at one more
 * call site. "A movie that is not there is a JSON 404 carrying
 * `Unknown movie: <id>`, never Express's HTML page" is a rule the client
 * depends on — it reads that body to tell "this movie is gone" from "the
 * request went wrong", which is what makes the detail page's `not-found` state
 * and the player's missing-film notice reachable at all — and it was upheld by
 * five routes having remembered to paste the same four lines.
 *
 * It answers the movie, or `null` **having already sent the 404**. A caller
 * that gets `null` has nothing left to do but return, which is the shape that
 * makes the rule impossible to half-apply.
 *
 * It stays local to this file on `writeSignal`'s own recorded argument: the
 * one-folder-per-unit trigger is companion files, and this has none — its
 * behaviour is observable only through the router, which is where
 * `routes.test.ts` already asserts it.
 */
function movieOr404(
  storage: LibraryStorage,
  id: string,
  res: Response
): Movie | null {
  const movie = storage.getMovie(id);
  if (!movie) {
    res.status(404).json({ error: `Unknown movie: ${id}` });
    return null;
  }
  return movie;
}

/**
 * {@link movieOr404} for a **Series**: the series, or `null` having already
 * sent the JSON 404 carrying `Unknown series: <id>`. A movie's id is not a
 * series. Local to this file on {@link movieOr404}'s recorded argument.
 */
function seriesOr404(
  storage: LibraryStorage,
  id: string,
  res: Response
): Series | null {
  const series = storage.getSeries(id);
  if (!series) {
    res.status(404).json({ error: `Unknown series: ${id}` });
    return null;
  }
  return series;
}

/**
 * {@link movieOr404} for an **Episode**: the player's read of it, or `null`
 * having already sent the JSON 404 carrying `Unknown episode: <id>`. A movie's
 * id is not an episode. The sentence is written here once, so every episode
 * route refuses in the same words.
 */
function episodeOr404(
  storage: LibraryStorage,
  id: string,
  res: Response
): EpisodeRead | null {
  const read = storage.getEpisodeRead(id);
  if (!read) {
    res.status(404).json({ error: `Unknown episode: ${id}` });
    return null;
  }
  return read;
}

/**
 * The one answer for a movie whose row is there and whose file is not.
 *
 * Its own function because three call sites send it and one of them —
 * `sendFile`'s failure callback on the direct path — cannot go through
 * {@link videoFileOrRefusal}: by then the file *did* resolve and the read failed
 * afterwards. The status and the sentence are the same either way, and the
 * client tells "gone" from "went wrong" by reading that body, so the two ways
 * of having nothing to send must not drift into two different sentences.
 */
function noVideoFile(res: Response, kind: PlayableKind, id: string): void {
  res.status(404).json({ error: `No video file for ${kind}: ${id}` });
}

/**
 * The `409` for a **Library folder** a **Linked video** plays from — one
 * sentence, its count in the singular at one. The remove answers the count;
 * this is the one place it is worded.
 */
function inUseSentence(titles: number): string {
  return titles === 1
    ? '1 title plays from this folder. Delete it first, then remove the folder.'
    : `${titles} titles play from this folder. Delete them first, then remove the folder.`;
}

/**
 * The one answer for a row whose **Linked video**'s **Library folder** is
 * listed but out of reach — unplugged, offline — beside {@link noVideoFile}:
 * a `503`, so the player can tell a folder that may come back from a file
 * that is gone.
 */
function unreachableVideo(res: Response, id: string): void {
  res
    .status(503)
    .json({ error: `The video's Library folder is out of reach: ${id}` });
}

/**
 * What every read of a row's *bytes* does after {@link movieOr404}: resolve
 * its **StoredVideo** to a file through `Playback.videoFile`, or refuse.
 *
 * Three answers: the file; `missing` — no such file, a path that escaped its
 * root, or a folder the library does not list, deliberately one answer, the
 * `404` of {@link noVideoFile}; and `unreachable` — a listed folder that does
 * not read, the `503` of {@link unreachableVideo}.
 *
 * Answers the file, or `null` having already sent the refusal, which is
 * {@link movieOr404}'s shape for the same reason.
 */
function videoFileOrRefusal(
  playback: Playback,
  video: StoredVideo,
  kind: PlayableKind,
  id: string,
  res: Response
): string | null {
  const found = playback.videoFile(video);
  if (found.kind === 'unreachable') {
    unreachableVideo(res, id);
    return null;
  }
  if (found.kind === 'missing') {
    noVideoFile(res, kind, id);
    return null;
  }
  return found.file;
}

/**
 * The **genre query** a genre screen's request carries, `?q=`, `?sort=`,
 * `?second=` and `?third=`: `q` translated to the domain's `search`, an empty
 * one no filter at all, as an empty `second` or `third` is no pick, and a
 * third without a second is dropped. A sort this API does not know answers
 * the 400 here and yields `null`.
 */
function genreQueryOr400(
  params: Request['query'],
  res: Response
): GenreQuery | null {
  const sortParam = queryString(params.sort);
  const sort = parseSort(sortParam);
  if (sort === null) {
    res.status(400).json({ error: `Unknown sort: ${sortParam}` });
    return null;
  }

  const query: GenreQuery = { sort };

  const search = parseSearch(queryString(params.q));
  if (search !== undefined) {
    query.search = search;
  }
  return { ...query, ...genrePicksOf(params) };
}

/**
 * The **Then pills**' picks a request carries, `?second=` and `?third=`: an
 * empty one is no pick, and a third without a second is dropped, because the
 * chain cannot skip a rank. The genre query and the `next` routes both read
 * them here.
 */
function genrePicksOf(
  params: Request['query']
): Pick<GenreQuery, 'second' | 'third'> {
  const second = queryString(params.second);
  if (second === undefined || second === '') {
    return {};
  }
  const third = queryString(params.third);
  return third === undefined || third === '' ? { second } : { second, third };
}

/**
 * The first value of a query parameter, or `undefined` when it is absent.
 * Express parses `?genre=a&genre=b` into an array and nested keys into objects;
 * this route layer only ever means the simple scalar case.
 */
function queryString(value: unknown): string | undefined {
  if (typeof value === 'string') {
    return value;
  }
  if (Array.isArray(value) && typeof value[0] === 'string') {
    return value[0];
  }
  return undefined;
}

/**
 * Whether a query parameter names a sort this API accepts, and whether a body
 * names one of the **Library tabs** or a **Row view**.
 *
 * Each list is the shared one, so a value the repository can store can never
 * be one this layer rejects. The guards themselves stay local rather than
 * importing `src/utils/isMovieSort` and `src/utils/isLibraryTab`: the server
 * build includes the shared types and nothing else of the frontend, and
 * widening it to share one `.includes()` would couple both build targets for
 * less than it costs. The vocabulary was the duplication that mattered.
 */
function isMovieSort(value: string): value is MovieSort {
  return (MOVIE_SORTS as readonly string[]).includes(value);
}

function isLibraryTab(value: unknown): value is LibraryTab {
  return (
    typeof value === 'string' &&
    (LIBRARY_TABS as readonly string[]).includes(value)
  );
}

function isRowView(value: unknown): value is RowView {
  return (
    typeof value === 'string' &&
    (ROW_VIEWS as readonly string[]).includes(value)
  );
}

/**
 * The order a request is asking for, read the one way every browse endpoint
 * reads it: absent or empty is the library's own default order — a control at
 * its default writes no parameter, and a cleared one is not a request for
 * nothing — while a sort this API does not know is a bad request rather than a
 * silent fallback, since a URL naming an order it will not get is a lie the
 * screen would go on to tell.
 *
 * `null` is the signal to answer 400. The caller still holds the parameter, so
 * the message can quote what was actually asked for.
 */
function parseSort(value: string | undefined): MovieSort | null {
  if (value === undefined || value === '') {
    return DEFAULT_MOVIE_SORT;
  }
  return isMovieSort(value) ? value : null;
}

/**
 * The search term a request is asking for. `q` is the wire name and `search` is
 * the domain's, and this boundary is the only place the two are translated —
 * which is why the parameter is read here rather than passed through.
 *
 * An empty value is no search at all rather than a filter for the empty string:
 * a cleared box is the plain screen again, not a screen narrowed to everything
 * containing nothing.
 */
function parseSearch(value: string | undefined): string | undefined {
  return value === undefined || value === '' ? undefined : value;
}

/** One end of a band: a finite number on the 0–10 scale, else `null`. */
function bandEnd(value: string): number | null {
  if (value.trim() === '') {
    return null;
  }
  const end = Number(value);
  return Number.isFinite(end) && end >= 0 && end <= MAX_RATING ? end : null;
}

/**
 * A `?rating=` value read as a **Rating band**: `from` alone (the top band's
 * shape) or `from-below`, both in **Points** on the 0–10 scale with `from`
 * under `below`; `null` for anything else, which the caller answers with a
 * `400`. The chips the dropdown offers are that control's vocabulary, not
 * this endpoint's: `/home`, `/series` and the rows routes stay a general API
 * over the whole scale. The server never reads the _Half-star rating filter_.
 */
function parseRatingBand(value: string): RatingBand | null {
  const parts = value.split('-');
  if (parts.length === 1) {
    const from = bandEnd(value);
    return from === null ? null : { from };
  }
  if (parts.length !== 2) {
    return null;
  }
  const from = bandEnd(parts[0]);
  const below = bandEnd(parts[1]);
  if (from === null || below === null || from >= below) {
    return null;
  }
  return { from, below };
}

/**
 * The **Library query** a request carries — `q`, `rating`, `sort` — read
 * once for every screen that takes it, `/home` and `/series` alike; or `null`
 * once a 400 has been answered for an unknown sort or an unreadable band. An
 * empty value is no parameter at all, and a bare `0` is no band.
 * Anything else is left unread. A held `?quality=` or `?genre=`, from a build
 * that filtered the home by quality or by genre, is read past and narrows
 * nothing.
 */
function libraryQueryOr400(req: Request, res: Response): LibraryQuery | null {
  const sortParam = queryString(req.query.sort);
  const sort = parseSort(sortParam);
  if (sort === null) {
    res.status(400).json({ error: `Unknown sort: ${sortParam}` });
    return null;
  }

  const query: LibraryQuery = { sort };

  const search = parseSearch(queryString(req.query.q));
  if (search !== undefined) {
    query.search = search;
  }

  const ratingParam = queryString(req.query.rating);
  if (ratingParam !== undefined && ratingParam !== '') {
    const band = parseRatingBand(ratingParam);
    if (band === null) {
      res.status(400).json({ error: `Invalid rating: ${ratingParam}` });
      return null;
    }
    // A bare `0` is All ratings, not the top-band shape from nought up, which
    // would drop every Unrated title.
    if (band.below !== undefined || band.from > 0) {
      query.ratingBand = band;
    }
  }

  return query;
}

/**
 * The **Stream offset** a stream URL carries, in seconds — nought for a URL
 * with no `?t=` on it at all, and `null` for a `t` that is not a position.
 *
 * A fraction is a position: the **Scrubber** hands the film's own length back
 * when the knob is dragged to the far end, and that length is a fraction of a
 * second on most files.
 */
function streamOffset(value: unknown): number | null {
  if (value === undefined) {
    return 0;
  }
  const raw = queryString(value);
  if (raw === undefined || raw.trim() === '') {
    return null;
  }
  const seconds = Number(raw);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null;
}

/**
 * The **Audio track index** a stream URL carries — 0 for a URL with no `?a=`,
 * and `null` for an `a` that is not a non-negative integer.
 */
function audioTrackQuery(value: unknown): number | null {
  if (value === undefined) {
    return 0;
  }
  const raw = queryString(value);
  if (raw === undefined || !/^\d+$/.test(raw)) {
    return null;
  }
  const index = Number(raw);
  return Number.isSafeInteger(index) ? index : null;
}

/**
 * A Resolve's slot, film or series: bytes this request stored, or a
 * non-empty path, which there is a **Found file** under a Library folder
 * rather than a file the library holds. Silence is an empty slot.
 */
function resolveFileOf(
  stored: string | undefined,
  path: string | undefined
): ResolveFile | null {
  if (stored !== undefined) {
    return { stored };
  }
  return path === undefined || path === '' ? null : { found: path };
}

/**
 * An add's found **Poster** and **Backdrop**, either kind: the first one's
 * refusal as `foundPathRefusal` words it, or `null` to take them both.
 */
function foundArtRefusal(art: FoundArt): string | null {
  for (const path of [art.poster, art.backdrop]) {
    const refused = path === null ? null : foundPathRefusal(path, 'image');
    if (refused !== null) {
      return refused;
    }
  }
  return null;
}

/** What each refused TMDB key answers with. */
const KEY_REFUSALS: Record<
  Exclude<SaveKeyOutcome['kind'], 'saved'>,
  { status: number; error: string }
> = {
  empty: { status: 400, error: 'Body must be { key: string }, not empty' },
  refused: { status: 422, error: "TMDB didn't accept that key" },
  unreachable: { status: 503, error: "Couldn't reach TMDB" },
};

/** A Sync's start refusals, each to its status. */
const START_REFUSALS: Record<
  Exclude<StartEnrichmentOutcome['kind'], 'started'>,
  { status: number; error: string }
> = {
  busy: { status: 409, error: 'A sync is already running' },
  'no-key': { status: 412, error: 'Add your TMDB key first' },
  'no-title': { status: 400, error: 'No such title' },
};

/** How a refused **Season choice** reads on the wire. */
const SEASON_POSTER_REFUSALS: Readonly<
  Record<
    Exclude<SeasonPosterOutcome['kind'], 'chosen'>,
    { status: number; error: string }
  >
> = {
  'not-offered': {
    status: 400,
    error: 'That poster is not one this season was offered.',
  },
  'not-found': { status: 404, error: 'No sync holds that season.' },
  unreachable: { status: 503, error: 'Couldn’t reach TMDB.' },
  failed: { status: 500, error: 'The poster could not be saved.' },
};

/** Why a review search or pick answered nothing, as a status. */
const DECISION_REFUSALS: Record<
  'not-found' | 'refused' | 'unreachable',
  { status: number; error: string }
> = {
  'not-found': { status: 404, error: 'No such decision' },
  refused: { status: 422, error: 'TMDB refused the key' },
  unreachable: { status: 503, error: 'TMDB could not be reached' },
};

/**
 * Why a press on a TMDB match of the **Last sync** was refused, as a status; a
 * Problem not there, or whose title is gone, is `noSuchProblem`'s `404`.
 */
const MATCH_REFUSALS: Record<
  'refused' | 'unreachable' | 'not-on-tmdb',
  { status: number; error: string }
> = {
  refused: DECISION_REFUSALS.refused,
  unreachable: DECISION_REFUSALS.unreachable,
  'not-on-tmdb': { status: 422, error: 'TMDB no longer has that title' },
};

/**
 * The sentence every review-row route answers its `404` with — Skip, _Apply
 * choices_, the Folder picker, _Import as_, the **Problem detail** and both
 * resolves: the id it was asked for.
 */
const noSuchProblem = (id: string): string => `No such problem: ${id}`;

/**
 * Answer a press a live run refuses, one that went live as a Resolve's files
 * were still arriving among them; `false` for any other error.
 */
function refuseRunning(error: unknown, res: Response): boolean {
  if (!(error instanceof SyncRunningError)) {
    return false;
  }
  res.status(409).json({ error: error.message });
  return true;
}

/** What a bulk press on the **Last sync** is answered when there is none. */
const NO_SYNC_YET = 'No sync has finished yet.';

/**
 * How a press on a review row is refused, by its outcome: a row that is not
 * there `404` — its sentence names the id — and a press the importer will not
 * take `400`, in the importer's own sentence.
 */
const PROBLEM_REFUSALS: Record<'not-found' | 'refused', number> = {
  'not-found': 404,
  refused: 400,
};

/**
 * How each refused folder add is answered: a status and its one sentence,
 * `409` for the **Media directory refusal** and `400` for the rest.
 */
const FOLDER_REFUSALS: Record<
  FolderRefusal,
  { status: number; error: string }
> = {
  empty: { status: 400, error: 'Type a folder path, or press Browse.' },
  relative: {
    status: 400,
    error: 'Type the folder’s full path, starting with its drive.',
  },
  missing: { status: 400, error: 'No folder at that path.' },
  media: {
    status: 409,
    error:
      'That folder is where FamilyFlix keeps its own files. Choose another one.',
  },
};

/** How each refused **Show folder read** is answered: a `400`'s one sentence. */
const SHOW_FOLDER_REFUSALS: Record<ShowFolderRefusal, string> = {
  unreadable: 'That folder can’t be read.',
  empty: 'There are no videos in that folder.',
};

/**
 * How each refused export destination or name is answered: a status, the
 * field the dialog draws it under, and its one sentence.
 */
const EXPORT_REFUSALS: Record<
  ExportRefusal,
  { status: number; field: ExportField; error: string }
> = {
  relative: {
    status: 400,
    field: 'destination',
    error: 'Type the full path, starting with a drive letter.',
  },
  missing: {
    status: 400,
    field: 'destination',
    error: 'No folder at that path.',
  },
  'read-only': {
    status: 400,
    field: 'destination',
    error: "FamilyFlix can't write to that folder.",
  },
  unnamed: {
    status: 400,
    field: 'name',
    error: 'Give the export folder a name.',
  },
  'too-long': {
    status: 400,
    field: 'name',
    error: 'Keep the name under 200 characters.',
  },
  'bad-character': {
    status: 400,
    field: 'name',
    error: 'A folder name can\'t use < > : " / \\ | ? or *.',
  },
  'bad-ending': {
    status: 400,
    field: 'name',
    error: "A folder name can't end in a space or a dot.",
  },
  reserved: {
    status: 400,
    field: 'name',
    error: 'Windows keeps that name for itself. Choose another.',
  },
};

/**
 * How `POST /api/reset` refuses: a running import or Sync `409`, an erase the
 * database would not take `500` — each a status and its one sentence.
 */
const RESET_REFUSALS: Record<
  'import' | 'sync' | 'failed',
  { status: number; error: string }
> = {
  import: {
    status: 409,
    error: 'An import is running. Stop it before erasing everything.',
  },
  sync: {
    status: 409,
    error: 'A sync is running. Stop it before erasing everything.',
  },
  failed: {
    status: 500,
    error: 'Could not erase the library',
  },
};

/**
 * Mount the JSON API over a {@link LibraryStorage}. Handlers stay thin — parse
 * the request, call one repository method, serialize the result — so the
 * aggregation and query logic stay tested at the repository seam.
 *
 * `mediaPath` is the managed media directory (`FAMILYFLIX_MEDIA_PATH`); the
 * relative `posterPath` / `backdropPath` values the repository stores resolve
 * under it, which is what makes `/api/images/<posterPath>` loadable by the
 * browser.
 *
 * `playback` is the playback domain, injected the way `storage` already is —
 * and with it the **Playback component**, which is why nothing in this file
 * mentions FFmpeg. The routes ask where a file is, what path it takes, what to
 * do with its bytes and what its subtitles say; which binary answers, or
 * whether one is installed at all, is settled before the router is built.
 *
 * `media` is the media domain, injected for the same reason: this file writes a
 * movie's files by asking for somewhere to put them and handing over a part, and
 * never by touching the filesystem itself.
 *
 * `importer` is the import domain, injected for the same reason again: the
 * import routes hand it a sheet path or a press on a review row and answer
 * with what it holds, and never learn there is a spreadsheet, a walker or a
 * copy.
 *
 * `enrichment` is the fifth domain, injected so no route learns there is a
 * TMDB: the key routes hand it what was pasted and map the value it answers.
 *
 * `layoutFill` is the **Layout fill** an add and an edit run after a save,
 * injected so the router writes into a Library folder through the one the
 * Sync runs too, made by the composition root like every other writer.
 *
 * `frameFill` is the **Frame fill** a series add and edit start after the
 * Layout fill, and a **Series Resolve** after its save, none of them waiting
 * for it; injected so no route learns there is an FFmpeg behind a Frame
 * still.
 *
 * `relocate` is the look for a moved drive, which a playback read makes when
 * its video's Library folder is **Unreachable**, and the folder lists and the
 * run starts make first, the look finding which listed folders need it;
 * injected so no route learns there are drive letters.
 *
 * `clipSweep` is the **Clip sweep**, which the _Moving backdrop_ switch starts
 * and stops, and which makes way for a **Component swap** and a **Factory
 * reset**; injected so the router and the composition root hold the one.
 *
 * `sync` is the sixth domain, the **Library sync** over the importer: its
 * routes start it, answer what it holds and settle its **Problems**.
 *
 * All eleven are required, `media` included. It used to default to the domain
 * over `mediaPath` so that a test could compose the router with three
 * arguments — which made it a seam pointed at the tests rather than at the
 * app, and left two places able to decide what the router is made of. `playback`, the seam this
 * one was modelled on, never had one. The composition root is now the only
 * answer to what this app is composed of.
 */
export function createApiRouter(
  storage: LibraryStorage,
  mediaPath: string,
  playback: Playback,
  media: Media,
  importer: Importer,
  enrichment: Enrichment,
  layoutFill: LayoutFill,
  frameFill: FrameFill,
  relocate: Relocate,
  clipSweep: ClipSweep,
  sync: Sync
): Router {
  const router = express.Router();

  /**
   * The **Layout fill** after a save: never fails it, whatever the disk
   * answers.
   */
  const fillAfterSave = (titleId: string): Promise<void> =>
    layoutFill.fill(titleId).then(
      () => undefined,
      () => undefined
    );

  /**
   * The look before a run starts. A start the **Current run** refuses, or a
   * **Library sync** still fetching details once its walk is through, is
   * refused here first, with the importer's own {@link ImportBusyError}: a look
   * then could re-point a folder that run is walking.
   */
  async function lookBeforeRun(): Promise<void> {
    if (isLiveRun(importer.current()) || isLiveSync(sync.current())) {
      throw new ImportBusyError();
    }
    await relocate.lookForMoved();
  }

  /**
   * Why a start is refused, naming the run that is live: a **Library sync**,
   * a **Folder scan** or a spreadsheet import, whichever way each was started.
   */
  function busySentence(): string {
    if (isLiveSync(sync.current())) {
      return 'A sync is already running.';
    }
    return importer.current()?.source === 'folders'
      ? 'A folder scan is already running.'
      : 'An import is already running.';
  }

  /**
   * Install or remove a component with the **Clip sweep** stopped, so a cut in
   * hand never holds the binary, and start it again whatever came of it.
   * Nothing is awaited between the stop and `act`: a start asked during the
   * stop gives way for one turn of the event loop only.
   */
  async function swapComponent<Outcome>(act: () => Outcome): Promise<Outcome> {
    await clipSweep.stop();
    try {
      return act();
    } finally {
      void clipSweep.start();
    }
  }

  /**
   * Answer a change to the **Library folders** `409` while a sync is live, so
   * the folders it reads stay as they are. Whether it was refused.
   */
  function refusedMidSync(res: Response, retry: string): boolean {
    if (!sync.running()) {
      return false;
    }
    res.status(409).json({
      error: `A sync is running. ${retry} when it finishes.`,
    });
    return true;
  }

  /** The running import or Sync a **Factory reset** is refused for, if any. */
  function runBeforeReset(): 'import' | 'sync' | null {
    // Asked first: a Library sync's run is the importer's as well.
    if (isLiveSync(sync.current())) {
      return 'sync';
    }
    if (isLiveRun(importer.current())) {
      return 'import';
    }
    return isLiveRun(enrichment.current()) ? 'sync' : null;
  }

  // The default limit holds about 800 **Watch states**; a long show has more.
  router.use(express.json({ limit: '1mb' }));

  /**
   * One title's **Delete facts**, for its detail read's Delete dialog, off
   * the **Library tree** as it reads them now, copied titles too; absent
   * for an id the tree does not hold.
   */
  async function deleteFactsOf(
    kind: 'movie' | 'series',
    id: string
  ): Promise<DeleteFacts | undefined> {
    const { titles } = await libraryTree(storage, mediaPath);
    const title = titles.find(
      (entry) => entry.kind === kind && entry.id === id
    );
    return title === undefined
      ? undefined
      : {
          path: title.path,
          linkedFiles: title.linkedFiles,
          originalPath: title.originalPath,
        };
  }

  // Movies under **By genre**, the Movies tab's default **Row view**, in one
  // request (`/movies` serves **All**): the in-progress movies, the favorited
  // ones, a row per populated genre, busiest first, each capped at 15 movies
  // with the genre's true total, and the **Other row** of genre-less films
  // last. The favorites shelf arrives on this same wire rather than through an
  // `/api/favorites` of its own: a second request for one screen is exactly
  // what this endpoint exists to avoid.
  //
  // `?q=` narrows every section to a search term. `q` is the wire name, and
  // this boundary is the only place it is translated to the domain's `search`.
  // An empty value means no search, so a cleared box is the plain home again;
  // a term that matches nothing is an empty payload, not a 404.
  //
  // `?sort=` orders every section by the same order, so the top of the screen
  // can never disagree with the rest of it. A sort this API does not know is a
  // 400, the way `/movies` answers one — an empty value is still no sort at
  // all, and simply leaves the default in place.
  //
  // `?rating=` keeps only movies rated at or above it, and drops the unrated
  // ones with it — nobody has said anything about those yet, which is not a
  // nought out of ten. A minimum off the scale is a 400 the way an unknown sort
  // is, but `0` and an empty value are no minimum at all rather than a floor of
  // nought, which would throw away every unrated movie in the library.
  router.get('/home', (req: Request, res: Response) => {
    const query = libraryQueryOr400(req, res);
    if (query) {
      res.json(storage.getHome(query));
    }
  });

  // Movies under the **All** **Row view**: every film the **Library query**
  // keeps, uncapped, and the continue section, read through the parser `/home`
  // reads with and answering its 400s.
  router.get('/movies', (req: Request, res: Response) => {
    const query = libraryQueryOr400(req, res);
    if (query) {
      const payload: MovieGridPayload = storage.getMovieGrid(query);
      res.json(payload);
    }
  });

  // The Genre dropdown's list: every populated genre with its count, and the
  // library's own movie total for the "All Genres" row.
  //
  // Its own endpoint rather than a field on the home payload because it has a
  // different lifetime — the client fetches it once per mount, where `/home`
  // refetches per settled query, precisely so the counts cannot reshuffle under
  // a finger already reaching for them.
  //
  // `total` is a count of movies rather than a sum of the genre counts: that
  // sum double-counts a movie tagged twice and misses an untagged one entirely.
  // An empty library is `{ total: 0, genres: [] }` — a normal answer, since the
  // dropdown still has its "All Genres" row to draw.
  router.get('/genres', (_req: Request, res: Response) => {
    const payload: GenreListPayload = {
      total: storage.countMovies(),
      genres: storage.listGenres(),
    };
    res.json(payload);
  });

  // The **Genre pool**: every genre a film may be filed under, in migration
  // order — the row of chips on the Movie form, in the order it draws them.
  //
  // A second read of a different question from `/genres` directly above, and
  // the reason the two carry different names in the glossary. That one answers
  // what is on the shelves and how much of each, because it draws a Filter
  // dropdown, so a genre with no movies never appears in it; this one answers
  // what a film *may* be filed under, which is what makes creating the
  // library's first Documentary possible at all. A form built on the first
  // could never do it.
  //
  // `{ genres }` rather than a bare array, following every other read here: an
  // envelope has somewhere to grow, a top-level array does not. There is no
  // `total` — that number belongs to a dropdown counting a library, and the
  // pool is the same twelve whatever the library holds.
  //
  // It sits under `/genres`, not `/genre/:name`: a pool served by that path
  // parameter would be an empty genre page for a film called "pool".
  router.get('/genres/pool', (_req: Request, res: Response) => {
    const payload: GenrePoolPayload = { genres: storage.listGenrePool() };
    res.json(payload);
  });

  // Series under **All**, the Series tab's default **Row view**, in one read
  // (`/series/rows` serves **By genre**): every series the **Library query**
  // keeps, uncapped and genre-less ones included, the episode total across
  // them (the tab's `N series · M episodes` line) and the Continue row, all
  // narrowed by the one query `/home` reads, through the same parser and with
  // the same 400s. The **Favorites row** is the screen's to read off `series`.
  router.get('/series', (req: Request, res: Response) => {
    const query = libraryQueryOr400(req, res);
    if (query) {
      const payload: SeriesHomePayload = storage.getSeriesHome(query);
      res.json(payload);
    }
  });

  // Series under **By genre**: `/home`'s rows over series, read through the
  // same parser and with the same 400s. Registered ahead of `/series/:id`,
  // which would otherwise read "rows" as a series id.
  router.get('/series/rows', (req: Request, res: Response) => {
    const query = libraryQueryOr400(req, res);
    if (query) {
      const payload: SeriesRowsPayload = storage.getSeriesRows(query);
      res.json(payload);
    }
  });

  // The Series tab's Genre dropdown: `/genres`' shape counted in series, with
  // the series total. Registered ahead of `/series/:id`, which would otherwise
  // read "genres" as a series id.
  router.get('/series/genres', (_req: Request, res: Response) => {
    const payload: GenreListPayload = storage.listSeriesGenres();
    res.json(payload);
  });

  // The Genre page under Series: one genre's series, uncapped, through the
  // genre query's parser and its 400s. Registered ahead of `/series/:id`.
  router.get(
    '/series/genre/:name',
    (req: Request<{ name: string }>, res: Response) => {
      const query = genreQueryOr400(req.query, res);
      if (query) {
        res.json(storage.getSeriesGenre(req.params.name, query));
      }
    }
  );

  // The series Genre page's **Then pills**: `/genre/:name/next` counted in
  // series, for the first pill, and with `?second=` the second. A genre no
  // series begins with is an empty payload, never a 404.
  router.get(
    '/series/genre/:name/next',
    (req: Request<{ name: string }>, res: Response) => {
      const payload: GenreListPayload = storage.listNextSeriesGenres(
        genreChain(req.params.name, {
          second: genrePicksOf(req.query).second,
        })
      );
      res.json(payload);
    }
  );

  // The genre-less series, the series Other row's _View all_; ahead of
  // `/series/:id`, which would otherwise read "genre-less" as an id.
  router.get('/series/genre-less', (req: Request, res: Response) => {
    const query = genreQueryOr400(req.query, res);
    if (query) {
      res.json(storage.getSeriesGenreLess(query));
    }
  });

  // The series page in one read: the series, its seasons with their episodes
  // and **Next episode**, and the series' own: `nextEpisodeOf`, the one rule a
  // mark on screen redraws with. A movie's id is not a series: 404.
  router.get(
    '/series/:id',
    async (req: Request<{ id: string }>, res: Response) => {
      const detail: SeriesDetail | null = storage.getSeriesDetail(
        req.params.id
      );
      if (!detail) {
        res.status(404).json({ error: `Unknown series: ${req.params.id}` });
        return;
      }
      const answer: SeriesDetail = {
        ...detail,
        deleteFacts: await deleteFactsOf('series', detail.series.id),
        backdropClipPath: storage.backdropClipOf('series', detail.series.id),
      };
      res.json(answer);
    }
  );

  // The series' **Delete dialog** confirm, the movie delete's shape. `204`
  // with nothing in it; the lookup and the JSON 404 are `seriesOr404`'s. The
  // delete itself is `media/`'s `deleteTitle`: the **Left-out videos**
  // recorded, then **row first, then bytes, best-effort**, every **Original**
  // left where it lies. The route reads no query.
  router.delete(
    '/series/:id',
    (req: Request<{ id: string }>, res: Response) => {
      const series = seriesOr404(storage, req.params.id, res);
      if (!series) {
        return;
      }
      deleteTitle(storage, media, 'series', series.id);
      res.status(204).end();
    }
  );

  // The **Movie form**'s series save: the series fields, the poster and the
  // backdrop, the Season posters, then each episode as an `episode` JSON field
  // followed by its `episodeVideo` and its `episodeSubtitle` parts. The
  // **Series folder** is reserved when the first file needs it, each video
  // lands in its `season-NN/`, each runtime is derived after its copy, and no
  // row is written until every byte has landed. Every refusal is one sentence
  // and takes the whole folder with it.
  //
  // A **Show folder pick**'s **Folder art** arrives as absolute paths, each a
  // **Found file**: the Poster, Backdrop and Season posters, and each
  // episode's found **Still**, all copied in, never linked; a picked poster
  // or backdrop part beats a found path. After the **Layout fill** the
  // **Frame fill** starts for each episode holding no Still, and the save
  // answers without waiting for it.
  router.post('/series', async (req: Request, res: Response) => {
    const { onFile, uploads } = collectEpisodeUploads(media, (before) =>
      media.reserveFolder(
        onlyField(before, 'title')?.trim() ?? '',
        yearSpan(onlyField(before, 'year')?.trim() ?? '')?.year ?? null
      )
    );

    /** Take back everything this request put on disk. */
    const rollback = (): void => {
      if (uploads.folder !== null) {
        media.removeFolder(uploads.folder);
      }
    };

    let fields: Record<string, string[]>;
    try {
      fields = await readBody(req, onFile);
    } catch {
      rollback();
      res.status(400).json({ error: 'Body must be multipart/form-data' });
      return;
    }

    const mode = importModeOf(onlyField(fields, 'mode'));
    if (!mode.ok) {
      rollback();
      res.status(400).json({ error: mode.error });
      return;
    }

    const read = readSeriesFields(
      fields,
      uploads,
      new Set(storage.listGenrePool().map((genre) => genre.name))
    );
    if (!read.ok) {
      rollback();
      res.status(read.status).json({ error: read.error });
      return;
    }
    const seasonPosters = readSeasonPosters(fields, uploads);
    if (!seasonPosters.ok) {
      rollback();
      res.status(seasonPosters.status).json({ error: seasonPosters.error });
      return;
    }
    const foundSeasonPosters = readFoundSeasonPosters(fields, uploads);
    if (!foundSeasonPosters.ok) {
      rollback();
      res
        .status(foundSeasonPosters.status)
        .json({ error: foundSeasonPosters.error });
      return;
    }
    const { title, year, endYear, creator, synopsis, rating, cast, genres } =
      read;

    // A **Show folder pick**'s found **Poster**, **Backdrop** and **Season
    // posters**: absolute image paths, always copied, never linked. A picked
    // part beats a found path for its slot, and an empty field is no found
    // file, as on the movie add.
    const foundArt: FoundArt = {
      poster:
        uploads.poster === undefined
          ? onlyField(fields, 'posterPath') || null
          : null,
      backdrop:
        uploads.backdrop === undefined
          ? onlyField(fields, 'backdropPath') || null
          : null,
      seasonPosters: foundSeasonPosters.found,
    };
    const artRefusal = foundArtRefusal(foundArt);
    if (artRefusal !== null) {
      rollback();
      res.status(400).json({ error: artRefusal });
      return;
    }

    // Each **Found file**'s video placed by the **Placed video** rule: in
    // Link, one under a listed Library folder is linked where it lies; a
    // `null` is copied. A Link path under no listed folder is refused.
    const folders = storage.libraryFolders();
    const placing = placeFoundVideos(
      folders,
      read.episodes.map((episode) =>
        episode.video === undefined ? (episode.videoPath ?? '') : undefined
      ),
      mode.value
    );
    if (placing.kind === 'refused') {
      rollback();
      res.status(400).json({ error: placing.error });
      return;
    }
    const { placed } = placing;
    // An episode video a held title already plays is refused by the **Held
    // video** rule, as the movie add's is, before anything is written.
    const held = heldVideoRefusal(storage, placed);
    if (held !== null) {
      rollback();
      res.status(409).json({ error: held });
      return;
    }
    const firstFound = read.episodes.find(
      (episode) => episode.video === undefined
    )?.videoPath;
    const showFolder =
      firstFound === undefined ? null : placeShowFolder(folders, firstFound);

    // Nothing is refused after this point: the folder takes the title's name,
    // as a movie's does, and every stored path follows it.
    // A row of a **Show folder pick** sends no bytes, so a save of only those
    // reserves its Series folder here.
    const findsFiles =
      read.episodes.some(
        (episode, index) =>
          (episode.video === undefined && placed[index] === null) ||
          (episode.storedSubtitles ?? []).length > 0 ||
          episode.stillPath !== undefined
      ) ||
      foundArt.poster !== null ||
      foundArt.backdrop !== null ||
      foundSeasonPosters.found.length > 0;
    if (uploads.folder === null && findsFiles) {
      uploads.folder = media.reserveFolder(title, year ?? null);
    }
    let stored = (path: string): string => path;
    if (uploads.folder !== null) {
      const renamed = media.renameFolder(uploads.folder, title, year ?? null);
      uploads.folder = renamed.folder;
      stored = (path) => renamed.storedPath(path);
    }

    // Each **Found file** is copied into its season — a copy that breaks is
    // the save's failure, and takes the folder with it.
    let copied: CopiedEpisode[];
    let copiedArt: CopiedArt = NO_COPIED_ART;
    try {
      copied = await copyFoundEpisodes(
        media,
        uploads.folder,
        read.episodes,
        placed,
        stored
      );
      if (uploads.folder !== null) {
        copiedArt = await copyFoundArt(media, uploads.folder, foundArt);
      }
    } catch {
      rollback();
      res.status(500).json({ error: 'Could not add the series' });
      return;
    }

    const episodes: NewEpisode[] = read.episodes.map((episode, index) => {
      const { video, tracks, still } = copied[index];
      const { runtimeMinutes, videoQuality } = derivedVideoFacts(
        playback,
        video
      );
      const subtitles: NewSubtitle[] = [
        ...tracks,
        ...episode.subtitles.map((path, track) => ({
          path: stored(path),
          language: episode.subtitleLanguages[track],
        })),
      ];
      // A picked Still's Stored path, else the copied one, else none.
      const stillPath =
        episode.still === undefined ? still : stored(episode.still);
      return {
        season: episode.season,
        number: episode.number,
        ...video,
        ...(episode.title === undefined ? {} : { title: episode.title }),
        ...(runtimeMinutes === null ? {} : { runtimeMinutes }),
        ...(videoQuality === null ? {} : { videoQuality }),
        ...(subtitles.length === 0 ? {} : { subtitles }),
        ...(stillPath === null ? {} : { stillPath }),
      };
    });
    const posterPath =
      uploads.poster === undefined ? copiedArt.poster : stored(uploads.poster);
    const backdropPath =
      uploads.backdrop === undefined
        ? copiedArt.backdrop
        : stored(uploads.backdrop);

    try {
      const series: Series = storage.addSeries(
        {
          title,
          ...(posterPath === null ? {} : { posterPath }),
          ...(backdropPath === null ? {} : { backdropPath }),
          ...(year === undefined ? {} : { year }),
          ...(endYear === undefined ? {} : { endYear }),
          ...(creator === undefined ? {} : { creator }),
          ...(synopsis === undefined ? {} : { synopsis }),
          ...(rating === undefined ? {} : { rating }),
          ...(cast.length === 0 ? {} : { cast }),
          ...(genres.length === 0 ? {} : { genres }),
          ...(uploads.folder === null
            ? {}
            : { mediaFolder: basename(uploads.folder) }),
        },
        episodes,
        [
          ...seasonPosterEdits(seasonPosters.changes, stored),
          ...copiedArt.seasonPosters.map(({ season, path }) => ({
            season,
            posterPath: path,
          })),
        ]
      );
      if (showFolder !== null) {
        storage.setSourceFolder(
          series.id,
          showFolder.folderId,
          showFolder.sourceFolder
        );
      }
      // A hand add brings its found videos back: each one's **Left-out
      // video** entry, in either mode, goes.
      storage.clearLeftOut(
        leftOutEntries(
          folders,
          read.episodes.map((episode) =>
            episode.video === undefined ? episode.videoPath : undefined
          )
        )
      );
      await fillAfterSave(series.id);
      void frameFill.fill(series.id);
      res.status(201).json(series);
    } catch {
      rollback();
      res.status(500).json({ error: 'Could not add the series' });
    }
  });

  // The **Series edit job**'s save: the add's body, each `episode` field
  // carrying an optional `id` — a held episode, its files as the **Stored
  // paths** they have or a picked replacement — and none for a new one; a held
  // id the body leaves out is removed. Fresh bytes land in the series' own
  // **Series folder**, so a retitle moves nothing. Every refusal takes back
  // the files this request wrote and nothing beside them; the files no row
  // points at once the edit has committed go after it, best-effort.
  router.patch(
    '/series/:id',
    async (req: Request<{ id: string }>, res: Response) => {
      const existing = seriesOr404(storage, req.params.id, res);
      if (!existing) {
        // The body is still arriving, as on the movie's PATCH: drained.
        req.resume();
        return;
      }
      const held = storage.listEpisodes(existing.id);

      // The folder is the series', never the title's: its recorded **Media
      // folder**, else one reserved.
      let reserved: string | null = null;
      const recorded = storage.mediaFolderOf('series', existing.id);
      const seriesFolder = (before: Record<string, string[]>): string => {
        const folder = recorded === null ? null : media.openFolder(recorded);
        if (folder !== null) {
          return folder;
        }
        reserved = media.reserveFolder(
          onlyField(before, 'title')?.trim() ?? existing.title,
          yearSpan(onlyField(before, 'year')?.trim() ?? '')?.year ??
            existing.year
        );
        return reserved;
      };
      // A picked poster or still never lands on a held one's name, so a
      // rollback can never take the held file with it.
      const { onFile, uploads } = collectEpisodeUploads(
        media,
        seriesFolder,
        seasonPosterNamer(
          (storage.getSeriesDetail(existing.id)?.seasons ?? []).flatMap(
            (season) => (season.posterPath === null ? [] : [season.posterPath])
          )
        ),
        stillNamer(
          held.flatMap((episode) =>
            episode.stillPath === null ? [] : [episode.stillPath]
          )
        )
      );

      /** Take back the bytes this request wrote — and nothing beside them. */
      const rollback = (): void => {
        if (reserved !== null) {
          media.removeFolder(reserved);
          return;
        }
        const written = [
          uploads.poster,
          uploads.backdrop,
          ...uploads.seasonPosters,
          ...uploads.episodes.flatMap((upload) =>
            upload === undefined
              ? []
              : [upload.video, upload.still, ...upload.subtitles]
          ),
        ];
        for (const path of written) {
          if (path !== undefined) {
            media.removeFile(path);
          }
        }
      };

      let fields: Record<string, string[]>;
      try {
        fields = await readBody(req, onFile);
      } catch {
        rollback();
        res.status(400).json({ error: 'Body must be multipart/form-data' });
        return;
      }

      const read = readSeriesEditFields(
        fields,
        uploads,
        new Set(storage.listGenrePool().map((genre) => genre.name))
      );
      if (!read.ok) {
        rollback();
        res.status(read.status).json({ error: read.error });
        return;
      }
      const seasonPosters = readSeasonPosters(fields, uploads);
      if (!seasonPosters.ok) {
        rollback();
        res.status(seasonPosters.status).json({ error: seasonPosters.error });
        return;
      }
      const heldIds = new Set(held.map((episode) => episode.id));
      const stranger = read.episodes.find(
        (episode) => episode.id !== undefined && !heldIds.has(episode.id)
      );
      if (stranger !== undefined) {
        rollback();
        res.status(400).json({
          error: `Not an episode of this series: ${stranger.id ?? ''}`,
        });
        return;
      }

      const { title, year, endYear, creator, synopsis, rating, cast, genres } =
        read;
      // Each removed episode's **Left-out video**, read before its row goes.
      const keptIds = new Set(read.episodes.map((episode) => episode.id));
      const removedVideos = episodeVideos(
        storage,
        existing.id,
        held.filter((episode) => !keptIds.has(episode.id))
      );
      let outcome: SeriesUpdate | null;
      try {
        outcome = storage.updateSeries(existing.id, {
          title,
          year: year ?? null,
          endYear: endYear ?? null,
          creator: creator ?? null,
          synopsis: synopsis ?? null,
          rating: rating ?? null,
          cast,
          genres,
          posterPath: uploads.poster ?? onlyField(fields, 'posterPath') ?? null,
          backdropPath:
            uploads.backdrop ?? onlyField(fields, 'backdropPath') ?? null,
          // The **Match unlink**: a new title or year is another show to
          // TMDB, so the match goes — and the fields it filled stay.
          ...(title !== existing.title || (year ?? null) !== existing.year
            ? { tmdbId: null }
            : {}),
          episodes: read.episodes.map((episode) => {
            const facts = episode.freshVideo
              ? derivedVideoFacts(playback, {
                  videoPath: episode.video,
                  videoFolderId: null,
                })
              : undefined;
            return {
              ...(episode.id === undefined ? {} : { id: episode.id }),
              season: episode.season,
              number: episode.number,
              title: episode.title ?? null,
              videoPath: episode.video,
              ...(facts === undefined ? {} : facts),
              subtitles: [...episode.heldTracks, ...episode.pickedTracks],
              // A kept still leaves the column as it is; a held episode
              // sending none has had its still taken away.
              ...(episode.still.kind === 'picked'
                ? { stillPath: episode.still.path }
                : episode.still.kind === 'none'
                  ? { stillPath: null }
                  : {}),
            };
          }),
          ...(reserved === null ? {} : { mediaFolder: basename(reserved) }),
          // The series' folder is never renamed: a Stored path is as landed.
          seasonPosters: seasonPosterEdits(
            seasonPosters.changes,
            (path) => path
          ),
        });
      } catch {
        rollback();
        res.status(500).json({ error: 'Could not save the series' });
        return;
      }
      if (outcome === null) {
        rollback();
        res.status(404).json({ error: `Unknown series: ${req.params.id}` });
        return;
      }

      storage.leaveOut(removedVideos);
      await fillAfterSave(outcome.series.id);
      void frameFill.fill(outcome.series.id);
      res.json(outcome.series);

      // Only a commit authorises the unlink: what no row points at any more.
      for (const path of outcome.removedPaths) {
        media.removeFile(path);
      }
    }
  );

  // The series' heart, a **Single-signal write** on the movie favorite's
  // precedent: exactly a boolean or 400, a series the library does not hold a
  // JSON 404 — a movie's id among them — and the echo of what was stored.
  router.post(
    '/series/:id/favorite',
    (req: Request<{ id: string }>, res: Response) => {
      const { value } = req.body as { value?: unknown };
      if (typeof value !== 'boolean') {
        res.status(400).json({ error: 'Body must be { value: boolean }' });
        return;
      }
      if (!storage.setSeriesFavorite(req.params.id, value)) {
        res.status(404).json({ error: `Unknown series: ${req.params.id}` });
        return;
      }
      res.json({ value });
    }
  );

  // A series' **Removed from Continue**, the movie's route over the show:
  // exactly a boolean or 400, an unknown series (a movie's id among them) a
  // JSON 404, and the echo. A show with nothing to continue is accepted.
  router.post(
    '/series/:id/continue-removed',
    (req: Request<{ id: string }>, res: Response) => {
      const { value } = req.body as { value?: unknown };
      if (typeof value !== 'boolean') {
        res.status(400).json({ error: 'Body must be { value: boolean }' });
        return;
      }
      if (!storage.setSeriesContinueRemoved(req.params.id, value)) {
        res.status(404).json({ error: `Unknown series: ${req.params.id}` });
        return;
      }
      res.json({ value });
    }
  );

  // A **Watch mark** over the episodes named: a non-empty id list and a known
  // mark or 400, a series that does not hold every id a JSON 404 (a movie's id
  // among them) with nothing written, and the changed episodes' earlier
  // **Watch states**.
  router.post(
    '/series/:id/watch-marks',
    (req: Request<{ id: string }>, res: Response) => {
      const marks = watchMarksBody(req.body);
      if (!marks.ok) {
        res.status(400).json({ error: marks.error });
        return;
      }
      const { ids, as } = marks.value;
      const before = storage.markEpisodes(req.params.id, ids, as);
      if (before === null) {
        res.status(404).json({
          error: `Unknown series, or not all its episodes: ${req.params.id}`,
        });
        return;
      }
      res.json({ before });
    }
  );

  // An _Undo_: the **Watch states** a mark answered, each stored exactly and
  // echoed. Any other shape is a 400; a series that does not hold every id a
  // JSON 404 (a movie's id among them) with nothing written.
  router.post(
    '/series/:id/watch-states',
    (req: Request<{ id: string }>, res: Response) => {
      const states = watchStatesBody(req.body);
      if (!states.ok) {
        res.status(400).json({ error: states.error });
        return;
      }
      if (!storage.restoreEpisodes(req.params.id, states.value)) {
        res.status(404).json({
          error: `Unknown series, or not all its episodes: ${req.params.id}`,
        });
        return;
      }
      res.json({ states: states.value });
    }
  );

  // One genre in full — the whole genre page in a single request: the name, the
  // genre's unfiltered total, and every movie tagged with it, uncapped. This is
  // what a genre row's "View all 214 →" opens, so a cap here would leave the
  // rest of a genre unreachable by any route in the app.
  //
  // One call rather than `/movies` for the list plus `/genres` for the number:
  // that fan-out is exactly what `/home` was built to avoid, and it would let
  // the heading disagree with the grid underneath it.
  //
  // The genre travels in the **path**, not as a parameter — it is not a filter
  // here, it is which screen this is. Express decodes it, so "Science%20Fiction"
  // arrives as the name the library spells; like `?genre=`, it is matched
  // unnormalised, and a genre the library does not hold is a 200 with an empty
  // payload rather than a 404, since a stale bookmark for an emptied genre is a
  // normal "nothing here".
  //
  // `?q=` and `?sort=` are the only parameters read, under the same conventions
  // `/home` set: `q` is the wire name translated to the domain's `search` at
  // this boundary, an empty value is no parameter at all rather than a filter
  // for the empty string, and a sort this API does not know is a 400.
  //
  // `?genre=` and `?rating=` are ignored entirely — the genre is the route, and
  // this screen has no rating pill. A hand-edited filter with no control on
  // screen is a URL that contradicts what the page is showing.
  router.get(
    '/genre/:name',
    (req: Request<{ name: string }>, res: Response) => {
      const query = genreQueryOr400(req.query, res);
      if (query) {
        res.json(storage.getGenre(req.params.name, query));
      }
    }
  );

  // The movie Genre page's **Then pills**: the **Next genres** after the
  // genre, for the first pill, and with `?second=` the second; counted, with
  // how many films begin with the chain. `/genres`' shape; a genre no title
  // begins with is an empty payload, never a 404.
  router.get(
    '/genre/:name/next',
    (req: Request<{ name: string }>, res: Response) => {
      const payload: GenreListPayload = storage.listNextGenres(
        genreChain(req.params.name, {
          second: genrePicksOf(req.query).second,
        })
      );
      res.json(payload);
    }
  );

  // The Genre page's `other` mode: every film with no genre, uncapped, since it
  // is the Other row's _View all_. Its own path, never `/genre/Other`, so a
  // genre the family names _Other_ keeps its page; the same `?q=` and `?sort=`.
  router.get('/genre-less', (req: Request, res: Response) => {
    const query = genreQueryOr400(req.query, res);
    if (query) {
      res.json(storage.getGenreLess(query));
    }
  });

  // One movie by id, for the detail page's URL. The repository already
  // assembles every field that screen renders — synopsis, director, cast,
  // genres, subtitles, derived status — so this stays a lookup and a
  // serialization. A missing movie is a JSON 404, never Express's HTML page:
  // the client reads that body to tell "this movie is gone" from "the request
  // went wrong", which is what makes the page's `not-found` state reachable.
  router.get(
    '/movies/:id',
    async (req: Request<{ id: string }>, res: Response) => {
      const movie = movieOr404(storage, req.params.id, res);
      if (!movie) {
        return;
      }
      const answer: Movie = {
        ...movie,
        deleteFacts: await deleteFactsOf('movie', movie.id),
        backdropClipPath: storage.backdropClipOf('movie', movie.id),
      };
      res.json(answer);
    }
  );

  // The **Movie form**'s save, and the first write of a whole record the API has:
  // every other write above is a single-signal `{ value }` POST against a movie
  // that already exists. `writeSignal` is deliberately not stretched to cover it
  // — it exists for `{ value }` in and `{ value }` out — and what it calls is
  // the transactional `addMovie` that has been built and unreachable since #3.
  //
  // The body is `multipart/form-data`, and **this is the first request the app
  // ever receives bytes on**: the video part is streamed straight to disk as it
  // arrives, so a 12 GB film never sits in memory anywhere between the file
  // dialog and the **Managed media directory**.
  //
  // **A body with no video part is refused**, `400 Body must carry a video` —
  // the resolve route's sentence — after the title check and before any row is
  // written, taking back whatever poster or track had already landed. The
  // form's own **Save gate** makes it unreachable from the app.
  //
  // **An unplayable container is accepted, not refused.** `cannot-play` is a
  // designed `PlayerNotice` state, and refusing an MKV at the door would refuse
  // most of the family folder to spare the family a message the player already
  // draws.
  //
  // **How the body is read is `movieFormBody/`'s**, because the edit below reads
  // it identically: the three-way part dispatch, the two name re-checks, the
  // subtitle slot taken at arrival, and every field this form carries. What is
  // left here is what an add alone decides — where the folder comes from, that a
  // refusal takes the whole folder back, and that the row is a new one.
  //
  // **A Film folder read's files arrive as paths.** A `posterPath`, a
  // `backdropPath` and each track's `subtitlePath` name a **Found file**,
  // absolute, refused by `foundPathRefusal` when it is not, and copied into
  // the Media folder, never linked, a linked film's too; a picked part beats
  // a found path for its slot.
  //
  // **On any refusal the bytes this request wrote are removed**, so a failed add
  // leaves no row *and* no folder. That is only reachable at all because a part
  // can arrive before the field that refuses the save — which is also why the
  // folder is named twice: reserved from what had arrived when the first byte
  // needed somewhere to go, and given the title's own name once the whole body
  // has been read.
  router.post('/movies', async (req: Request, res: Response) => {
    // The folder an add writes into is reserved the moment there are bytes that
    // need one, from whatever the body has said so far — which may be nothing
    // at all, for a client that sent its film before it named it.
    const { onFile, uploads } = collectUploads(media, (before) =>
      media.reserveFolder(
        onlyField(before, 'title')?.trim() ?? '',
        optionalYear(onlyField(before, 'year')) ?? null
      )
    );

    /** Take back everything this request put on disk. */
    const rollback = (): void => {
      if (uploads.folder !== null) {
        media.removeFolder(uploads.folder);
      }
    };

    let fields: Record<string, string[]>;
    try {
      fields = await readBody(req, onFile);
    } catch {
      rollback();
      res.status(400).json({ error: 'Body must be multipart/form-data' });
      return;
    }

    const mode = importModeOf(onlyField(fields, 'mode'));
    if (!mode.ok) {
      rollback();
      res.status(400).json({ error: mode.error });
      return;
    }

    const read = readMovieFields(
      fields,
      uploads,
      new Set(storage.listGenrePool().map((genre) => genre.name))
    );
    if (!read.ok) {
      // Every refusal takes the bytes this request wrote with it, so a failed
      // add leaves no row *and* no folder. That is reachable at all only
      // because a part can arrive before the field that refuses the save.
      rollback();
      res.status(read.status).json({ error: read.error });
      return;
    }
    // A movie is a film: the **Save gate**'s other half, held on the wire in
    // the resolve route's own sentence, after the title so a body wrong in both
    // ways answers as it always did.
    // A video arrives as bytes or, picked in the shell, as the absolute path
    // of a **Found file** — `videoPath`, read only when no bytes came.
    const found =
      uploads.video === undefined ? onlyField(fields, 'videoPath') : undefined;
    if (uploads.video === undefined && (found ?? '') === '') {
      rollback();
      res.status(400).json({ error: 'Body must carry a video' });
      return;
    }
    const refused =
      found === undefined ? null : foundPathRefusal(found, 'video');
    if (refused !== null) {
      rollback();
      res.status(400).json({ error: refused });
      return;
    }
    // The found video placed by the **Placed video** rule: in Link, one under
    // a listed Library folder is linked where it lies; a `null` is copied. A
    // Link path under no listed folder is refused.
    const folders = storage.libraryFolders();
    const placing = placeFoundVideos(folders, [found], mode.value);
    if (placing.kind === 'refused') {
      rollback();
      res.status(400).json({ error: placing.error });
      return;
    }
    const [placed] = placing.placed;
    // A linked video a held title already plays is refused by the **Held
    // video** rule, naming the holder, the way a held Show folder is.
    const held = heldVideoRefusal(storage, [placed]);
    if (held !== null) {
      rollback();
      res.status(409).json({ error: held });
      return;
    }
    // The **Source folder** is recorded in both modes for a found video under
    // a listed folder, so a later Folder scan reads the film as held.
    let source: FilmSource | null = null;
    try {
      source = found === undefined ? null : placeFilmFolder(folders, found);
    } catch {
      rollback();
      res.status(400).json({ error: 'The video path cannot be read.' });
      return;
    }
    const { title, year, director, synopsis, rating, cast, genres } = read;

    // A **Film folder read**'s found **Poster** and **Backdrop**: absolute
    // image paths, always copied, never linked, also for a linked film. A
    // picked part beats a found path for its slot.
    const foundArt: FoundArt = {
      poster:
        uploads.poster === undefined
          ? onlyField(fields, 'posterPath') || null
          : null,
      backdrop:
        uploads.backdrop === undefined
          ? onlyField(fields, 'backdropPath') || null
          : null,
    };
    // The third list, paired by the body reader as the edit's is: a picked
    // track sends an empty `subtitlePath` and its bytes, a found one its
    // absolute path, copied in below, so a mixed list keeps its row order.
    const rows = subtitleRows(fields, uploads, read.languages);
    const foundRefusal =
      foundArtRefusal(foundArt) ??
      rows
        .map((row) =>
          'path' in row ? foundPathRefusal(row.path, 'subtitle') : null
        )
        .find((refusal) => refusal !== null) ??
      null;
    if (foundRefusal !== null) {
      rollback();
      res.status(400).json({ error: foundRefusal });
      return;
    }
    const findsFiles =
      foundArt.poster !== null ||
      foundArt.backdrop !== null ||
      rows.some((row) => 'path' in row);

    // A found video copied in, or found art or tracks, need a Media folder no
    // part reserved.
    if (
      uploads.folder === null &&
      ((found !== undefined && placed === null) || findsFiles)
    ) {
      uploads.folder = media.reserveFolder(title, year ?? null);
    }

    // Nothing is refused after this point, so this is where the folder stops
    // being the one a part needed and becomes the one the movie is called. A
    // body that named its film before it sent it — which is every body the form
    // sends — is already there, and nothing moves.
    let storedPath = (path: string): string => path;
    if (uploads.folder !== null) {
      const renamed = media.renameFolder(uploads.folder, title, year ?? null);
      uploads.folder = renamed.folder;
      storedPath = (path) => renamed.storedPath(path);
      if (uploads.video !== undefined) {
        uploads.video = renamed.storedPath(uploads.video);
      }
      if (uploads.poster !== undefined) {
        uploads.poster = renamed.storedPath(uploads.poster);
      }
      if (uploads.backdrop !== undefined) {
        uploads.backdrop = renamed.storedPath(uploads.backdrop);
      }
    }

    // Each found file copied into the Media folder's root, after the rename
    // so its **Stored path** is final. A copy that breaks is the save's
    // failure, and takes the folder with it.
    const subtitles: NewSubtitle[] = [];
    let copiedArt: CopiedArt = NO_COPIED_ART;
    try {
      if (uploads.folder !== null) {
        const folder = uploads.folder;
        copiedArt = await copyFoundArt(media, folder, foundArt);
        for (const row of rows) {
          subtitles.push({
            path:
              'path' in row
                ? await media.copyIn(folder, row.path)
                : storedPath(row.stored),
            language: row.language,
          });
        }
      }
    } catch {
      rollback();
      res.status(500).json({ error: 'Could not add the movie' });
      return;
    }
    const posterPath = uploads.poster ?? copiedArt.poster ?? undefined;
    const backdropPath = uploads.backdrop ?? copiedArt.backdrop ?? undefined;

    // Derived here, after the rename and before the row: the bytes are where
    // they are going to stay, and the one column the form has no field for is
    // read off them rather than typed. A film nothing on this machine can
    // measure is `null` — a dash rather than a lie — and nothing about that
    // costs the add.
    // Copied, never moved, so the picked file is left as it was. A copy that
    // breaks is the save's failure, and takes the folder with it.
    let video: StoredVideo;
    try {
      video = placed ?? {
        videoPath:
          uploads.video ??
          (await media.copyIn(uploads.folder ?? '', found ?? '')),
        videoFolderId: null,
      };
    } catch {
      rollback();
      res.status(500).json({ error: 'Could not add the movie' });
      return;
    }
    const { runtimeMinutes, videoQuality } = derivedVideoFacts(playback, video);

    try {
      const movie = storage.addMovie({
        title,
        ...video,
        // No poster part is a film with no artwork, which is a normal row:
        // `poster_path` stays null and the card draws its gradient. No
        // backdrop part is the same: the detail page falls back to it too.
        ...(posterPath === undefined ? {} : { posterPath }),
        ...(backdropPath === undefined ? {} : { backdropPath }),
        ...(year === undefined ? {} : { year }),
        ...(runtimeMinutes === null ? {} : { runtimeMinutes }),
        ...(videoQuality === null ? {} : { videoQuality }),
        ...(director === undefined ? {} : { director }),
        ...(synopsis === undefined ? {} : { synopsis }),
        ...(rating === undefined ? {} : { rating }),
        ...(cast.length === 0 ? {} : { cast }),
        ...(genres.length === 0 ? {} : { genres }),
        // No subtitle part is a film with no tracks, which is a normal row —
        // `addMovie` writes the positions from this order, and the cue route
        // has been reading them since #88. Nothing here is a migration:
        // `language` and `position` have both existed since V1, and this is
        // simply the first code in the app that writes them from a request.
        ...(subtitles.length === 0 ? {} : { subtitles }),
        // The folder this request reserved and named is the movie's Media
        // folder: named by whoever reserved it, never read back off a file.
        ...(uploads.folder === null
          ? {}
          : { mediaFolder: basename(uploads.folder) }),
      });
      if (source !== null) {
        storage.setSourceFolder(
          movie.id,
          source.folderId,
          source.sourceFolder,
          source.sourceFile
        );
      }
      // A hand add brings its found video back, in either mode.
      storage.clearLeftOut(leftOutEntries(folders, [found]));
      await fillAfterSave(movie.id);
      res.status(201).json(movie);
    } catch {
      // `addMovie` is transactional, so a throw here has left no row — and the
      // bytes it would have pointed at go with it, for the same reason every
      // refusal above takes them: a save that failed leaves nothing behind.
      rollback();
      res.status(500).json({ error: 'Could not add the movie' });
    }
  });

  // The **Movie form**'s other save: the same screen, amending a record that
  // already exists. There is no `/edit` screen and no second body shape —
  // `movieFormData` builds this request and the POST above identically, because
  // it is one form doing two jobs.
  //
  // **What is new is the passthrough.** A file the library already holds arrives
  // as the relative path it already has — `videoPath`, `posterPath` and
  // `subtitlePath` beside the `video`, `poster` and `subtitle` parts — and only
  // a file the maintainer just picked arrives as bytes. That is what makes
  // correcting a typo on a 12 GB film instant instead of minutes.
  //
  // **The folder is the movie's, never the title's.** An edit writes into the
  // folder the movie's current `videoPath` already lives in, so renaming a film
  // moves nothing — the managed directory's names are allowed to drift from the
  // library's, which is the price of never moving gigabytes to fix a spelling.
  // A row with no film behind it has no folder to reuse and gets one reserved,
  // exactly as the POST would.
  //
  // **The body describes the whole record**, because the form always sends its
  // whole state: an emptied field is `''` rather than an absent part, and a slot
  // that arrives with neither a path nor a part is a slot the maintainer
  // emptied. A path that arrives is stored exactly as it arrived — every read of
  // one goes back through `mediaFilePath` or `express.static`, so a path naming
  // nothing under the media root is a 404 later rather than a way out of the
  // tree now.
  //
  // **A refusal must leave the film already in that folder untouched**, which is
  // the one thing this route cannot borrow from the POST: rolling back a failed
  // add removes the folder, and rolling back a failed *edit* can only remove the
  // files this request itself wrote.
  //
  // `PATCH` rather than `PUT` because the row is larger than the form: the watch
  // state, the favourite flag and the resume position are all columns this
  // screen has no field for and must not silently reset.
  router.patch(
    '/movies/:id',
    async (req: Request<{ id: string }>, res: Response) => {
      const existing = movieOr404(storage, req.params.id, res);
      if (!existing) {
        // The body is still arriving and nothing here is going to read it.
        // Draining it lets the connection finish rather than being torn down
        // under a client that has already been answered.
        req.resume();
        return;
      }

      // **The folder is the movie's, never the title's.** An edit writes into
      // the movie's recorded **Media folder**, so renaming a film moves
      // nothing — and only a row with no folder behind it has none to reuse
      // and gets one reserved, exactly as the POST would.
      // A folder reserved over a recorded one that is gone is recorded as the
      // movie's when the edit commits, so a later Delete finds it.
      let reserved: string | null = null;
      const recorded = storage.mediaFolderOf('movie', existing.id);
      const { onFile, uploads } = collectUploads(media, (before) => {
        const folder = recorded === null ? null : media.openFolder(recorded);
        if (folder !== null) {
          return folder;
        }
        reserved = media.reserveFolder(
          onlyField(before, 'title')?.trim() ?? existing.title,
          optionalYear(onlyField(before, 'year')) ?? existing.year
        );
        return reserved;
      });

      /**
       * Take back the bytes this request put on disk — and nothing beside them.
       *
       * A folder this request reserved is all its own, so it goes whole, as
       * the POST's does. A reused folder is the movie's own and full of files
       * a refused edit has no business touching, so that rollback is file by
       * file.
       */
      const rollback = (): void => {
        if (reserved !== null) {
          media.removeFolder(reserved);
          return;
        }
        for (const written of [
          uploads.video,
          uploads.poster,
          uploads.backdrop,
          ...uploads.subtitles,
        ]) {
          if (written !== undefined) {
            media.removeFile(written);
          }
        }
      };

      let fields: Record<string, string[]>;
      try {
        fields = await readBody(req, onFile);
      } catch {
        rollback();
        res.status(400).json({ error: 'Body must be multipart/form-data' });
        return;
      }

      const read = readMovieFields(
        fields,
        uploads,
        new Set(storage.listGenrePool().map((genre) => genre.name))
      );
      if (!read.ok) {
        // A refusal takes back the bytes this request wrote and nothing
        // beside them — the film already in that folder is not this edit's to
        // remove.
        rollback();
        res.status(read.status).json({ error: read.error });
        return;
      }
      const { title, year, director, synopsis, rating, cast, genres } = read;

      // A slot that said nothing at all is a slot the maintainer emptied — the
      // form sends one of the two for every filled slot, so silence is the only
      // way it can say "there is nothing here now".
      const videoPath = uploads.video ?? onlyField(fields, 'videoPath') ?? '';
      if (videoPath === '') {
        // The **Save gate** on the wire: an edit may keep the film or replace
        // it, never empty the slot.
        rollback();
        res.status(400).json({ error: 'Body must carry a video' });
        return;
      }
      const posterPath =
        uploads.poster ?? onlyField(fields, 'posterPath') ?? null;
      const backdropPath =
        uploads.backdrop ?? onlyField(fields, 'backdropPath') ?? null;

      // The tracks, paired by the body reader: a path here is a **Stored
      // path** the library already holds, and a part is a track the maintainer
      // just picked — both land in the same column.
      const subtitles: NewSubtitle[] = subtitleRows(
        fields,
        uploads,
        read.languages
      ).map((row) => ({
        path: 'stored' in row ? row.stored : row.path,
        language: row.language,
      }));

      let saved: Movie;
      try {
        // `null` rather than an omitted key on every nullable column: an
        // omitted key leaves the column untouched, which is the one thing an
        // edit must not do with a field the maintainer cleared on purpose.
        saved = storage.updateMovie(existing.id, {
          title,
          year: year ?? null,
          // The **Match unlink**: a new title or year is a different film to
          // TMDB, so the match goes — and the fields it filled stay.
          ...(title !== existing.title || (year ?? null) !== existing.year
            ? { tmdbId: null }
            : {}),
          // The one column on this record derived rather than typed, and so
          // the one that has to be worked out again when — and only when — the
          // film itself was replaced. A row that kept the old film's length
          // would be a **Resume label** counting towards a running time this
          // film does not have; an unchanged film is a path travelling as a
          // field, and nothing about it is measured a second time to correct a
          // typo. An omitted key is what leaves that column alone.
          ...(uploads.video === undefined
            ? {}
            : {
                // A fresh video is a Stored path, so a linked one replaced
                // stops being linked.
                videoFolderId: null,
                ...derivedVideoFacts(playback, {
                  videoPath,
                  videoFolderId: null,
                }),
              }),
          director: director ?? null,
          synopsis: synopsis ?? null,
          rating: rating ?? null,
          cast,
          genres,
          videoPath,
          posterPath,
          backdropPath,
          subtitles,
          ...(reserved === null ? {} : { mediaFolder: basename(reserved) }),
        });
      } catch {
        // `updateMovie` is transactional, so a throw here has left the row as
        // it was — and the bytes this request wrote go with the edit that did
        // not happen.
        rollback();
        res.status(500).json({ error: 'Could not save the movie' });
        return;
      }

      await fillAfterSave(saved.id);
      res.json(saved);

      // It runs here rather than one line earlier because **only a successful
      // commit authorises the unlink**: a delete that ran ahead of a save that
      // then failed would have destroyed a file the record still points at.
      //
      // One rule, the series edit's: each **Stored path** the old row held that
      // the saved row no longer points at is removed, whether a replacement
      // superseded it, a slot was emptied or a track was detached. It is
      // reasoned about by path and never by folder, so letting go of a poster
      // cannot take the film or the tracks with it. A path the saved row still
      // holds (kept, or written over in place by a file of the same name) is
      // never removed. A Linked video is never the app's to remove: only a
      // Stored video counts.
      const held = new Set<string>([
        saved.videoPath,
        saved.posterPath ?? '',
        saved.backdropPath ?? '',
        ...saved.subtitles.map((track) => track.path),
      ]);
      const letGo = new Set<string>(
        [
          existing.videoFolderId === null ? existing.videoPath : null,
          existing.posterPath,
          existing.backdropPath,
          ...existing.subtitles.map((track) => track.path),
        ].filter(
          (path): path is string =>
            path !== null && path !== '' && !held.has(path)
        )
      );
      for (const path of letGo) {
        // `removeFile` swallows its own failure: the edit has already
        // committed and the maintainer has already been told it was made, so
        // a stranded file is the smaller harm against a lost correction.
        media.removeFile(path);
      }
    }
  );

  // The **Delete dialog**'s confirm. `204` with nothing in it, not `200 {}`:
  // the single-signal routes echo because a client reconciles on the echo, and
  // a delete reconciles on absence. The lookup and the JSON 404 are
  // `movieOr404`'s, shared with every per-movie route, so a second delete of
  // the same id answers exactly what a stepped-forward detail page reads. The
  // delete itself is `media/`'s `deleteTitle`: the **Left-out videos**
  // recorded, then **row first, then bytes, best-effort**, so a video the
  // stream route still has open leaves a stranded folder and this `204`,
  // never a ghost row and a `500`. The route reads no query.
  router.delete('/movies/:id', (req: Request<{ id: string }>, res) => {
    const movie = movieOr404(storage, req.params.id, res);
    if (!movie) {
      return;
    }
    deleteTitle(storage, media, 'movie', movie.id);
    res.status(204).end();
  });

  // The Favorites toggle. What is left here is what this route alone decides:
  // that a valid body is exactly a boolean, and that the write is `setFavorite`.
  // The lookup, the 404, and the echo are `writeSignal`'s.
  router.post('/movies/:id/favorite', (req: Request<{ id: string }>, res) => {
    const { value } = req.body as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    writeSignal(storage, req, res, value, (id, favorite) =>
      storage.setFavorite(id, favorite)
    );
  });

  // **Removed from Continue**: `true` takes the film out of the Continue
  // Watching row, `false` puts it back. A film that isn't In-progress is
  // accepted, since its stamp changes nothing.
  router.post(
    '/movies/:id/continue-removed',
    (req: Request<{ id: string }>, res) => {
      const { value } = req.body as { value?: unknown };
      if (typeof value !== 'boolean') {
        res.status(400).json({ error: 'Body must be { value: boolean }' });
        return;
      }

      writeSignal(storage, req, res, value, (id, removed) =>
        storage.setContinueRemoved(id, removed)
      );
    }
  );

  // A film's _Undo_: its **Watch state** stored exactly and echoed. Any other
  // shape is a 400; an unknown film (a series' id among them) a JSON 404.
  router.post(
    '/movies/:id/watch-state',
    (req: Request<{ id: string }>, res) => {
      const state = watchStateBody(req.body);
      if (!state.ok) {
        res.status(400).json({ error: state.error });
        return;
      }
      const movie = movieOr404(storage, req.params.id, res);
      if (!movie) {
        return;
      }
      storage.restoreWatchState(movie.id, state.value);
      res.json(state.value);
    }
  );

  // The rating write. Its two 400s are distinct on purpose and stay that way:
  // a body with no `value` key is a 400 rather than a clear — a malformed
  // request and a deliberate `null` must not be the same wire message, since one
  // of them erases a rating. Everything else off the scale answers with the
  // shape the `?rating=` rejection above already uses, quoting the value as it
  // arrived on the wire so `'7'` is distinguishable from `7`.
  //
  // It dispatches to `setRating`, not to `updateMovie`: that one is the form's
  // path and refreshes `updated_at`, which would jump a newly scored old film to
  // the top of a `recently-added` shelf.
  router.post('/movies/:id/rating', (req: Request<{ id: string }>, res) => {
    const { value } = req.body as { value?: unknown };
    if (value === undefined) {
      res.status(400).json({ error: 'Body must be { value: number | null }' });
      return;
    }
    if (!isRatingValue(value)) {
      res
        .status(400)
        .json({ error: `Invalid rating: ${JSON.stringify(value)}` });
      return;
    }

    writeSignal(storage, req, res, value, (id, units) =>
      storage.setRating(id, units)
    );
  });

  // One **Episode** as the player opens it — the `EpisodeRead`: the episode,
  // its series' id and title, and the next episode the series holds, or
  // `null`. A movie's id is not an episode: a JSON 404.
  router.get('/episodes/:id', (req: Request<{ id: string }>, res: Response) => {
    const read = episodeOr404(storage, req.params.id, res);
    if (read) {
      res.json(read);
    }
  });

  // The **Codec report**: what this machine can decode, and whether a
  // **Playback component** is part of the answer — `{ component, codecs }`,
  // one `{ codec, kind, support }` per row. Raw: the **Format catalogue** that
  // names and orders the rows lives on the screen that draws them.
  //
  // Read off `playback` and nothing else. The route never resolves a binary
  // of its own, so what Settings lists is what pressing Play does — and the
  // domain is asked afresh on every request, so a component replaced from
  // Settings is described on the very next read.
  router.get('/playback/capabilities', (_req, res) => {
    res.json(playback.capabilities());
  });

  // The **Playback component upload**: a pair posted here becomes the live
  // component, and the next press of Play decides over it with no restart.
  //
  // `multipart/form-data`, **every file part named `component`** and told
  // apart by `componentBinary` — the client sorts nothing and labels nothing,
  // because a client that said which half a file was would be a client this
  // route trusted. Every part is consumed whether it is handled or not: busboy
  // never reaches `close` while a part nobody listened to is pending, and a
  // hung request is a worse answer than a refused one.
  //
  // It reaches the **Component slot** through the `playback` the router was
  // composed with, so the report and pressing Play cannot disagree about which
  // component is live, and nothing here reasons about directories or errno:
  // the slot answers a reason and this maps it to a status. The **Clip sweep**
  // is stopped only once there is a pair to install (`swapComponent`).
  //
  // **Every refusal leaves the staged folder gone**, so a retry is a fresh
  // attempt and not a repair. Success echoes the whole report, the precedent
  // every write in the app keeps, so the screen redraws from truth rather than
  // re-fetching.
  router.post('/playback/component', async (req: Request, res: Response) => {
    const incoming = playback.receiveComponent();
    const taken = new Set<string>();
    /** A part that is neither half, or a second of one that already arrived. */
    let stray = false;

    const onFile: OnFilePart = async (_name, filename, part) => {
      const binary = componentBinary(filename);
      if (binary === null || taken.has(binary)) {
        stray = true;
        part.resume();
        return;
      }
      taken.add(binary);
      await incoming.take(binary, part);
    };

    try {
      await readBody(req, onFile);
    } catch {
      incoming.discard();
      res.status(400).json({ error: 'Body must be multipart/form-data' });
      return;
    }

    if (stray) {
      incoming.discard();
      res.status(400).json({ error: STRAY_PART });
      return;
    }
    if (taken.size < 2) {
      incoming.discard();
      res.status(400).json({ error: MISSING_HALF });
      return;
    }

    // The slot discards its own staging folder on every refusal, which is why
    // there is nothing to take back here.
    const outcome = await swapComponent(() => incoming.install());
    if (!outcome.ok) {
      const refused = REFUSALS[outcome.reason];
      res.status(refused.status).json({ error: refused.error });
      return;
    }

    res.json(playback.capabilities());
  });

  // The ✕ on the **Component row**: the **Uploaded component** taken back out
  // and the **Default component** resolved again underneath it.
  //
  // It **echoes the same shape the capability read answers**, with the
  // fallen-back report in it. A `204` was rejected for exactly that reason:
  // the screen redraws from truth rather than re-fetching, and the two reads
  // cannot disagree. No body travels the other way either — there is one
  // uploaded component and the server knows which.
  //
  // Nothing here reasons about directories or errno either: the slot answers a
  // reason through `playback` and this maps it to a status. The **Clip sweep**
  // makes way for it as it does for the upload.
  router.delete('/playback/component', async (_req: Request, res: Response) => {
    const outcome = await swapComponent(() => playback.removeComponent());
    if (!outcome.ok) {
      const refused = REMOVE_REFUSALS[outcome.reason];
      res.status(refused.status).json({ error: refused.error });
      return;
    }

    res.json(playback.capabilities());
  });

  // The household's settings, the default already applied by the repository,
  // so no client has to know what it is. Read by the Playback card's two
  // pills, _Preferred subtitle language_ and _Preferred audio language_, and
  // by the player's opening read, which picks its audio and subtitle tracks.
  router.get('/settings', (_req: Request, res: Response) => {
    const settings: Settings = storage.settings();
    res.json(settings);
  });

  // The preferred subtitle language — a **Single-signal write** on the
  // favorite / watched / rating precedent, one route per setting so the
  // roadmap's auto-on adds a sibling and not a shape. Not through
  // `writeSignal`: there is no movie to look up and no 404 to answer. A
  // valid body is exactly a non-empty string; membership in the **Language
  // pool** is not checked — a display vocabulary, not a constraint — and
  // writing the value already held is a harmless `200`. The echo is what was
  // stored, so an optimistic pill reconciles against the row.
  router.post('/settings/subtitle-language', (req: Request, res: Response) => {
    const { value } = req.body as { value?: unknown };
    if (typeof value !== 'string' || value.length === 0) {
      res.status(400).json({ error: 'Body must be { value: string }' });
      return;
    }

    storage.setSubtitleLanguage(value);
    res.json({ value });
  });

  // The **Preferred audio language** — the subtitle language's twin, the same
  // Single-signal write under the same rules.
  router.post('/settings/audio-language', (req: Request, res: Response) => {
    const { value } = req.body as { value?: unknown };
    if (typeof value !== 'string' || value.length === 0) {
      res.status(400).json({ error: 'Body must be { value: string }' });
      return;
    }

    storage.setAudioLanguage(value);
    res.json({ value });
  });

  // **Ultrawide margins** — the subtitle language's sibling, the same
  // Single-signal write. A valid body is exactly a boolean: the string
  // "true", 1 and null are refused rather than coerced, so a loose client
  // cannot flip the household's frame by accident.
  router.post('/settings/ultrawide-margins', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setUltrawideMargins(value);
    res.json({ value });
  });

  // _Fill in ratings from TMDB_ — the third preference, the same
  // Single-signal write and the same refusal of anything but a boolean.
  router.post('/settings/tmdb-ratings', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setTmdbRatings(value);
    res.json({ value });
  });

  // _Show video quality_: the `tmdb-ratings` route's twin, the same
  // Single-signal write and the same refusal of anything but a boolean.
  router.post('/settings/quality-tags', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setQualityTags(value);
    res.json({ value });
  });

  // _First genre only_ (**Lead genre only**): the `tmdb-ratings` route's
  // twin, the same Single-signal write and refusal of anything but a boolean.
  router.post('/settings/lead-genre-only', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setLeadGenreOnly(value);
    res.json({ value });
  });

  // _Half-star rating filter_ (**Half-star bands**): the `lead-genre-only`
  // route's twin, the same Single-signal write and refusal of anything but a
  // boolean.
  router.post('/settings/half-star-bands', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setHalfStarBands(value);
    res.json({ value });
  });

  // _Moving backdrop_: the same Single-signal write and refusal of anything
  // but a boolean. On, it starts the **Clip sweep**, off it stops it, and
  // answers without waiting for either.
  router.post('/settings/moving-backdrop', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }

    storage.setMovingBackdrop(value);
    void (value ? clipSweep.start() : clipSweep.stop());
    res.json({ value });
  });

  // The **Start tab**: the `tmdb-ratings` route's sibling, the same
  // Single-signal write. A valid body is exactly one of the **Library tabs**,
  // so a different case, an unknown name and a non-string are refused rather
  // than coerced, and the refusal names the list it checked.
  router.post('/settings/start-tab', (req: Request, res: Response) => {
    const { value } = (req.body ?? {}) as { value?: unknown };
    if (!isLibraryTab(value)) {
      res
        .status(400)
        .json({ error: `Body must be { value: ${LIBRARY_TABS.join(' | ')} }` });
      return;
    }

    storage.setStartTab(value);
    res.json({ value });
  });

  // The **Row view** of each **Library tab**: `start-tab`'s siblings, one
  // Single-signal write per tab, refusing anything but one of `ROW_VIEWS`.
  const rowViewWrites = [
    ['/settings/movie-row-view', storage.setMovieRowView],
    ['/settings/series-row-view', storage.setSeriesRowView],
  ] as const;
  for (const [path, write] of rowViewWrites) {
    router.post(path, (req: Request, res: Response) => {
      const { value } = (req.body ?? {}) as { value?: unknown };
      if (!isRowView(value)) {
        res
          .status(400)
          .json({ error: `Body must be { value: ${ROW_VIEWS.join(' | ')} }` });
        return;
      }

      write(value);
      res.json({ value });
    });
  }

  // The series add's **Show folder pick**: the **Show folder read** of the
  // folder the dialog answered, or one sentence per refusal.
  router.get('/show-folder', async (req: Request, res: Response) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '';
    const answer = await importer.readShowFolder(path);
    if (answer.kind === 'refused') {
      res.status(400).json({ error: SHOW_FOLDER_REFUSALS[answer.refusal] });
      return;
    }
    res.json(answer.read);
  });

  // The movie add's **Film folder read**: the picked video's film's art and
  // tracks, all empty for no film. A path not absolute or of no video kind
  // is refused by `foundPathRefusal`.
  router.get('/film-folder', async (req: Request, res: Response) => {
    const video = typeof req.query.video === 'string' ? req.query.video : '';
    const refused = foundPathRefusal(video, 'video');
    if (refused !== null) {
      res.status(400).json({ error: refused });
      return;
    }
    res.json(await importer.readFilmFolder(video));
  });

  // The **Playlists**, in the order made.
  router.get('/playlists', (_req: Request, res: Response) => {
    res.json(storage.listPlaylists());
  });

  // Make a **Playlist**: `400` for a body that is not one or a blank name,
  // `404` for a title the library doesn't hold, `409` for a name in use, with
  // nothing written on any of them. The `409`'s sentence is the name dialog's.
  router.post('/playlists', (req: Request, res: Response) => {
    const read = playlistBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const making = storage.addPlaylist(read.value);
    switch (making.kind) {
      case 'unknown-title':
        res.status(404).json({ error: 'No such title in the library' });
        return;
      case 'name-taken':
        res.status(409).json({ error: NAME_TAKEN });
        return;
      case 'made':
        res.status(201).json(making.playlist);
    }
  });

  router.get('/playlists/:id', (req: Request<{ id: string }>, res) => {
    const playlist = storage.getPlaylist(req.params.id);
    if (playlist === null) {
      res.status(404).json({ error: `No playlist ${req.params.id}` });
      return;
    }
    res.json(playlist);
  });

  // Put a whole **Playlist** back, for an _Undo_: `400` for a body that is not
  // one or whose id isn't the route's, `409` for a name another has taken
  // since, with nothing written on either. One deleted since is made again.
  // Answers it as stored, a title deleted meanwhile left out.
  router.put('/playlists/:id', (req: Request<{ id: string }>, res) => {
    const { id } = req.params;
    const read = wholePlaylistBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    if (read.value.id !== id) {
      res.status(400).json({ error: `The playlist's id is not ${id}` });
      return;
    }
    const restoring = storage.restorePlaylist(read.value);
    switch (restoring.kind) {
      case 'name-taken':
        res.status(409).json({ error: NAME_TAKEN });
        return;
      case 'restored':
        res.json(restoring.playlist);
    }
  });

  // Delete a **Playlist**, answering it as it was, for an _Undo_: `404` for one
  // not held. No title and no file goes with it.
  router.delete('/playlists/:id', (req: Request<{ id: string }>, res) => {
    const before = storage.deletePlaylist(req.params.id);
    if (before === null) {
      res.status(404).json({ error: `No playlist ${req.params.id}` });
      return;
    }
    res.json({ before });
  });

  // Write a **Playlist**'s whole list of items, or nothing: `400` for a list
  // that is not one or names an item twice, `404` for an unknown playlist or
  // title. Answers the playlist as it was and the detail as it is.
  router.put('/playlists/:id/items', (req: Request<{ id: string }>, res) => {
    const read = playlistItemsBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const saving = storage.savePlaylistItems(req.params.id, read.value);
    switch (saving.kind) {
      case 'unknown-playlist':
        res.status(404).json({ error: `No playlist ${req.params.id}` });
        return;
      case 'unknown-title':
        res.status(404).json({ error: 'No such title in the library' });
        return;
      case 'saved': {
        const { before, detail } = saving;
        const answer: PlaylistItemsAnswer = { before, detail };
        res.json(answer);
      }
    }
  });

  // Rename a **Playlist**, answering the name as stored: `400` for a body that
  // is not one or a blank name, `404` for an unknown playlist, `409` for a name
  // another has, with nothing written on any of them.
  router.post('/playlists/:id/name', (req: Request<{ id: string }>, res) => {
    const read = playlistNameBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const renaming = storage.savePlaylistName(req.params.id, read.value);
    switch (renaming.kind) {
      case 'unknown-playlist':
        res.status(404).json({ error: `No playlist ${req.params.id}` });
        return;
      case 'name-taken':
        res.status(409).json({ error: NAME_TAKEN });
        return;
      case 'renamed':
        res.json({ value: read.value });
    }
  });

  // Turn a **Playlist**'s **Loop** on or off: exactly a boolean or `400`, an
  // unknown playlist a `404`, and the echo.
  router.post('/playlists/:id/loop', (req: Request<{ id: string }>, res) => {
    const { value } = req.body as { value?: unknown };
    if (typeof value !== 'boolean') {
      res.status(400).json({ error: 'Body must be { value: boolean }' });
      return;
    }
    if (!storage.savePlaylistLoop(req.params.id, value)) {
      res.status(404).json({ error: `No playlist ${req.params.id}` });
      return;
    }
    res.json({ value });
  });

  // Move a **Playlist**'s **Playlist cursor**, or clear it with `null`, and
  // stamp when it was last played: `400` for a body that is not one, `404` for
  // an unknown playlist, with nothing written on either.
  router.post('/playlists/:id/cursor', (req: Request<{ id: string }>, res) => {
    const read = playlistCursorBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    if (!storage.savePlaylistCursor(req.params.id, read.value)) {
      res.status(404).json({ error: `No playlist ${req.params.id}` });
      return;
    }
    res.json({ value: read.value });
  });

  // A playlist's **Removed from Continue**, the movie's route over the
  // playlist: exactly a boolean or `400`, an unknown playlist a `404`, and the
  // echo. One that is not started is accepted.
  router.post(
    '/playlists/:id/continue-removed',
    (req: Request<{ id: string }>, res) => {
      const { value } = req.body as { value?: unknown };
      if (typeof value !== 'boolean') {
        res.status(400).json({ error: 'Body must be { value: boolean }' });
        return;
      }
      if (!storage.setPlaylistContinueRemoved(req.params.id, value)) {
        res.status(404).json({ error: `No playlist ${req.params.id}` });
        return;
      }
      res.json({ value });
    }
  );

  // The listed **Library folder** a path lies under, or `null` — what the
  // movie add asks the moment a video is picked, to say whether Link can be.
  router.get('/library-folders/containing', (req: Request, res: Response) => {
    const path = typeof req.query.path === 'string' ? req.query.path : '';
    const listed =
      path === '' ? null : listedFolderOf(storage.libraryFolders(), path);
    res.json({ libraryFolderId: listed?.id ?? null });
  });

  // The **Library folders** list. `reachable` is the disk's answer, read
  // afresh on every list rather than stored, so a drive unplugged since the
  // add reads false on the next visit and true again once it is back, under
  // another letter too: the look comes first.
  router.get('/library-folders', async (_req: Request, res: Response) => {
    await relocate.lookForMoved();
    const listed = storage.libraryFolders();
    const folders: LibraryFolderView[] = await Promise.all(
      listed.map(async (folder) => ({
        ...folder,
        reachable: (await readableFolder(folder.path)) === 'readable',
        leftOut: storage.leftOut(folder.id).size,
      }))
    );
    res.json(folders);
  });

  // The **Library tree**'s one read, `media/`'s `libraryTree`: the roots,
  // each folder's reach read now, then every title A–Z, its paths absolute
  // and its **Linked files** read against the disk now. The clear's echo
  // reads the same tree. The look for a moved drive comes first, as the
  // list's does.
  router.get('/library-tree', async (_req: Request, res: Response) => {
    await relocate.lookForMoved();
    res.json(await libraryTree(storage, mediaPath));
  });

  // A Title folder's files, `media/`'s `titleFiles`: a movie's videos and
  // poster, a series' poster and its Season folders. `404` for an id that
  // kind does not hold.
  const titleFilesRoute =
    (kind: 'movie' | 'series') =>
    (req: Request<{ id: string }>, res: Response) => {
      const files = titleFiles(storage, kind, req.params.id);
      if (files === null) {
        res.status(404).json({ error: `No ${kind} ${req.params.id}` });
        return;
      }
      res.json(files);
    };
  router.get('/library-tree/movies/:id', titleFilesRoute('movie'));
  router.get('/library-tree/series/:id', titleFilesRoute('series'));

  // The bulk **Clear details** over a **Pick**, `media/`'s
  // `clearPickedDetails`: every picked title cleared, row first, then bytes,
  // best-effort, and the **Library tree** answered as it now stands. One
  // title's Clear is a one-title Pick. A body that isn't a Pick, or names no
  // title, is a `400`.
  router.post(
    '/library-tree/clear-details',
    async (req: Request, res: Response) => {
      const read = pickBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      res.json(await clearPickedDetails(storage, media, mediaPath, read.value));
    }
  );

  // The bulk **Delete** over a **Pick**, `media/`'s `deletePickedTitles`:
  // every picked title deleted as `DELETE /movies|series/:id` does it, its
  // originals left where they lie, and the **Library tree** answered as it
  // now stands. One title's Delete is a one-title Pick. A body that isn't a
  // Pick, or names no title, is a `400`.
  router.post('/library-tree/delete', async (req: Request, res: Response) => {
    const read = pickBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    res.json(await deletePickedTitles(storage, media, mediaPath, read.value));
  });

  // Add one folder: `201` with it, or `200` with the listed one it
  // **Relocated**; `400` for no path, a relative one or one that is not a
  // readable directory, `409` for a folder that is, is inside or holds one
  // already listed or the media directory, and while a sync is live. Every refusal is one sentence.
  router.post('/library-folders', async (req: Request, res: Response) => {
    if (refusedMidSync(res, 'Add the folder')) {
      return;
    }
    const { path } = (req.body ?? {}) as { path?: unknown };
    const admission = await admitFolder(
      storage,
      typeof path === 'string' ? path : '',
      mediaPath
    );
    switch (admission.kind) {
      case 'added':
        res.status(201).json(admission.folder);
        return;
      case 'relocated':
        res.status(200).json(admission.folder);
        return;
      case 'refused': {
        const { status, error } = FOLDER_REFUSALS[admission.refusal];
        res.status(status).json({ error });
        return;
      }
      case 'clash':
        res.status(409).json({ error: clashSentence(admission.clash) });
    }
  });

  // Remove one folder: its titles stay, forgetting only where they came from.
  // A folder a Linked video plays from is refused in one sentence, and any
  // folder while a sync is live.
  router.delete('/library-folders/:id', (req: Request, res: Response) => {
    if (refusedMidSync(res, 'Remove the folder')) {
      return;
    }
    const removal = storage.removeLibraryFolder(String(req.params.id));
    switch (removal.kind) {
      case 'removed':
        res.status(204).end();
        return;
      case 'not-found':
        res
          .status(404)
          .json({ error: 'That folder is not in your library folders.' });
        return;
      case 'in-use':
        res.status(409).json({ error: inUseSentence(removal.titles) });
    }
  });

  // **Bring back**: forget the folder's **Left-out videos**, so the next
  // run adds them again. `204` whether or not it held any, `409` while a sync
  // is live.
  router.delete(
    '/library-folders/:id/left-out',
    (req: Request, res: Response) => {
      if (refusedMidSync(res, 'Bring them back')) {
        return;
      }
      storage.bringBack(String(req.params.id));
      res.status(204).end();
    }
  );

  // A **Folder scan** over the folders its **Scan scope** picks: `201` with
  // the run's first snapshot, `400` with none listed or, for `new`, none new,
  // `409` while a **Current run** is scanning or importing — one in review is
  // let go, as _Finish_ would have.
  router.post('/library-folders/scan', async (req: Request, res: Response) => {
    const read = folderScanBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    // `enrich` is only carried on the run, as a sheet import's is.
    const { enrich, mode, scope } = read.value;
    const listed = storage.libraryFolders();
    if (listed.length === 0) {
      res.status(400).json({ error: 'Add a library folder to scan first.' });
      return;
    }
    if (foldersToScan(listed, scope).length === 0) {
      res.status(400).json({ error: 'No new folders to scan.' });
      return;
    }
    try {
      await lookBeforeRun();
      // Read again: the look may have re-pointed one.
      const folders = foldersToScan(storage.libraryFolders(), scope);
      res.status(201).json(await importer.scan(folders, enrich, mode));
    } catch (error) {
      if (error instanceof ImportBusyError) {
        res.status(409).json({ error: busySentence() });
        return;
      }
      res.status(500).json({ error: 'Could not start the scan' });
    }
  });

  // A **Library sync** over every linked folder: `201` with its first
  // snapshot, `400` for a body it can't read or with no folder listed, `409`
  // while a sync, a Folder scan or an import is live. The look for a moved
  // drive comes first, as before the other two starts.
  router.post('/sync', async (req: Request, res: Response) => {
    const { source } = (req.body ?? {}) as { source?: unknown };
    if (source !== 'folders') {
      res.status(400).json({ error: 'Nothing to sync from was given.' });
      return;
    }
    try {
      await lookBeforeRun();
      const outcome = await sync.start({ source });
      switch (outcome.kind) {
        case 'started':
          res.status(201).json(outcome.run);
          return;
        case 'no-folders':
          res.status(400).json({ error: 'Add a library folder first.' });
          return;
        case 'busy':
          res.status(409).json({ error: busySentence() });
      }
    } catch (error) {
      if (error instanceof ImportBusyError) {
        res.status(409).json({ error: busySentence() });
        return;
      }
      res.status(500).json({ error: 'Could not start the sync' });
    }
  });

  // The **Current sync** and the **Last sync**, each `null` when there is none:
  // a state rather than a failure.
  router.get('/sync/current', (_req: Request, res: Response) => {
    res.json(sync.current());
  });

  // _Cancel_: `204` once the title in flight has stopped, and with no run to
  // stop as well, since the state asked for is so.
  router.post('/sync/current/cancel', async (_req: Request, res: Response) => {
    try {
      await sync.cancel();
      res.status(204).end();
    } catch {
      res.status(500).json({ error: 'Could not cancel the sync. Try again.' });
    }
  });

  router.get('/sync/last', (_req: Request, res: Response) => {
    res.json(sync.last());
  });

  // Every press on the **Last sync**'s **Problems** is refused while a run is
  // live, `409`, before its body is read. A read of one is not a press.
  router.post(
    ['/sync/problems/:name', '/sync/problems/:id/:name'],
    (req: Request, res: Response, next: NextFunction) => {
      if (!sync.running()) {
        next();
        return;
      }
      // A Resolve's body is still arriving, and nothing is going to read it.
      req.resume();
      refuseRunning(new SyncRunningError(), res);
    }
  );

  // The two bulk presses on the **Last sync**'s **Problems**: _Skip_, one or
  // many, and _Import all as guessed_. Each answers the run, an id it does not
  // hold passed over; `404` when no sync has finished. The presses on one
  // Problem are beside the import's.
  router.post('/sync/problems/dismiss', (req: Request, res: Response) => {
    const read = problemIdsBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const run = sync.dismiss(read.value);
    if (run === null) {
      res.status(404).json({ error: NO_SYNC_YET });
      return;
    }
    res.json(run);
  });

  router.post(
    '/sync/problems/import-guessed',
    async (req: Request, res: Response) => {
      const read = problemIdsBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      if (sync.last() === null) {
        res.status(404).json({ error: NO_SYNC_YET });
        return;
      }
      try {
        for (const id of read.value) {
          await sync.importGuessed(id);
        }
      } catch (error) {
        if (refuseRunning(error, res)) {
          return;
        }
        res.status(500).json({ error: 'Could not import those folders' });
        return;
      }
      res.json(sync.last());
    }
  );

  // The two presses on a TMDB match of the **Last sync**. `match` saves the
  // details of the one picked: `204`. `search` asks TMDB for a title as typed:
  // `200` with the Problem as it now stands. Each `400` for a body it can't
  // read, `404` for a Problem not there or whose title is gone, `422` and `503`
  // for what TMDB answered, the Problem kept.
  router.post(
    '/sync/problems/:id/match',
    async (req: Request<{ id: string }>, res: Response) => {
      const { id } = req.params;
      const { tmdbId } = (req.body ?? {}) as { tmdbId?: unknown };
      if (typeof tmdbId !== 'number' || !Number.isInteger(tmdbId)) {
        res.status(400).json({ error: 'A match names its TMDB id' });
        return;
      }
      try {
        const outcome = await sync.pickMatch(id, tmdbId);
        if (outcome.kind === 'picked') {
          res.status(204).end();
        } else if (outcome.kind === 'not-found') {
          res.status(404).json({ error: noSuchProblem(id) });
        } else {
          const { status, error } = MATCH_REFUSALS[outcome.kind];
          res.status(status).json({ error });
        }
      } catch {
        res.status(500).json({ error: 'Could not save that match' });
      }
    }
  );

  router.post(
    '/sync/problems/:id/search',
    async (req: Request<{ id: string }>, res: Response) => {
      const { id } = req.params;
      const { query } = (req.body ?? {}) as { query?: unknown };
      if (typeof query !== 'string' || query.trim().length === 0) {
        res.status(400).json({ error: 'A search names its query' });
        return;
      }
      try {
        const outcome = await sync.searchMatch(id, query);
        if (outcome.kind === 'ok') {
          res.json(outcome.problem);
        } else if (outcome.kind === 'not-found') {
          res.status(404).json({ error: noSuchProblem(id) });
        } else {
          const { status, error } = MATCH_REFUSALS[outcome.kind];
          res.status(status).json({ error });
        }
      } catch {
        res.status(500).json({ error: 'Could not search TMDB' });
      }
    }
  );

  // The TMDB key, the `enrichment/` domain's. `GET /api/settings` is not
  // widened: the key is the maintainer's, not a household preference, and the
  // player never reads it.
  router.get('/tmdb/key', (_req: Request, res: Response) => {
    res.json({ key: enrichment.key() });
  });

  // The test and the save in one: `200 { key }` and stored only when TMDB
  // accepts it; `400` empty, `422` refused, `503` unreachable — a refused or
  // unreachable key leaves the stored one as it was.
  router.post('/tmdb/key', async (req: Request, res: Response) => {
    const { key } = (req.body ?? {}) as { key?: unknown };
    const outcome = await enrichment.saveKey(key);
    if (outcome.kind === 'saved') {
      res.json({ key: outcome.key });
      return;
    }
    const refused = KEY_REFUSALS[outcome.kind];
    res.status(refused.status).json({ error: refused.error });
  });

  // The setup's and the Settings row's read: the **EnrichmentSummary**. An
  // empty library answers zeros; offline means the server's own probe of
  // TMDB went unanswered. `?since=<ISO>` asks for the added window too.
  router.get('/enrichment', async (req: Request, res: Response) => {
    const since = queryString(req.query.since);
    res.json(await enrichment.summary(since === '' ? undefined : since));
  });

  // A **Sync**: `201` with the **Current enrichment run** it started, which
  // goes on behind the answer; the screen polls `current` from there.
  router.post('/enrichment', async (req: Request, res: Response) => {
    const body = startEnrichmentBody(req.body);
    if (!body.ok) {
      res.status(400).json({ error: body.error });
      return;
    }
    const outcome = await enrichment.start(body.value);
    if (outcome.kind === 'started') {
      res.status(201).json(outcome.run);
      return;
    }
    const refused = START_REFUSALS[outcome.kind];
    res.status(refused.status).json({ error: refused.error });
  });

  router.get('/enrichment/current', (_req: Request, res: Response) => {
    const run = enrichment.current();
    if (run === null) {
      res.status(404).json({ error: 'No sync is running' });
      return;
    }
    res.json(run);
  });

  // _Stop_: `204` whether or not a run is held — the requests in flight are
  // aborted and the run dropped; every row already written stays.
  router.post('/enrichment/current/cancel', (_req: Request, res: Response) => {
    enrichment.cancel();
    res.status(204).end();
  });

  // The review's **Decisions**. A search answers `200` with the Decision as it
  // now stands — candidates, or the box kept with its line.
  router.post(
    '/enrichment/current/decisions/:id/search',
    async (req: Request<{ id: string }>, res: Response) => {
      const { query } = (req.body ?? {}) as { query?: unknown };
      if (typeof query !== 'string' || query.trim().length === 0) {
        res.status(400).json({ error: 'A search names its query' });
        return;
      }
      const outcome = await enrichment.search(req.params.id, query);
      if (outcome.kind === 'ok') {
        res.json(outcome.decision);
        return;
      }
      const refused = DECISION_REFUSALS[outcome.kind];
      res.status(refused.status).json({ error: refused.error });
    }
  );

  // A pick: `204`, the film written through the same path as a Confident one.
  router.post(
    '/enrichment/current/decisions/:id/pick',
    async (req: Request<{ id: string }>, res: Response) => {
      const { tmdbId } = (req.body ?? {}) as { tmdbId?: unknown };
      if (typeof tmdbId !== 'number' || !Number.isInteger(tmdbId)) {
        res.status(400).json({ error: 'A pick names its TMDB id' });
        return;
      }
      const outcome = await enrichment.pick(req.params.id, tmdbId);
      if (outcome.kind === 'picked') {
        res.status(204).end();
        return;
      }
      const refused = DECISION_REFUSALS[outcome.kind];
      res.status(refused.status).json({ error: refused.error });
    }
  );

  // _Apply choices_: `204`, the chosen side of each **Field conflict**
  // written; `400` for choices that are not a map of field to `mine`/`tmdb`,
  // `404` for a conflict that is not held.
  router.post(
    '/enrichment/current/decisions/:id/apply',
    async (req: Request<{ id: string }>, res: Response) => {
      const choices = conflictChoicesBody(req.body);
      if (!choices.ok) {
        res.status(400).json({ error: choices.error });
        return;
      }
      const outcome = await enrichment.apply(req.params.id, choices.value);
      if (outcome.kind === 'applied') {
        res.status(204).end();
        return;
      }
      const refused = DECISION_REFUSALS[outcome.kind];
      res.status(refused.status).json({ error: refused.error });
    }
  );

  // _Skip all_ beside a chosen kind: the ids read by `enrichmentBody`, a
  // refusal its sentence and the domain never asked; then each id the run
  // holds let go and an unknown one passed over, nothing written, and the
  // whole snapshot answered so the review redraws from the echo. `404` with
  // no run.
  router.post(
    '/enrichment/current/decisions/dismiss',
    (req: Request, res: Response) => {
      const read = decisionIdsBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      if (enrichment.current() === null) {
        res.status(404).json({ error: 'No sync is running' });
        return;
      }
      for (const id of read.value) {
        enrichment.dismiss(id);
      }
      res.json(enrichment.current());
    }
  );

  // _Skip_: `204`, the row off the list and nothing written; `404` for none.
  router.delete(
    '/enrichment/current/decisions/:id',
    (req: Request<{ id: string }>, res: Response) => {
      if (!enrichment.dismiss(req.params.id)) {
        res.status(404).json({ error: 'No such decision' });
        return;
      }
      res.status(204).end();
    }
  );

  // A **Season choice** taken: `200` with that season's choice, its poster
  // replaced; `400` for a body with no string `path`, read before the domain
  // is asked, or a path the season does not offer; `404` without a
  // single-series run holding that season, `503` when TMDB was not reached —
  // the poster left as it was — and `500` when it could not be stored.
  router.post(
    '/enrichment/current/seasons/:season/poster',
    async (req: Request<{ season: string }>, res: Response) => {
      const season = /^\d+$/.test(req.params.season)
        ? Number(req.params.season)
        : Number.NaN;
      const read = seasonPosterBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      const outcome = await enrichment.chooseSeasonPoster(
        season,
        read.value.path
      );
      if (outcome.kind === 'chosen') {
        res.json(outcome.choice);
        return;
      }
      const refused = SEASON_POSTER_REFUSALS[outcome.kind];
      res.status(refused.status).json({ error: refused.error });
    }
  );

  // The **Storage report** — `{ mediaPath, bytesUsed, movieCount }` — three
  // reads the router already holds, composed; nothing new is injected. The
  // media path is resolved to absolute at request time — even one the server
  // was started with as `./media` — so the card names a place on the disk and
  // not a place relative to a process. **Space used** is walked afresh on every
  // visit, never memoised: a directory walk per Settings visit, on the
  // maintainer's screen, is the price of a number that is never stale. The two
  // counts of one library disagree by exactly a **Stranded folder** — its
  // bytes count, its title does not.
  router.get('/storage', async (_req: Request, res: Response) => {
    const absoluteMediaPath = resolve(mediaPath);
    const report: StorageReport = {
      mediaPath: absoluteMediaPath,
      bytesUsed: await spaceUsed(absoluteMediaPath),
      movieCount: storage.countMovies(),
    };
    res.json(report);
  });

  // **Factory reset**: everything FamilyFlix made, erased. Composed here over
  // the five domains it touches (`DELETE /movies/:id`'s precedent) rather than
  // as a unit of its own. The order is the point. The two `409`s come first,
  // so a running import or Sync erases nothing and writes nothing. Then what
  // is pending is written: the **Layout fill** first, then the **Library
  // sheet**, so the sheet sees what the fill wrote and a Decision settled
  // just before the reset comes back on the round trip. Then the **Clip
  // sweep** is stopped, and the two `409`s are asked again: a run can have
  // started during the waits. From there to the erase nothing is awaited, so
  // neither a run nor a cut gets in between. The Sync in review is let go,
  // the library's rows go in one transaction, the media root is emptied and
  // kept, and the uploaded component is taken back with its outcome ignored:
  // a component in use is no reason to refuse a reset already done. The import
  // in review is let go last. The sweep starts again only if the reset was
  // refused after its stop. The **Library folders** on disk are never touched:
  // nothing here knows where they are any more.
  router.post('/reset', async (_req: Request, res: Response) => {
    const refuse = (reason: keyof typeof RESET_REFUSALS): void => {
      const { status, error } = RESET_REFUSALS[reason];
      res.status(status).json({ error });
    };

    const running = runBeforeReset();
    if (running !== null) {
      refuse(running);
      return;
    }

    await layoutFill.flush();
    await importer.flushSheets();
    await clipSweep.stop();
    const startedSince = runBeforeReset();
    if (startedSince !== null) {
      void clipSweep.start();
      refuse(startedSince);
      return;
    }
    enrichment.cancel();
    try {
      storage.reset();
    } catch {
      void clipSweep.start();
      refuse('failed');
      return;
    }
    media.emptyRoot();
    // The slot answers an outcome and never throws; a refusal — nothing
    // uploaded, or a component in use — leaves the erase standing.
    playback.removeComponent();
    await importer.cancel();
    sync.forget();

    res.status(204).end();
  });

  // What the player is told before a byte arrives: which path the film takes,
  // and how long it runs.
  //
  // The duration is read from the **file**, never from the movie record's
  // `runtimeMinutes` — that column is rounded metadata and a film is allowed to
  // arrive without one, so a scrubber built on it would have nothing to draw
  // for half the library. The client never asks the media element either, which
  // is the rule that makes seeking a converted film possible at all.
  //
  // Two ways of having nothing to answer, kept apart on purpose. A file that is
  // not there — or a stored path that escaped the managed media directory,
  // which gets deliberately the same answer — is the same 404 the stream route
  // gives, and it is what the missing-file notice is reached through. A file
  // that is there but that nothing installed can decode is a different
  // sentence: a 200 carrying `cannot-play`, which is the notice that says so.
  // Collapsing them would tell the family a file is missing while it sits on
  // the disk in front of them.
  //
  // **Nothing about the path is written down.** The file is read every time, so
  // installing a better component makes old films play with no re-import, no
  // migration, and no stale row to invalidate.
  //
  // The three routes that open a file — `/playback`, `/stream` and
  // `/subtitles/:subtitleId` — are one set of handlers mounted twice, under
  // `/movies` and `/episodes`, over a lookup of the **Stored path**. Only
  // the lookup and the noun in a refusal differ.
  //
  // The two watch writes — `/resume` and `/watched` — are mounted the same
  // way: the body check, the rounding and the echo are written once below, and
  // only the lookup and the mutators differ per kind.
  const playables: PlayableRoutes[] = [
    {
      kind: 'movie',
      or404: (id, res) => movieOr404(storage, id, res),
      setResumePosition: (id, seconds) =>
        storage.setResumePosition(id, seconds),
      // The dedicated mutators rather than `updateMovie`: `markWatched` also
      // zeroes the resume position by documented convention, and un-marking
      // does not hand it back.
      setWatched: (id, value) =>
        value ? storage.markWatched(id) : storage.markUnwatched(id),
    },
    {
      kind: 'episode',
      or404: (id, res) => episodeOr404(storage, id, res)?.episode ?? null,
      setResumePosition: (id, seconds) =>
        storage.setEpisodeResumePosition(id, seconds),
      setWatched: (id, value) => {
        storage.setEpisodeWatched(id, value);
      },
    },
  ];
  for (const {
    kind,
    or404: playableOr404,
    setResumePosition,
    setWatched,
  } of playables) {
    router.get(
      `/${kind}s/:id/playback`,
      async (req: Request<{ id: string }>, res) => {
        const { id } = req.params;
        const playable = playableOr404(id, res);
        if (!playable) {
          return;
        }

        // The drive may be back under another letter: one look, and the video
        // is resolved again below, before any `503`.
        if (playback.videoFile(playable).kind === 'unreachable') {
          await relocate.lookForMoved();
        }

        const file = videoFileOrRefusal(playback, playable, kind, id, res);
        if (file === null) {
          return;
        }

        res.json(playback.read(file));
      }
    );

    // The movie's bytes, for the player's `<video>`.
    //
    // The URL carries an **id, never a path**: the file is resolved from the
    // movie's stored `videoPath` and verified to sit under the managed media
    // directory before anything is opened, so a row is trusted no further than a
    // URL would be. `sendFile` is what serves it — it answers a `Range` request
    // with a 206 and a `Content-Range`, which is the whole of the seeking the
    // browser's own transport needs, and it names the content type from the
    // extension so the element can decide it can play it.
    //
    // Both ways of having nothing to send answer a JSON 404 rather than Express's
    // HTML page, for the reason `/movies/:id` does: the client reads that body to
    // tell "gone" from "went wrong". A stored path that escaped the media
    // directory gets deliberately the same answer as a file that is simply
    // absent — what is or is not on this disk is not something the API reports
    // back. And a read that fails after the headers are gone is an answer too:
    // the connection ends, and the process stays up to serve the next request,
    // because a maintainer's library will have gaps.
    //
    // A film nothing installed can decode is a **415** rather than a 404: there is
    // a file, and sending bytes no browser can read would leave the element
    // stalling over a picture that never arrives.
    //
    // A converted film is a **live stream**. It is piped rather than sent, it is
    // named `video/mp4` whatever the file on disk was called — an element told
    // `video/x-matroska` refuses bytes it could have played — and **the child is
    // killed the moment the client goes**, which is the one thing on this route
    // with no HTTP answer to it: a family movie night must not leave transcodes
    // running.
    //
    // Its headers are **held until the first byte**, which is what makes a
    // **Failed conversion** answerable at all. `setHeader` does not send them —
    // the first write does — so the moment the conversion is known to have
    // produced nothing is still a moment at which a status can be chosen, and it
    // gets a **500**. Without that hold the answer is a 200 with an empty body,
    // the element never fires `playing`, and the player says "Getting this film
    // ready…" for the rest of the evening. It is not the 415 below: that one is
    // known *before* any bytes, from the probe, and says the format cannot be
    // decoded at all.
    //
    // `?t=` is the **Stream offset**: the second a converted film is wanted from,
    // because a live stream has no byte ranges for the element to seek in. It is
    // read **before the path is chosen**, so a URL that is not a position gets the
    // same 400 whatever the film turns out to be — "direct play ignores `?t=`" is
    // about a position it has no use for, not about accepting a value that is not
    // one. A second the film does not have is a **416**, and neither refusal
    // spawns anything: a conversion started over an unreachable second produces
    // no bytes and never ends.
    router.get(`/${kind}s/:id/stream`, (req: Request<{ id: string }>, res) => {
      const { id } = req.params;

      const offsetSeconds = streamOffset(req.query.t);
      if (offsetSeconds === null) {
        res
          .status(400)
          .json({ error: 'Query t must be a position in seconds, from 0' });
        return;
      }

      // `?a=` is the **Audio track index**, read before the path is chosen as
      // `t` is; absent means 0, so a plain URL plays exactly as it did.
      const audioTrack = audioTrackQuery(req.query.a);
      if (audioTrack === null) {
        res
          .status(400)
          .json({ error: 'Query a must be an audio track number, from 0' });
        return;
      }

      const playable = playableOr404(id, res);
      if (!playable) {
        return;
      }

      const file = videoFileOrRefusal(playback, playable, kind, id, res);
      if (file === null) {
        return;
      }

      const plan = playback.stream(file, offsetSeconds, audioTrack);

      if (plan.path === 'no-track') {
        res.status(404).json({ error: `No audio track ${audioTrack}: ${id}` });
        return;
      }

      if (plan.path === 'cannot-play') {
        res
          .status(415)
          .json({ error: `Cannot play the video file for ${kind}: ${id}` });
        return;
      }

      if (plan.path === 'past-end') {
        res
          .status(416)
          .json({ error: `The film ends before ${offsetSeconds}s: ${id}` });
        return;
      }

      if (plan.path === 'direct') {
        // `send` refuses any absolute path with a dot segment, and on Linux
        // `~/.config/...` and the AppImage's `/tmp/.mount_...` both have one;
        // the path is the library's, never the URL's, so dotfiles are allowed.
        res.sendFile(file, { dotfiles: 'allow' }, (error) => {
          if (error && !res.headersSent) {
            noVideoFile(res, kind, id);
          } else if (error) {
            res.end();
          }
        });
        return;
      }

      const { stdout } = plan.conversion;

      // `close` fires on a finished response as well as an abandoned one, which is
      // why `kill` has to be safe to call twice. Registering it before a byte
      // moves is what makes it true for a client that gives up immediately.
      res.on('close', () => plan.conversion.kill());

      // A **Failed conversion**: the process was started and produced nothing at
      // all. `res.headersSent` is what makes the two cases one function — before
      // the first byte there is still a status to choose, and after it the
      // response is already a film and `pipeline` below owns the teardown.
      const failedToStart = () => {
        if (!res.headersSent) {
          res
            .status(500)
            .json({ error: `Could not start playback for ${kind}: ${id}` });
        }
      };

      // Every way a conversion can die before it produces a frame arrives on one
      // of these two events, and there is no third: the pipe broke, or the
      // process ended having written nothing.
      stdout.once('error', failedToStart);
      stdout.once('readable', () => {
        const first = stdout.read() as Buffer | null;

        // `readable` fires at the end of a stream as well as on data, and `read`
        // answers `null` for the end. That is the whole signal — the conversion
        // ran and wrote nothing.
        if (first === null) {
          failedToStart();
          return;
        }

        res.setHeader('Content-Type', 'video/mp4');
        res.write(first);
        // `pipeline` rather than `pipe`: it tears both ends down together and
        // hands the failure here, where a client who walked away mid-film is a
        // normal end to a request rather than an unhandled error that takes the
        // process with it.
        pipeline(stdout, res, () => undefined);
      });
    });

    // One **Subtitle**'s **Cue list**, for the **Subtitle overlay**.
    //
    // The second route here that opens a file rather than serializing a row, and
    // it addresses it the same way: a **movie id and a subtitle id, never a
    // path**. The file is resolved from the subtitle row's stored `path` and
    // checked to sit under the managed media directory before anything is read,
    // because a subtitles table is not trusted any further than a video path is.
    //
    // The pair is the address, not the subtitle id alone: a track is looked up
    // among *this* movie's rows, so an id belonging to another film opens nothing.
    //
    // What comes back says nothing about which of the four formats the file was.
    // That is the whole point of the four parsers, and this is the seam a caller
    // actually sees.
    //
    // The interesting status is the one that is *not* an error. A file that will
    // not parse answers `200 []`: the row was there and the file was there, so
    // there is nothing missing to report — the film simply plays on with no
    // subtitles. Collapsing that into a 404 would make a malformed `.ass`
    // indistinguishable from a deleted one, and the family would see the same
    // nothing either way while the maintainer lost the difference.
    router.get(
      `/${kind}s/:id/subtitles/:subtitleId`,
      (req: Request<{ id: string; subtitleId: string }>, res) => {
        const { id, subtitleId } = req.params;
        const playable = playableOr404(id, res);
        if (!playable) {
          return;
        }

        const subtitle = playable.subtitles.find(
          (track) => track.id === subtitleId
        );
        if (!subtitle) {
          res.status(404).json({ error: `Unknown subtitle: ${subtitleId}` });
          return;
        }

        const file = playback.subtitleFile(subtitle.path);
        if (file === null) {
          res
            .status(404)
            .json({ error: `No subtitle file for subtitle: ${subtitleId}` });
          return;
        }

        res.json(playback.cues(file));
      }
    );

    // The **Watch tick**: where the film had got to when the player last looked.
    //
    // A single-signal write whose value is a number, so this route's own share
    // is the shape of that number: a finite, non-negative count of seconds. Nought is in — a film wound back to the
    // start is a real position to store — and everything else a `value` key can
    // carry is out, rejected before anything is written.
    //
    // The rounding is the route's job rather than every caller's, because
    // `resume_position_seconds` is an INTEGER column and a resume position is
    // spoken in whole seconds (`Resume · 30:40`), while the player reports the
    // **Absolute position** as the element gives it, fraction and all. What is
    // echoed is therefore what was stored, not what was sent — the echo's whole
    // purpose is to be the truth about the row.
    //
    // It dispatches to `setResumePosition`, which stamps `last_watched_at` and so
    // reorders the Continue Watching row. That stamp is why the player writes
    // nothing until the family has actually watched something: this route stores
    // whatever it is told, and *when* to tell it is `useWatchReporter`'s.
    //
    // An episode's is the same rule over the episodes table, and a movie's id
    // is an unknown episode.
    router.post(`/${kind}s/:id/resume`, (req: Request<{ id: string }>, res) => {
      const { value } = req.body as { value?: unknown };
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        res
          .status(400)
          .json({ error: 'Body must be { value: number }: seconds, from 0' });
        return;
      }
      const { id } = req.params;
      if (!playableOr404(id, res)) {
        return;
      }
      const seconds = Math.round(value);
      setResumePosition(id, seconds);
      res.json({ value: seconds });
    });

    // The watched toggle — the detail page's badge, the season page's box and
    // the player's finish and _Play now_ all write through it. Watched forgets
    // the resume position, unwatched keeps it.
    router.post(
      `/${kind}s/:id/watched`,
      (req: Request<{ id: string }>, res) => {
        const { value } = req.body as { value?: unknown };
        if (typeof value !== 'boolean') {
          res.status(400).json({ error: 'Body must be { value: boolean }' });
          return;
        }
        const { id } = req.params;
        if (!playableOr404(id, res)) {
          return;
        }
        setWatched(id, value);
        res.json({ value });
      }
    );
  }

  // **Bulk import**'s start: the sheet the **Setup step** names, as JSON, and
  // the **Current run**'s first snapshot back — the run reads every listed
  // **Library folder**. A refusal names what it refuses on —
  // `400 { error, field: 'sheet' | 'folders' }` — because the screen draws the
  // reason under the sheet field or the folders group; a run that already
  // exists is a `409`. Both are decided by the importer; this route only tells
  // the two kinds of refusal apart and answers a body that names no sheet
  // before the domain is asked.
  router.post('/import', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { sheetPath?: unknown };
    const { sheetPath } = body;

    if (typeof sheetPath !== 'string' || sheetPath.trim() === '') {
      res
        .status(400)
        .json({ error: 'No spreadsheet was given.', field: 'sheet' });
      return;
    }
    // `enrich` and the **Import mode**, read as the Folder scan's are.
    // `enrich` is only carried on the run: the import goes nowhere near TMDB.
    const read = importStartBody(body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const { enrich, mode } = read.value;

    try {
      await lookBeforeRun();
      res.status(201).json(await importer.start(sheetPath, enrich, mode));
    } catch (error) {
      if (error instanceof ImportStartError) {
        res.status(400).json({ error: error.message, field: error.field });
        return;
      }
      if (error instanceof ImportBusyError) {
        res.status(409).json({ error: busySentence() });
        return;
      }
      res.status(500).json({ error: 'Could not start the import' });
    }
  });

  // The **Current run**'s snapshot, polled every 500 ms by the **Run hook**
  // while the run is scanning or importing. A `404` is a state rather than a
  // failure: there has been no run yet.
  router.get('/import/current', (_req: Request, res: Response) => {
    const run = importer.current();
    if (run === null) {
      res.status(404).json({ error: 'No import is running' });
      return;
    }
    res.json(run);
  });

  // _Cancel import_: the run is discarded, not paused — `204` once the copy
  // in flight has been stopped and its folder taken back, and `current` is a
  // `404` from then on. With no run there is nothing to do, and that is still
  // a `204`: the screen asked for a state, and the state is now so.
  router.post(
    '/import/current/cancel',
    async (_req: Request, res: Response) => {
      try {
        await importer.cancel();
        res.status(204).end();
      } catch {
        res.status(500).json({ error: 'Could not cancel the import' });
      }
    }
  );

  // **Dismiss** — the **Review step**'s _Skip_ on a **Problem**: `204` with
  // nothing to say once it is gone from `current`. A `404` for an id that is
  // not there — a second Skip of the same one, an id that never was, or no
  // run at all — is the route's own, with a reason, so the screen can tell it
  // from a route that does not exist. The importer decides; this route only
  // turns its `false` into the status.
  router.delete(
    '/import/current/problems/:id',
    (req: Request<{ id: string }>, res: Response) => {
      if (!importer.dismiss(req.params.id)) {
        res.status(404).json({ error: noSuchProblem(req.params.id) });
        return;
      }
      res.status(204).end();
    }
  );

  // The bulk **Dismiss** — _Skip all_ on a **Review group** or beside a
  // chosen kind, and _Keep all mine_ beside `differs`: the ids read by
  // `importBody`, a refusal its sentence and the importer never asked; then
  // each id the run holds taken off and an unknown one passed over, and the
  // whole snapshot answered, so the screen redraws from the echo. `404` with
  // no run.
  router.post(
    '/import/current/problems/dismiss',
    (req: Request, res: Response) => {
      const read = problemIdsBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      if (importer.current() === null) {
        res.status(404).json({ error: 'No import is running' });
        return;
      }
      for (const id of read.value) {
        importer.dismiss(id);
      }
      res.json(importer.current());
    }
  );

  /**
   * A review press's {@link ReviewOutcome} answered: `204` once imported,
   * `200` with the row redrawn, and a refusal through `PROBLEM_REFUSALS`.
   */
  const answerReview = (
    res: Response,
    id: string,
    outcome: ReviewOutcome
  ): void => {
    switch (outcome.kind) {
      case 'imported':
        res.status(204).end();
        return;
      case 'redrawn':
        res.json(outcome.problem);
        return;
      case 'not-found':
        res
          .status(PROBLEM_REFUSALS['not-found'])
          .json({ error: noSuchProblem(id) });
        return;
      case 'refused':
        res.status(PROBLEM_REFUSALS.refused).json({ error: outcome.error });
        return;
    }
  };

  // The four presses on one Problem are the same over either run: an import's,
  // and the **Last sync**'s, where the comments' importer is the sync.
  const pressed = [
    ['/import/current/problems', importer],
    ['/sync/problems', sync],
  ] as const;
  for (const [problems, review] of pressed) {
    // _Apply choices_ on a `differs` row: the body read by `importBody` — a
    // refusal is its sentence and the importer is never asked — then the
    // importer writes the sheet's side of each field chosen so and takes the
    // Problem off. Its `false` is the `404`, the Skip's own.
    router.post(
      `${problems}/:id/apply`,
      (req: Request<{ id: string }>, res: Response) => {
        const read = sheetChoicesBody(req.body);
        if (!read.ok) {
          res.status(400).json({ error: read.error });
          return;
        }
        if (!review.apply(req.params.id, read.value)) {
          res.status(404).json({ error: noSuchProblem(req.params.id) });
          return;
        }
        res.status(204).end();
      }
    );

    // _Take out of library_ on a `missing` row: the importer takes the title
    // out and the Problem off. Its `false`, a Problem not there or not
    // `missing`, is the Skip's own `404`; a write that throws is a `500` with a
    // sentence. The route never learns what a take-out deletes.
    router.post(
      `${problems}/:id/take-out`,
      (req: Request<{ id: string }>, res: Response) => {
        let taken: boolean;
        try {
          taken = review.takeOutMissing(req.params.id);
        } catch {
          res.status(500).json({ error: 'Could not take that title out' });
          return;
        }
        if (!taken) {
          res.status(404).json({ error: noSuchProblem(req.params.id) });
          return;
        }
        res.status(204).end();
      }
    );

    // A press on an `ambiguous` row's **Folder picker**: the body read by
    // `importBody`, then the importer imports the row from that **Candidate
    // folder** — `204` — or redraws it as the folder's `no-video` or `failed`
    // Problem, or a held film's `differs` — `200` with it. Its refusal is the `400`, in its words; a row
    // not there the `404`, the Skip's own.
    router.post(
      `${problems}/:id/pick`,
      async (req: Request<{ id: string }>, res: Response) => {
        const read = pickFolderBody(req.body);
        if (!read.ok) {
          res.status(400).json({ error: read.error });
          return;
        }
        try {
          answerReview(
            res,
            req.params.id,
            await review.pick(req.params.id, read.value)
          );
        } catch {
          res.status(500).json({ error: 'Could not import from that folder' });
        }
      }
    );

    // _Import as_ on a `no-row` row: the importer imports the folder under the
    // title and year a **Folder scan** would give it — `204` — or redraws the
    // row as the folder's `no-video` or `failed` Problem — `200` with it, the
    // pick's own answers. A row not there, one already gone among them, is the
    // `404`, the Skip's own.
    router.post(
      `${problems}/:id/import`,
      async (req: Request<{ id: string }>, res: Response) => {
        try {
          answerReview(
            res,
            req.params.id,
            await review.importGuessed(req.params.id)
          );
        } catch {
          res.status(500).json({ error: 'Could not import that folder' });
        }
      }
    );
  }

  // _Import all as guessed_ beside a chosen `no-row`: the ids read as the bulk
  // dismiss reads them, then each asked of the importer's `importGuessed` in
  // order under the run's **Import mode** — a row that redraws stays as its
  // new problem, an id not held is passed over — and the whole snapshot
  // answered, so the screen redraws from the echo. `404` with no run.
  router.post(
    '/import/current/problems/import-guessed',
    async (req: Request, res: Response) => {
      const read = problemIdsBody(req.body);
      if (!read.ok) {
        res.status(400).json({ error: read.error });
        return;
      }
      if (importer.current() === null) {
        res.status(404).json({ error: 'No import is running' });
        return;
      }
      try {
        for (const id of read.value) {
          await importer.importGuessed(id);
        }
      } catch {
        res.status(500).json({ error: 'Could not import those folders' });
        return;
      }
      res.json(importer.current());
    }
  );

  // A _Resolve_ is the same over either run: an import's, and the **Last
  // sync**'s, which alone asks whether a held title already plays its video,
  // since a stored row may be days old.
  const resolved = [
    {
      problems: '/import/current/problems',
      review: importer,
      refusesHeld: false,
    },
    { problems: '/sync/problems', review: sync, refusesHeld: true },
  ] as const;
  type Resolving = (typeof resolved)[number];

  /** The **Held video** rule's sentence for the videos a Resolve links. */
  const heldAmong = (
    { refusesHeld }: Resolving,
    videos: readonly ResolveFile[]
  ): string | null => {
    if (!refusesHeld) {
      return null;
    }
    const folders = storage.libraryFolders();
    return heldVideoRefusal(
      storage,
      videos.map((slot) =>
        'found' in slot ? placeFoundVideo(folders, slot.found, 'link') : null
      )
    );
  };

  // The **Series Resolve**: the body of an `unplaced` Problem, or of a held
  // show's `failed` one, is the series form, read by `seriesFormBody` as the
  // edit reads it: an episode's video is the `episodeVideo` part that follows
  // its field, else its `videoPath`, which
  // here is a **Found file** under a Library folder. The importer creates the
  // series or joins the held one; the refusals are the film resolve's, plus a
  // number the held series has. The **Frame fill** starts on the series
  // answered, a join's included, and the `201` does not wait for it.
  const resolveSeries = async (
    req: Request<{ id: string }>,
    res: Response,
    id: string,
    resolving: Resolving
  ): Promise<void> => {
    const { onFile, uploads } = collectEpisodeUploads(media, (before) =>
      media.reserveFolder(
        onlyField(before, 'title')?.trim() ?? '',
        yearSpan(onlyField(before, 'year')?.trim() ?? '')?.year ?? null
      )
    );
    const rollback = (): void => {
      if (uploads.folder !== null) {
        media.removeFolder(uploads.folder);
      }
    };

    let fields: Record<string, string[]>;
    try {
      fields = await readBody(req, onFile);
    } catch {
      rollback();
      res.status(400).json({ error: 'Body must be multipart/form-data' });
      return;
    }

    const read = readSeriesEditFields(
      fields,
      uploads,
      new Set(storage.listGenrePool().map((genre) => genre.name))
    );
    if (!read.ok) {
      rollback();
      res.status(read.status).json({ error: read.error });
      return;
    }

    const poster = resolveFileOf(
      uploads.poster,
      onlyField(fields, 'posterPath')
    );
    const backdrop = resolveFileOf(
      uploads.backdrop,
      onlyField(fields, 'backdropPath')
    );

    const held = heldAmong(
      resolving,
      read.episodes.map((episode) =>
        episode.freshVideo
          ? { stored: episode.video }
          : { found: episode.video }
      )
    );
    if (held !== null) {
      rollback();
      res.status(409).json({ error: held });
      return;
    }

    try {
      const series = await resolving.review.resolveSeries(id, {
        title: read.title,
        ...(read.year === undefined ? {} : { year: read.year }),
        ...(read.endYear === undefined ? {} : { endYear: read.endYear }),
        ...(read.creator === undefined ? {} : { creator: read.creator }),
        ...(read.synopsis === undefined ? {} : { synopsis: read.synopsis }),
        ...(read.rating === undefined ? {} : { rating: read.rating }),
        cast: read.cast,
        genres: read.genres,
        poster,
        backdrop,
        episodes: read.episodes.map((episode) => ({
          season: episode.season,
          number: episode.number,
          ...(episode.title === undefined ? {} : { title: episode.title }),
          video: episode.freshVideo
            ? { stored: episode.video }
            : { found: episode.video },
          // The held tracks an edit would send are Found files here.
          subtitles: [
            ...episode.heldTracks.map((track) => ({
              file: { found: track.path },
              language: track.language,
            })),
            ...episode.pickedTracks.map((track) => ({
              file: { stored: track.path },
              language: track.language,
            })),
          ],
        })),
      });
      // The Frame fill starts and is not waited for, as `POST /series` does.
      void frameFill.fill(series.id);
      res.status(201).json(series);
    } catch (error) {
      rollback();
      if (
        error instanceof ImportPathError ||
        error instanceof ResolveRefusedError
      ) {
        res.status(400).json({ error: error.message });
        return;
      }
      if (refuseRunning(error, res)) {
        return;
      }
      if (error instanceof ProblemNotFoundError) {
        res.status(404).json({ error: noSuchProblem(id) });
        return;
      }
      res.status(500).json({ error: 'Could not resolve the problem' });
    }
  };

  for (const resolving of resolved) {
    const { problems, review } = resolving;

    // The **Problem detail** _Resolve_ opens the form on: the problem, the
    // **Sheet row**, the matched **Source folder**, the candidates and the
    // folder's **Found files** as absolute paths under its **Library folder**. A
    // `404` with a reason for an id that is not there — dismissed, never was, or
    // no run — so the screen can tell it from a route that does not exist and
    // fall back to the plain Add context. The importer decides; this route only
    // turns its `null` into the status.
    router.get(
      `${problems}/:id`,
      (req: Request<{ id: string }>, res: Response) => {
        const detail = review.problem(req.params.id);
        if (detail === null) {
          res.status(404).json({ error: noSuchProblem(req.params.id) });
          return;
        }
        res.json(detail);
      }
    );

    // _Save & continue_: the **Movie form**'s own multipart encoding, read by
    // the same reader the two movie routes use. A **Found file** arrives as the
    // path field the edit route already reads for a **Stored file**
    // (`videoPath`, `posterPath`, `backdropPath`, `subtitlePath`), a picked one
    // as bytes in the part beside it; the two are told apart exactly as the
    // edit tells them apart, so nothing about the encoding is this route's own. Since log 48 the
    // two adds take a found path too; the **Loopback guard** is what keeps a
    // path-accepting route off the network. What is this route's own is where a
    // path may point: the importer reads from under the **Library folders** listed
    // now and nowhere else, and a path outside them is a `400` with
    // nothing copied — not the film named inside one beside it either.
    //
    // **Every refusal takes the bytes this request wrote with it**, on the
    // add's rule rather than the edit's: a resolve is a new movie, so the folder
    // holds nothing older than this request. `201` with the movie once the
    // importer has copied, added and dismissed; `404` for a problem that is not
    // there, before the body is read where that is knowable and after it where
    // the problem went during the upload.
    router.post(
      `${problems}/:id/resolve`,
      async (req: Request<{ id: string }>, res: Response) => {
        const { id } = req.params;
        const problem = review.problem(id);
        if (problem === null) {
          // The body is still arriving and nothing here is going to read it.
          req.resume();
          res.status(404).json({ error: noSuchProblem(id) });
          return;
        }
        if (opensSeriesResolve(problem)) {
          await resolveSeries(req, res, id, resolving);
          return;
        }

        const { onFile, uploads } = collectUploads(media, (before) =>
          media.reserveFolder(
            onlyField(before, 'title')?.trim() ?? '',
            optionalYear(onlyField(before, 'year')) ?? null
          )
        );

        /** Take back everything this request put on disk. */
        const rollback = (): void => {
          if (uploads.folder !== null) {
            media.removeFolder(uploads.folder);
          }
        };

        let fields: Record<string, string[]>;
        try {
          fields = await readBody(req, onFile);
        } catch {
          rollback();
          res.status(400).json({ error: 'Body must be multipart/form-data' });
          return;
        }

        const read = readMovieFields(
          fields,
          uploads,
          new Set(storage.listGenrePool().map((genre) => genre.name))
        );
        if (!read.ok) {
          rollback();
          res.status(read.status).json({ error: read.error });
          return;
        }
        const { title, year, director, synopsis, rating, cast, genres } = read;

        const video = resolveFileOf(
          uploads.video,
          onlyField(fields, 'videoPath')
        );
        if (video === null) {
          // The form's own gate, held on the wire: a title and a film. Unlike
          // the add, a resolve with no film behind it is not a row this route
          // writes — the whole point of the problem was a film to be found.
          rollback();
          res.status(400).json({ error: 'Body must carry a video' });
          return;
        }
        const poster = resolveFileOf(
          uploads.poster,
          onlyField(fields, 'posterPath')
        );
        const backdrop = resolveFileOf(
          uploads.backdrop,
          onlyField(fields, 'backdropPath')
        );

        // The tracks, paired by the body reader exactly as the edit's are — and
        // read the other way: a path here is a **Found file** under a Library
        // folder, not a file the library holds.
        const subtitles: ResolveForm['subtitles'] = subtitleRows(
          fields,
          uploads,
          read.languages
        ).map((row) => ({
          file: 'stored' in row ? { stored: row.stored } : { found: row.path },
          language: row.language,
        }));

        const held = heldAmong(resolving, [video]);
        if (held !== null) {
          rollback();
          res.status(409).json({ error: held });
          return;
        }

        try {
          res.status(201).json(
            await review.resolve(id, {
              title,
              year: year ?? null,
              director: director ?? null,
              synopsis: synopsis ?? null,
              rating: rating ?? null,
              cast,
              genres,
              video,
              poster,
              backdrop,
              subtitles,
            })
          );
        } catch (error) {
          // The importer has already taken its own folder back — which is this
          // request's folder when it stored bytes — and the rollback here is
          // for the case where it never got as far as opening one.
          rollback();
          if (error instanceof ImportPathError) {
            res.status(400).json({ error: error.message });
            return;
          }
          if (refuseRunning(error, res)) {
            return;
          }
          if (error instanceof ProblemNotFoundError) {
            res.status(404).json({ error: noSuchProblem(id) });
            return;
          }
          res.status(500).json({ error: 'Could not resolve the problem' });
        }
      }
    );
  }

  // The **Export summary**, read on the **Export dialog**'s open — its rule
  // is `exportSummary`'s, handed the home folder and the clock. Nothing is
  // injected for the export — there is no run, no state and no cancel — so
  // the summary and the export sit on `storage` and `media` directly.
  router.get('/export', async (_req: Request, res: Response) => {
    res.json(await exportSummary(storage, homedir(), new Date()));
  });

  // The **Export** itself: the body read by `exportBody`, then what it writes
  // (every title, or only the **Pick**'s) chosen by `exportContent` and handed
  // to `writeExport`, which makes the **Export folder** under the requested
  // name inside the destination. `201` with the folder it wrote, `400 { error }`
  // for a malformed body, `400 { error, field }` for a refused destination or
  // name — each worded through `EXPORT_REFUSALS` — and `500` with the
  // stopped-partway sentence around the writer's reason for anything else.
  router.post('/export', async (req: Request, res: Response) => {
    const read = exportBody(req.body);
    if (!read.ok) {
      res.status(400).json({ error: read.error });
      return;
    }
    const outcome = await writeExport(
      media,
      read.value,
      exportContent(storage, read.value.pick)
    );
    if (outcome.kind === 'refused') {
      const { status, field, error } = EXPORT_REFUSALS[outcome.refusal];
      res.status(status).json({ error, field });
      return;
    }
    if (outcome.kind === 'failed') {
      res.status(500).json({
        error: `The export stopped partway: ${outcome.reason}. Nothing was left behind.`,
      });
      return;
    }
    const result: ExportResult = {
      folder: outcome.folder,
      movieCount: outcome.movieCount,
      seriesCount: outcome.seriesCount,
    };
    res.status(201).json(result);
  });

  // Posters and backdrops straight off disk. Serves nothing until an import
  // populates the managed media directory; cards fall back to their gradient
  // until then.
  //
  // Revalidation, by decision (design log 72, Q13): `max-age=0` with an ETag
  // and `Last-Modified`, so every visit asks and a held picture answers a
  // bodiless 304. No cache lifetime: a picture rewritten in place (a fit by
  // the **Art sweep**, a replaced poster) keeps its url, and its new size and
  // time are a new ETag, so it is never drawn stale across starts.
  router.use('/images', express.static(mediaPath, { index: false }));

  return router;
}
