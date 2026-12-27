import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { setImmediate as nextTurn } from 'node:timers/promises';
import {
  basename,
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
} from 'node:path';

import type { FrameFill } from '../../enrichment/createFrameFill/createFrameFill';
import type {
  HeldTitle,
  LibraryStorage,
  StoredLibraryFolder,
} from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import type {
  FilmScan,
  FolderScan,
  LeftOutReason,
  SubtitleFound,
} from '../../media/readTitleFolder/readTitleFolder';
import {
  folderKeyOf,
  sameFolderKey,
  spellFolderKey,
} from '../../media/folderKeyOf/folderKeyOf';
import {
  walkLibraryFolder,
  type WalkedTitle,
} from '../../media/walkLibraryFolder/walkLibraryFolder';
import type { Playback } from '../../playback/createPlayback/createPlayback';
import { spellEpisodeTag } from '../../media/episodeTag/episodeTag';
import { derivedVideoFacts } from '../../playback/derivedVideoFacts/derivedVideoFacts';
import { spellLinkedVideo } from '../../playback/linkedVideoPath/linkedVideoPath';
import {
  numberShow,
  type ShowEpisode,
  type ShowScan,
} from '../numberShow/numberShow';
import { heldByVideo } from '../heldByVideo/heldByVideo';
import { listedFolderOf } from '../listedFolderOf/listedFolderOf';
import { MATCH_REASON, matchRows, type Match } from '../matchRows/matchRows';
import { filmSourceOf, sourceFileOf } from '../placeFilmFolder/placeFilmFolder';
import {
  filmWithCells,
  rowCellFiles,
  showWithCells,
  type RowCellFiles,
} from '../pathCellFills/pathCellFills';
import { problemIdOf } from '../problemIdOf/problemIdOf';
import { isForeignSheet, sheetHashOf } from '../sheetHashOf/sheetHashOf';
import { sheetRootOf } from '../sheetRootOf/sheetRootOf';
import { sourceFolderOf } from '../sourceFolderOf/sourceFolderOf';
import { placeFoundVideo } from '../placeFoundVideo/placeFoundVideo';
import { heldSeriesValues, heldValues } from '../heldValues/heldValues';
import {
  chosenSheetFill,
  movieSheetPatch,
  seriesSheetPatch,
} from '../plannedSheetFill/plannedSheetFill';
import {
  FILL_ONLY_FIELDS,
  marksResumePoint,
  marksWatched,
  SHEET_RESUME_POINT_SECONDS,
  planSheetFields,
  type SheetFill,
} from '../planSheetFields/planSheetFields';
import type { LibrarySheet } from '../createLibrarySheet/createLibrarySheet';
import {
  isTitleRow,
  readSheet,
  skipLine,
  type SheetRow,
  type SheetSkip,
} from '../readSheet/readSheet';
import type { LayoutFill } from '../createLayoutFill/createLayoutFill';
import {
  readShowFolder,
  type ShowFolderAnswer,
} from '../readShowFolder/readShowFolder';
import { readFilmFolder } from '../readFilmFolder/readFilmFolder';
import { titleKey } from '../titleKey/titleKey';
import type {
  CandidateFolder,
  ImportField,
  ImportMode,
  FilmFolderRead,
  ImportProblem,
  ImportProblemDetail,
  ImportRun,
  LogKind,
  Movie,
  NewMovie,
  NewSeries,
  NewSubtitle,
  ProblemKind,
  Series,
  SheetChoices,
  SheetDifference,
  StoredVideo,
  TitleReference,
} from '@/types';
import { SHEET_FIELDS } from '@/types';
import { isLiveRun } from '@/utils/isLiveRun/isLiveRun';

/**
 * A start refused before any run exists, naming what it refuses on — the
 * sheet field, or the **Library folders** group when none is listed — and the
 * screen draws the reason under that one. The route answers it as
 * `400 { error, field }`.
 */
export class ImportStartError extends Error {
  constructor(
    readonly field: ImportField,
    message: string
  ) {
    super(message);
    this.name = 'ImportStartError';
  }
}

/**
 * A start refused because a **Current run** already exists. One run at a
 * time, in memory: the route answers it as `409`.
 */
export class ImportBusyError extends Error {
  constructor() {
    super('An import is already running.');
    this.name = 'ImportBusyError';
  }
}

/**
 * A **Found file** named outside every **Library folder** listed now, or a
 * folder itself, or a path climbing out of one through `..`.
 * Refused before anything is copied: the resolve route is the one surface in
 * the app that accepts a path, and the listed folders are the whole of what
 * it may be pointed at. The route answers it as `400`.
 */
export class ImportPathError extends Error {
  constructor(readonly path: string) {
    super('That file is not under a library folder.');
    this.name = 'ImportPathError';
  }
}

/**
 * A **Problem** that is not there — one already dismissed, one that never was,
 * or no run at all. The route answers it as `404`.
 */
export class ProblemNotFoundError extends Error {
  constructor(readonly id: string) {
    super(`No such problem: ${id}`);
    this.name = 'ProblemNotFoundError';
  }
}

/**
 * One of the form's **File slots** as _Save & continue_ sends it back: a
 * **Found file** — the absolute path the scan found it at, under a Library
 * folder — or a file the route has already stored from bytes, as its
 * **Stored path**.
 */
export type ResolveFile = { found: string } | { stored: string };

/**
 * The **Movie form** as _Save & continue_ sends it: the fields as the maintainer
 * left them — not the sheet's, which only prefilled them — with every filled
 * slot a {@link ResolveFile}. The film is not optional: the form's own gate is
 * a title and a film, and the route refuses a body with neither before this
 * is built.
 */
export interface ResolveForm {
  title: string;
  year: number | null;
  director: string | null;
  synopsis: string | null;
  rating: number | null;
  cast: string[];
  genres: string[];
  video: ResolveFile;
  poster: ResolveFile | null;
  backdrop: ResolveFile | null;
  subtitles: { file: ResolveFile; language: string }[];
}

/**
 * A **Series Resolve** the importer will not write — a number the held series
 * already has. Refused before anything is copied; the route answers it as
 * `400`, its message naming the number.
 */
export class ResolveRefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ResolveRefusedError';
  }
}

/** One **Episode file row** of the **Series Resolve**, as _Save & continue_ sends it. */
export interface ResolveEpisode {
  season: number;
  number: number;
  title?: string;
  video: ResolveFile;
  subtitles: { file: ResolveFile; language: string }[];
}

/**
 * The series kind of the **Movie form** as the **Series Resolve** sends it:
 * the fields as the maintainer left them, the poster, the backdrop, and each
 * episode.
 */
export interface ResolveSeriesForm {
  title: string;
  year?: number;
  endYear?: number;
  creator?: string;
  synopsis?: string;
  rating?: number;
  cast: string[];
  genres: string[];
  poster: ResolveFile | null;
  backdrop: ResolveFile | null;
  episodes: ResolveEpisode[];
}

/**
 * What a press on a **Review step** row that imports a folder answers — an
 * outcome value, never a throw, as enrichment's `pick` answers:
 *
 * - `imported`: the title is in the library and the row is off;
 * - `redrawn`: the row became another **Problem** in its place — the folder's
 *   `no-video`, the `failed` its copy filed, or the `differs` of a film held
 *   by then — answered for the screen;
 * - `not-found`: no such row, or no run;
 * - `refused`: a press the importer will not take, in its own sentence,
 *   before anything is copied.
 */
export type ReviewOutcome =
  | { kind: 'imported' }
  | { kind: 'redrawn'; problem: ImportProblem }
  | { kind: 'not-found' }
  | { kind: 'refused'; error: string };

/**
 * What the API layer can ask the import domain for. Injected into the router
 * as the fifth argument the way `playback` and `media` are, so the route layer
 * never learns there is a spreadsheet. `start`, `scan`, `current`, `cancel`,
 * `dismiss`, `apply`, `pick`, `importGuessed`, `problem`, `resolve` and
 * `resolveSeries`. Each press is on the **Current run**'s Problems, or on
 * those `filed` when given: the **Last sync**'s, whatever run is current.
 */
/**
 * A run's **Problems** and what it knew when it filed each, by the Problem's
 * id: all a press on one needs, so it works with the run long gone. It is
 * plain JSON, and a press changes it in place.
 */
export interface FiledProblems {
  /** The **Import mode** a press places a video by. */
  mode: ImportMode;
  /**
   * A sheet run's **Sheet root**, where a Resolve's found art may also be
   * (log 68); `null` for a Folder scan, whose sheets lie in its folders.
   */
  sheetRoot: string | null;
  problems: ImportProblem[];
  /** One settled leaves `problems` alone: what it needed may stay here. */
  sources: Record<string, ProblemSource>;
  /** Each `differs` **Problem**'s held title and the sheet's side of it. */
  differing: Record<string, Differing>;
}

/** What a **Folder scan** that ran to its end came to, for its watcher. */
export interface ScanEnd {
  /** The titles it imported; a held show's new episodes are not one. */
  added: TitleReference[];
  /** The folders it read, neither skipped nor failed mid-read. */
  foldersRead: number;
  /** Every **Problem** it filed. */
  problems: ImportProblem[];
  /** What settling them needs, for the presses once the run is let go. */
  filed: FiledProblems;
  /**
   * Stamp the folders whose own sheet raised a `differs` still unsettled, and
   * record those sheets' hashes: called as the watcher's run finishes. Never
   * called for one cancelled first, so its sheets stay Foreign and the next
   * run raises the differences again.
   */
  recordDiffering(): void;
}

/**
 * What a **Folder scan** tells the **Library sync** that started it, as it
 * goes. Its videos are every one found in a **Title folder**, a **Left-out
 * video** among them; one is settled once it is linked, held already, left
 * out or on a **Problem**.
 */
export interface ScanWatch {
  /** A folder that could not be read is passed over. */
  skipped(folder: StoredLibraryFolder): void;
  /** The folder being read, and where in it the scan is, absolute. */
  reading(folder: StoredLibraryFolder, path: string): void;
  /** Every folder is walked: how many videos there are. */
  counted(videos: number): void;
  /** So many more of them are settled. */
  settled(videos: number): void;
  /** It ran to its end, or was cancelled: `null`. Told once, and last. */
  ended(end: ScanEnd | null): void;
}

/**
 * What a sheet run tells the **Library sync** that started it, over what a
 * **Folder scan** does: its rows as they are read, then its titles as they are
 * added.
 */
export interface SheetWatch extends ScanWatch {
  /** The sheet can be read, and has so many rows. Told before any folder is. */
  opened(rows: number): void;
  /** So many of its rows are read, a show's with its episodes'. */
  rowsRead(rows: number): void;
  /**
   * Every row is read: how many titles there are to add, with those a folder's
   * own sheet added first.
   */
  adding(titles: number): void;
  /** The title being placed. */
  title(title: string): void;
  /** One more title is added. One that fails never is: it is a **Problem**. */
  titleAdded(): void;
}

export interface Importer {
  /**
   * Start the **Current run** over a sheet and every listed **Library
   * folder**, and answer its first snapshot. Rejects with
   * {@link ImportStartError} for a sheet that does not exist, cannot be read,
   * is neither `.xlsx` nor `.csv` or has no title column, and on `folders`
   * when none is listed — before any run exists; with {@link ImportBusyError}
   * while a run is scanning or importing — a run in review is let go. `enrich`
   * is only carried on the run, for _Finish_ to read; `mode`, the **Import
   * mode**, is carried as `ImportRun.mode` to every import the run makes. A
   * `watch` is told how it goes, as {@link scan}'s is.
   */
  start(
    sheetPath: string,
    enrich?: boolean,
    mode?: ImportMode,
    watch?: SheetWatch
  ): Promise<ImportRun>;
  /** The **Current run**'s snapshot, or `null` when there is none. */
  current(): ImportRun | null;
  /**
   * Write every pending **Library sheet** now, settling once they are
   * written: what a **Factory reset** awaits before it erases the library.
   */
  flushSheets(): Promise<void>;
  /**
   * Discard the **Current run**: abort the copy in flight, roll that one
   * **Movie folder** back, keep every movie already added. `current` answers
   * `null` from the call on; the promise resolves once the run has stopped
   * and the folder is gone, so a start after it never races a rollback.
   * Nothing to do when there is no run.
   */
  cancel(): Promise<void>;
  /**
   * **Dismiss** a **Problem** — the **Review step**'s _Skip_: gone from the
   * snapshot, nothing imported for it, and `true` for having gone. `false`
   * for an id that is not there — one already dismissed, one that never was
   * — and when there is no run; the route turns that into its `404`.
   */
  dismiss(id: string, filed?: FiledProblems): boolean;
  /**
   * _Apply choices_ on a `differs` **Problem**: write the sheet's side of each
   * of its fields chosen `sheet`, keep the rest, and take the Problem off —
   * `true` for having gone. `false` for an id that is not there, and when
   * there is no run, writing nothing.
   */
  apply(id: string, choices: SheetChoices, filed?: FiledProblems): boolean;
  /**
   * _Take out of library_ on a `missing` **Problem**: the disk is asked again,
   * and a film whose video is back, or whose folder cannot be reached, is
   * kept, only the Problem coming off. Otherwise the film's rows go,
   * then its **Media folder** best-effort, as the movie Delete does, but with
   * no **Left-out video** recorded, so a put-back file is imported by the next
   * scan; and the Problem comes off. `true` for having gone, also when the
   * title was already deleted elsewhere (**Gone is gone**). A show's press
   * takes out only its gone episodes, checked again, or the whole show when
   * every episode is gone. `false` for an id not there or not `missing`, and
   * when there is no run, taking nothing out.
   */
  takeOutMissing(id: string, filed?: FiledProblems): boolean;
  /**
   * A press on an `ambiguous` **Problem**'s **Folder picker**: import the row
   * from one of its own **Candidate folders** and take the Problem off —
   * `imported`. A candidate holding no single video turns the row into that
   * folder's `no-video` Problem in its place, and a copy that fails into its
   * `failed` one — `redrawn`. A film the library holds at the press is linked
   * to the folder instead, as {@link importGuessed}'s is, and takes the row's
   * **Sheet fills**; its **Sheet differences** redraw the row as `differs`.
   * It takes turns with the _Import as_ presses. `not-found` for an id that is not there, and
   * when there is no run; `refused`, before anything is copied, for a folder
   * that is not a candidate or is under no Library folder listed now, and in
   * Link for a video that is no longer there.
   */
  pick(
    id: string,
    folder: string,
    filed?: FiledProblems
  ): Promise<ReviewOutcome>;
  /**
   * _Import as_ on a `no-row` **Problem**: import its folder under the row a
   * **Folder scan** would give it — `guessedRow` — and take the Problem off,
   * `imported`; a folder holding no single video, or a copy that fails, is
   * `redrawn` as {@link pick}'s are. A film the library holds at the press is
   * linked to the folder instead, **Found again** when its video is missing,
   * and answers `imported` with nothing added. Presses at once take turns, so
   * the second of two folders finds what the first added. `not-found` for an
   * id that is not there, for a Problem that is not a `no-row`, and when there
   * is no run; `refused` as {@link pick}'s are.
   */
  importGuessed(id: string, filed?: FiledProblems): Promise<ReviewOutcome>;
  /**
   * The **Problem detail** _Resolve_ prefills the form from: the problem, the
   * **Sheet row**, the **Source folder** it is about, the candidate folders
   * and the folder's **Found files** as absolute paths. `null` for an id that
   * is not there, and when there is no run.
   */
  problem(id: string, filed?: FiledProblems): ImportProblemDetail | null;
  /**
   * _Save & continue_: copy every **Found file** the form names in from under
   * the Library folders listed now, take a file the route already stored as
   * it is, add the movie by the form's own sequence and dismiss the problem. Rejects
   * with {@link ImportPathError} for a found path outside them — before
   * anything is copied — and with {@link ProblemNotFoundError} for a problem
   * that is not there; a copy that fails leaves no folder behind and keeps the
   * problem.
   */
  resolve(id: string, form: ResolveForm, filed?: FiledProblems): Promise<Movie>;
  /**
   * The **Series Resolve**'s _Save & continue_ on an `unplaced` Problem:
   * create the series, or join the one the Problem names, copying every
   * found video in from under the Library folders and recording each as its
   * **Source file**, then dismiss the problem. Rejects with
   * {@link ImportPathError}, {@link ResolveRefusedError} for a number the
   * held series has, and {@link ProblemNotFoundError}, each before anything
   * is copied.
   */
  resolveSeries(
    id: string,
    form: ResolveSeriesForm,
    filed?: FiledProblems
  ): Promise<Series>;
  /**
   * Start the **Current run** as a **Folder scan** over the listed **Library
   * folders**, in the order given, and answer its first snapshot. No sheet:
   * each film is named off its folder, each show off its Show folder. A folder
   * that cannot be reached is skipped with a **Warning line**. Rejects with
   * {@link ImportBusyError} while a run is scanning or importing — a run in
   * review is let go — and `enrich` is only carried. Under the **Import
   * mode** `link` a found film's video is recorded where it lies, a **Linked
   * video**, rather than copied in; `copy` when none is given. A `watch` is
   * told how it goes, until its one `ended`.
   */
  scan(
    folders: StoredLibraryFolder[],
    enrich?: boolean,
    mode?: ImportMode,
    watch?: ScanWatch
  ): Promise<ImportRun>;

  /**
   * The **Show folder read** of one absolute folder picked on the series add
   * — `readShowFolder`'s, so no route learns there is a walk — given the
   * listed Library folders and the held series on record at a folder.
   */
  readShowFolder(path: string): Promise<ShowFolderAnswer>;

  /**
   * The **Film folder read** of one absolute video picked on the movie add,
   * `readFilmFolder`'s: its film's art and tracks, all empty for no film.
   */
  readFilmFolder(video: string): Promise<FilmFolderRead>;
}

/** The sheet formats the reader opens, by extension. */
const SHEET_EXTENSIONS = ['.xlsx', '.csv'];

/**
 * How many **Log lines** a snapshot carries, newest kept. Enough that a large
 * library's first warnings are still there when the **Review step** draws the
 * log; bounded, because every poll carries the whole of it.
 */
export const LOG_CAP = 2000;

/** The reason strings the run fixes for the kinds the matcher does not give. */
const REASON = {
  noRow: "Folder isn't in the spreadsheet.",
  missingMeta:
    "Imported, but the row has no genre, so it won't appear in any genre row.",
  differs:
    'The spreadsheet has different values for fields you already filled in.',
} as const;

/** An `off-layout` **Problem**'s reason, by why the layout turned it away. */
const OFF_LAYOUT_REASON: Record<LeftOutReason, string> = {
  empty: 'Holds no video or Season folder.',
  mixed: 'Holds loose videos and Season folders.',
};

/** A `failed` **Problem**'s reason, for a **Title folder** the walk can't read. */
const UNREADABLE_REASON =
  'This folder could not be read, so nothing in it was checked.';

/** A `loose` **Problem**'s reason, naming the folder to make for its video. */
const looseReason = (root: string, video: string): string => {
  // Windows takes no folder name that ends in a dot or a space.
  const name = basename(video, extname(video)).replace(/[. ]+$/, '');
  return `This video is loose in ${root}. It needs its own folder, such as ${join(root, name)}. Make one, put the video in it, then sync again. FamilyFlix never moves your files.`;
};

/**
 * A `missing` title's _Take out_ press, in the row's own words: a film's, and
 * a show's with every episode gone.
 */
const TAKE_OUT_TITLE = 'Take out of library';

/**
 * The words of a `missing` show's _Take out_ press: the whole show with every
 * episode gone, else its count of gone episodes.
 */
const takeOutWords = (gone: number, total: number): string =>
  gone === total
    ? TAKE_OUT_TITLE
    : gone === 1
      ? 'Take out 1 episode'
      : `Take out ${count(gone)} episodes`;

/**
 * A **Problem** as the snapshot lists it, under the id its kind and what it is
 * `about` make — and, for one about a title the library holds, its owner: the
 * movie or the series.
 */
const problemOf = (
  kind: ProblemKind,
  about: string,
  title: string,
  reason: string,
  owner?: { movieId: string } | { seriesId: string }
): ImportProblem => ({
  id: problemIdOf(kind, about),
  kind,
  title,
  reason,
  ...owner,
});

/**
 * What the run knew when it filed a **Problem**, kept beside the snapshot for
 * the **Problem detail**: the **Sheet row**, if the problem is a row's; the
 * **Source folder** it is about — a `no-video`'s, a `failed`'s, a `no-row`'s,
 * an `ambiguous`'s first, none for a `no-folder`; and, for an `ambiguous`
 * alone, every folder it was weighing. Never on the snapshot itself: a
 * thousand scans on every poll would be the wire cost of a detail one form
 * reads once.
 */
export interface ProblemSource {
  row: SheetRow | null;
  folder: FilmScan | null;
  candidates: FilmScan[];
  /** A `missing` show's alone: the episodes the **Missing check** found gone. */
  gone?: string[];
  /** An `off-layout` Problem's alone: the Title folder the walk turned away. */
  dir?: string;
  /** A `no-folder` row's alone: the art its cells name under the Sheet root. */
  cells?: RowCellFiles;
}

/** A **Sheet row** as the detail carries it: the columns it has, and no nulls. */
const rowDetail = (row: SheetRow): ImportProblemDetail['row'] => ({
  title: row.title,
  genres: row.genres,
  ...(row.year === null ? {} : { year: row.year }),
  ...(row.director === null ? {} : { director: row.director }),
  ...(row.cast.length === 0 ? {} : { cast: row.cast }),
  ...(row.synopsis === null ? {} : { synopsis: row.synopsis }),
  ...(row.rating === null ? {} : { rating: row.rating }),
});

/** Paths in name order, as the **Problem detail** lists them. */
const inNameOrder = (paths: string[]): string[] =>
  [...paths].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/**
 * The **Found files** of one **Source folder**, as the form's slots take them.
 * Every video in `videos`, in name order; `video` only when the folder holds
 * exactly one: two is the `no-video` verdict, and the detail guesses no more
 * than the run did — the maintainer picks, on the **Found-file choice**.
 */
const filesOf = (scan: FilmScan): ImportProblemDetail['files'] => ({
  ...(scan.videos.length === 1 ? { video: scan.videos[0] } : {}),
  videos: inNameOrder(scan.videos),
  ...(scan.poster === null ? {} : { poster: scan.poster }),
  ...(scan.backdrop === null ? {} : { backdrop: scan.backdrop }),
  subtitles: scan.subtitles.map(({ path, language }) => ({ path, language })),
});

/**
 * The **Found files** a row no folder holds offers: the art its cells name
 * (log 68), and no video; nothing for a source with no cells read.
 */
const cellFilesOf = (
  cells: RowCellFiles | undefined
): ImportProblemDetail['files'] => ({
  videos: [],
  ...(cells === undefined || cells.poster === null
    ? {}
    : { poster: cells.poster }),
  ...(cells === undefined || cells.backdrop === null
    ? {}
    : { backdrop: cells.backdrop }),
  subtitles: (cells?.subtitles ?? []).map(({ path, language }) => ({
    path,
    language,
  })),
});

/** A series' Episode rows: those of `rows` naming its **Folder key**. */
const episodeRowsOf = (rows: readonly SheetRow[], key: string): SheetRow[] =>
  rows.filter(
    (row) => row.type === 'Episode' && sameFolderKey(row.folder, key)
  );

/** The Season poster a show's scan found for `season`, or `null`. */
const scannedSeasonPoster = (show: ShowScan, season: number): string | null =>
  show.seasons.find((scanned) => scanned.number === season)?.poster ?? null;

/** The episode a show's scan found by season and number, or `null`. */
const scannedEpisode = (
  show: ShowScan,
  season: number,
  episode: number
): ShowScan['episodes'][number] | null =>
  show.episodes.find(
    (scanned) => scanned.season === season && scanned.episode === episode
  ) ?? null;

/** The Still a show's scan found for an episode, or `null`. */
const scannedStill = (
  show: ShowScan,
  season: number,
  episode: number
): string | null => scannedEpisode(show, season, episode)?.still ?? null;

/** The tracks a show's scan found for an episode, or none. */
const scannedTracks = (
  show: ShowScan,
  season: number,
  episode: number
): SubtitleFound[] => scannedEpisode(show, season, episode)?.subtitles ?? [];

/**
 * The tracks of `found` whose language `held` holds none of, the first of
 * each language only: a track the **Layout fill** wrote out is never a
 * second copy.
 */
const lackingTracks = (
  held: readonly { language: string }[],
  found: readonly SubtitleFound[]
): SubtitleFound[] => {
  const languages = new Set(held.map((track) => track.language));
  return found.filter((track) => {
    if (languages.has(track.language)) {
      return false;
    }
    languages.add(track.language);
    return true;
  });
};

/** A held title and its Title folder's read, as `fillHeldFiles` fills it. */
type HeldFiles =
  | { kind: 'movie'; id: string; scan: FilmScan }
  | { kind: 'series'; id: string; show: ShowScan };

/**
 * One piece of art copied `into` managed storage, or `undefined` when there
 * is none or its copy failed and was remembered.
 */
type ArtCopy = (
  into: string,
  file: string | null
) => Promise<string | undefined>;

/** A series' Season and Episode rows: those of `rows` naming its **Folder key**. */
const partRowsOf = (rows: readonly SheetRow[], key: string): SheetRow[] =>
  rows.filter(
    (row) =>
      (row.type === 'Season' || row.type === 'Episode') &&
      sameFolderKey(row.folder, key)
  );

/**
 * An `ambiguous` **Problem**'s **Candidate folders**, as the **Folder picker**
 * draws them: each weighed scan's folder, once per path, in the order
 * weighed.
 */
const candidateFolders = (scans: FilmScan[]): CandidateFolder[] => [
  ...new Map(
    scans.map(
      (scan) =>
        [
          scan.dir,
          { path: scan.dir, name: scan.name, videos: scan.videos.length },
        ] as const
    )
  ).values(),
];

/** The sentences a review press is refused in, before anything is copied. */
const REFUSAL = {
  notCandidate: 'That folder is not one of the candidates.',
  unlisted: 'That folder is no longer under a Library folder.',
  gone: 'The video in that folder can’t be found any more.',
} as const;

/** A count as the prototype prints it: `1,234`. */
const count = (n: number): string => n.toLocaleString('en-US');

/**
 * What the sheet check answers: the rows, every skip the reader reported,
 * and the hash of the bytes they were read from.
 */
interface SheetRead {
  rows: SheetRow[];
  /** Each a **Log line** once the run exists, by `skipLine`. */
  skips: SheetSkip[];
  hash: string;
}

/**
 * Check the sheet before any run exists: it has to be there, be a file, be
 * one of the two formats, and have a title column. Answers the rows, which
 * the run will need anyway, so the file is read once — and the rows skipped
 * for a blank title, which the run logs once it exists.
 */
async function checkSheet(sheetPath: string): Promise<SheetRead> {
  if (!SHEET_EXTENSIONS.includes(extname(sheetPath).toLowerCase())) {
    throw new ImportStartError(
      'sheet',
      'That file isn’t a spreadsheet FamilyFlix can read. Choose an .xlsx or .csv file.'
    );
  }

  let bytes: Buffer;
  try {
    bytes = await readFile(sheetPath);
  } catch (error) {
    const code = (error as { code?: string }).code;
    throw new ImportStartError(
      'sheet',
      code === 'ENOENT'
        ? 'That spreadsheet could not be found.'
        : 'That spreadsheet could not be read.'
    );
  }

  const skips: SheetSkip[] = [];
  try {
    const rows = await readSheet(bytes, sheetPath, (skip) => {
      skips.push(skip);
    });
    return { rows, skips, hash: sheetHashOf(bytes) };
  } catch (error) {
    throw new ImportStartError(
      'sheet',
      error instanceof Error && error.message !== ''
        ? error.message
        : 'That spreadsheet could not be read.'
    );
  }
}

/**
 * What joins the two halves of a {@link filmKey}: NUL, because a title key
 * holds letters, digits and single spaces and a year holds digits, so nothing
 * in either half can collide with it. Spelled as the escape rather than typed
 * as the byte, so the source stays text to `grep` and to any editor that
 * folds control characters.
 */
const KEY_SEPARATOR = '\0';

/**
 * What tells a film already in the library apart from a row: its **Title
 * key** and its year, together. The same film under another spelling is the
 * same film; a key-equal film from another year is a remake, and imports.
 */
const filmKey = (title: string, year: number | null): string =>
  [titleKey(title), String(year ?? '')].join(KEY_SEPARATOR);

/** A title as the log names it: with its year when the row has one. */
const titleWithYear = (title: string, year: number | null): string =>
  year === null ? title : `${title} (${year})`;

/** An episode as the console names it: `Harbor & Vine · S01E03`. */
const episodeLabel = (title: string, { season, episode }: ShowEpisode) =>
  `${title} · ${spellEpisodeTag(season, episode)}`;

/** The reason a show's **Unplaced** videos are filed with: their count. */
const unplacedReason = (n: number): string =>
  n === 1 ? '1 episode needs a number' : `${count(n)} episodes need numbers`;

/** A `missing` Problem's reason: its video's file name. */
const missingReason = (videoPath: string): string =>
  `Its video, ${basename(videoPath)}, is no longer on disk.`;

/**
 * **Episode tags** as a list: the first three, _A, B and C_, then _and N
 * more_ for the rest.
 */
const tagList = (tags: readonly string[]): string => {
  const named = tags.slice(0, 3);
  const more = tags.length - named.length;
  if (more > 0) {
    return `${named.join(', ')} and ${count(more)} more`;
  }
  // A tag holds no comma, so the last one is where the list's _and_ goes.
  return named.join(', ').replace(/, ([^,]*)$/, ' and $1');
};

/**
 * A show's `missing` Problem's reason: its gone episodes' first three
 * **Episode tags**, in season-and-episode order, and how many more; or, with
 * every one of its `total` episodes gone, that none is on disk.
 */
const missingEpisodesReason = (gone: string[], total: number): string =>
  gone.length === total
    ? `None of its ${count(total)} episodes' videos are on disk.`
    : `${tagList(gone)} ${gone.length === 1 ? 'is' : 'are'} no longer on disk.`;

/** A show's one `failed` row's reason: the count and the first error. */
const failedShowReason = (n: number, first: string): string =>
  `${n === 1 ? '1 episode' : `${count(n)} episodes`} couldn't be copied: ${first}.`;

/** A show's one `failed` row's reason when only its art failed: the first. */
const failedArtReason = (file: string, first: string): string =>
  `Couldn't copy ${basename(file)}: ${first}.`;

/**
 * A **Show folder** as the matcher weighs it: a scan under the show's own
 * name and folder, holding its first episode — or its first **Unplaced**
 * video, so a show whose every video is unplaced still matches its row and
 * files only those — so the **Match rule** a film is held to is the one a
 * show is held to.
 */
const asMatchable = (show: ShowScan): FilmScan => ({
  dir: show.dir,
  name: show.name,
  videos: [
    ...show.episodes.map((episode) => episode.video),
    ...show.unplaced,
  ].slice(0, 1),
  poster: null,
  backdrop: null,
  subtitles: [],
});

/**
 * A matched show: the row that named it, and the show — and, when the show is
 * **Already in library**, the series it joins. `episodes` are the ones this
 * run imports: every numbered episode, less those the held series has.
 */
interface ShowMatch {
  row: SheetRow;
  show: ShowScan;
  held: HeldSeries | null;
  episodes: ShowEpisode[];
  /**
   * The sheet's Episode rows for the show, by its **Folder key**: none for an
   * unnamed show.
   */
  sheetEpisodes: SheetRow[];
  /**
   * The show's one `unplaced` **Problem**, once filed: the run names the
   * series on it when it creates one, so _Resolve_ joins it.
   */
  unplaced: ImportProblem | null;
  /**
   * What the held series' **Sheet fills** took this run, as its `✓ Updated`
   * line names them once its files are taken too.
   */
  filled: string[];
}

/**
 * The **Genre pool** by lower-cased name, and the unknown names already
 * warned of — one per run, shared by the fills and the imports.
 */
interface GenreReader {
  pool: Map<string, string>;
  warned: Set<string>;
}

/**
 * A `differs` **Problem**'s held title and the sheet's side of each of its
 * **Sheet differences**, as `planSheetFields` proposed it — what _Apply
 * choices_ writes from.
 */
export interface Differing extends HeldTitle {
  proposed: SheetFill;
}

/**
 * The files a held title takes, as its `✓ Updated` line names them, in
 * order.
 */
const TAKEN_ORDER = [
  'poster',
  'backdrop',
  'season posters',
  'stills',
  'subtitles',
] as const;

/** One of the files a held title takes, as its `✓ Updated` line names it. */
type TakenFile = (typeof TAKEN_ORDER)[number];

/** The fields a fill names on its `✓ Updated` line, in the sheet's order. */
const filledNames = (fill: SheetFill): string[] => [
  ...SHEET_FIELDS.filter((field) => fill[field] !== undefined),
  ...FILL_ONLY_FIELDS.filter((field) => fill[field] !== undefined),
  ...(fill.watched === true ? ['watched'] : []),
  ...(fill.inProgress === true ? ['in progress'] : []),
  ...(fill.favorite === true ? ['favorite'] : []),
];

/**
 * A film or show a run will import, and the **Library folder** it was found
 * under — where its **Source folder** is recorded relative to.
 */
interface Placed<M> {
  match: M;
  libraryFolder: StoredLibraryFolder;
}

/** What a run's placing step answers: the titles its Import phase takes. */
interface PlacedTitles {
  films: Placed<Match>[];
  shows: Placed<ShowMatch>[];
  foundAgain: Placed<FoundAgain>[];
}

/** The library as a run's placing reads it, taken once per pass. */
interface HeldIndex {
  filmsByKey: Map<string, Movie>;
  missing: Map<string, Movie>;
  held: HeldSeries[];
  seriesByKey: Map<string, HeldSeries>;
}

/**
 * A held film with a **Missing video** that evidence found: the film and the
 * found video it takes, placed in the **Import phase** as a match is.
 */
interface FoundAgain {
  movie: Movie;
  video: string;
}

/** One listed **Library folder** as the walk found it: its films and its shows. */
interface WalkedFolder {
  folder: StoredLibraryFolder;
  films: FilmScan[];
  shows: ShowScan[];
  /** The folder's **Library sheet**'s path, or `null` when it has none. */
  sheet: string | null;
}

/** What the walk both starts take answers: the folders walked, and read. */
interface ListedWalk {
  /** Each folder walked, with its films and its shows. */
  walked: WalkedFolder[];
  /** The folders read: neither skipped as unreachable nor failed mid-read. */
  read: StoredLibraryFolder[];
}

/**
 * A sheet run's scans as `matchRows` weighs them: the **Library folder** each
 * was found under, and the show each show's stand-in is for.
 */
interface MatchableScans {
  folderOf: ReadonlyMap<FilmScan, StoredLibraryFolder>;
  showOf: ReadonlyMap<FilmScan, ShowScan>;
}

/** What a sheet run's first pass, folders read by their own sheet, came to. */
interface OwnSheetPass {
  /** The titles it imported. */
  imported: TitleReference[];
  /** The folders it read, their Problems filed. */
  read: ReadonlySet<StoredLibraryFolder>;
}

/**
 * A series the library already holds, as a run needs it: the series, the
 * `(season, episode)` tags it has, the **Source files** its episodes came
 * from, and the **Series folder** they live in — or `null` when none of them
 * names one.
 */
interface HeldSeries {
  series: Series;
  tags: Set<string>;
  sourceFiles: Set<string>;
  folder: string | null;
}

/**
 * The row a folder no row names imports under — a show the sheet left out, or
 * every title of a **Folder scan**: its title and year its **Folder key**'s,
 * and nothing else.
 */
const guessedRow = (name: string): SheetRow => {
  const key = folderKeyOf(name);
  return {
    type: 'Movie',
    folder: name,
    folderPath: name,
    season: null,
    episode: null,
    title: key.title,
    year: key.year,
    endYear: null,
    genres: [],
    director: null,
    cast: [],
    synopsis: null,
    rating: null,
    watched: false,
    inProgress: false,
    airDate: null,
    runtime: null,
    tmdbScore: null,
    tmdbId: null,
    favorite: false,
    videoQuality: null,
    video: null,
    subtitles: [],
    poster: null,
    backdrop: null,
    still: null,
  };
};

/**
 * Whether `path` lies strictly under `folder` — not the folder itself, not a
 * path climbing out of it through `..`, and not one on another drive, which
 * `relative` answers with an absolute path rather than a climb.
 */
const isUnder = (folder: string, path: string): boolean => {
  const under = relative(folder, path);
  return under !== '' && !under.startsWith('..') && !isAbsolute(under);
};

/**
 * The folders a **Title folder** the walk read holds videos in: a film's
 * own, a series' **Season folders**.
 */
const scansOf = (title: WalkedTitle): FolderScan[] =>
  title.kind === 'film' ? [title] : title.seasons;

/**
 * Add to `folders` every folder a scan went through under its Library folder:
 * a film's **Title folder**, or a **Season folder** and its series' Title
 * folder. The Library folder itself does not count.
 */
function addFoldersUnder(
  folders: Set<string>,
  listed: string,
  scan: FolderScan
): void {
  for (let dir = scan.dir; isUnder(listed, dir); dir = dirname(dir)) {
    folders.add(dir);
  }
}

/** What the import domain is composed over. */
export interface ImporterDeps {
  /** The library a run reads what it holds from and adds to. */
  storage: LibraryStorage;
  /** The media domain a copy-mode import copies and reserves folders through. */
  media: Media;
  /** Playback: a found video's runtime, and whether a held video is there. */
  playback: Playback;
  /**
   * The **Library sheet writer**, told which folders' sheets the **Current
   * run** read: held while the run holds their values, released when it
   * closes, and written now when a **Factory reset** asks.
   */
  librarySheet: Pick<LibrarySheet, 'hold' | 'release' | 'flush'>;
  /**
   * The **Layout fill** a **Folder scan** runs after each title it imports
   * or fills, its lines the run's own.
   */
  layoutFill: LayoutFill;
  /**
   * The **Frame fill** a **Folder scan** starts for each show it imports or
   * joins, right after its Layout fill, without waiting: no run line is
   * written for it, and a sheet **Import** starts none.
   */
  frameFill: FrameFill;
}

/**
 * Compose the import domain over the library, the media domain and playback.
 *
 * One run at a time, in memory — the **Current run**. `start` checks both
 * fields, creates the run and answers its first snapshot at once; the run
 * itself goes on in the background, scanning → importing → review, and
 * `current` answers where it has got to. The scan completes before the first
 * copy starts, so by the first byte copied `found` and `total` are already
 * the numbers review will show.
 *
 * The library's titles are read once when the run starts — a thousand-row
 * sheet is a thousand lookups otherwise. A title already there is **Already
 * in library**: by the **Source folder** on record first, then by key and
 * year. It is never a **Match** — nothing is added for it, which is what
 * makes cancel-then-restart harmless — but it takes its row's **Sheet
 * fills** during the run and files its **Sheet differences** as one `differs`
 * **Problem**. On a **Folder scan** it also takes the files its folder holds
 * that it lacks (`fillHeldFiles`), and its one `✓ Updated` line names those
 * and its Sheet fills; a held series that took any is not logged _Already in
 * library_.
 *
 * Both runs log every skip the **Sheet reader** reports (a titleless row, an
 * **Unread cell**, a duplicate row) as one Warning line by `skipLine`. A
 * Folder scan's Meta sheet that doesn't read is scanned without, and left as
 * it is.
 *
 * The **Export round trip** (log 61): an upload into a Library folder never
 * scanned places that folder by its own **Library sheet** first, through the
 * Folder scan's one per-folder step (`placeFolder`), so the uploaded rows
 * meet its titles as held ones and an older Export never erases the newer
 * sheet; still one run, one complete line, one review. A row meets its
 * folder by **Folder key** folded (`sameFolderKey`), so a folder a Mac named
 * in NFD matches a row typed in NFC, and its path cells reach that folder's
 * files under the name on disk. Each **Doubled place** the walk finds is one
 * **Layout warning** line, and the scan imports the file read. A row's
 * **Path cells** fill what its folder's own read left empty
 * (`pathCellFills`), each file looked for first in the matched Title folder,
 * then under the run's **Sheet root** (`sheetRootOf`), so an Export's sheet
 * uploaded from its `_meta/` or `Meta/` folder brings its art back from the
 * Export folder, which is only read.
 *
 * Each match is imported by the **Movie form**'s own sequence: reserve the
 * **Movie folder**, copy in the video, the poster, the backdrop and each
 * subtitle, derive the runtime, `addMovie` with `tmdbId` null. A match whose
 * import throws has its folder taken back and is filed as `failed`; one whose
 * row leaves it in no genre imports and is filed as the soft `missing-meta`.
 * The originals under the Library folders are never written to.
 *
 * **Problems are data.** The rows the matcher could not settle and the
 * folders no row claimed are on the snapshot before the first copy starts,
 * `failed` and `missing-meta` as the loop reaches them, and the complete line
 * counts them all. `dismiss` takes one off — the **Review step**'s _Skip_.
 * What the run knew when it filed each one — the row, the folders — is kept
 * beside the snapshot for `problem`, the **Problem detail** _Resolve_ opens
 * the form on; `resolve` is that form's _Save & continue_. A **Found file**
 * video under a listed Library folder is placed by the run's **Import mode**
 * (linked where it lies in a Link run, copied in a Copy run); a picked file
 * is copied.
 *
 * `cancel` aborts the copy in flight through the signal every copy is handed,
 * which makes the match it was in a match that failed: the folder goes the
 * way a failed one does, and the loop stops there instead of going on.
 */
export function createImporter({
  storage,
  media,
  playback,
  librarySheet,
  layoutFill,
  frameFill,
}: ImporterDeps): Importer {
  let run: ImportRun | null = null;
  /**
   * The Library folders whose **Library sheet** the **Current run** read, held.
   */
  const heldSheets = new Set<string>();
  /**
   * Hold a Library folder's sheet until the run closes, so its sheet catches
   * up then, not in review.
   */
  const holdSheet = (folderId: string): void => {
    heldSheets.add(folderId);
    librarySheet.hold(folderId);
  };
  /**
   * The watched run that is over but still holds sheets, and the unsettled
   * `differs` of each folder it holds, by id.
   */
  let holding: {
    filed: FiledProblems;
    unsettled: Map<string, Set<string>>;
  } | null = null;
  /**
   * The hash of each **Library sheet** the **Current run** read, by its Library
   * folder's id: recorded only with the folder's stamp, so a cancelled run
   * leaves the **Foreign sheet** of a folder it did not finish Foreign.
   */
  const readSheetHashes = new Map<string, string>();
  /** The `differs` each folder's own sheet raised in the **Current run**. */
  const raisedDiffers = new Map<string, string[]>();
  /** The folders the **Current run** has stamped. */
  const recorded = new Set<string>();
  /** Stamp a folder and record its sheet's hash, never one without the other. */
  const recordFolder = (
    folderId: string,
    hash = readSheetHashes.get(folderId)
  ): void => {
    recorded.add(folderId);
    storage.markScanned([folderId], new Date().toISOString());
    if (hash !== undefined) {
      storage.setSheetHash(folderId, hash);
    }
  };
  /**
   * Note which `differs` a folder's own sheet raised while it was read: those
   * filed since `earlier`, the ids that had been before it.
   */
  const noteDiffers = (
    current: ImportRun,
    folderId: string,
    earlier: ReadonlySet<string>
  ): void => {
    const raised = differingIds(current).filter((id) => !earlier.has(id));
    raisedDiffers.set(folderId, [
      ...(raisedDiffers.get(folderId) ?? []),
      ...raised,
    ]);
  };
  /** Every `differs` a run has filed, settled or not. */
  const differingIds = (current: ImportRun): string[] =>
    Object.keys(filedOf(current).differing);
  /** Whether a `differs` the folder's own sheet raised is still unsettled. */
  const stillDiffers = (current: ImportRun, folderId: string): boolean =>
    (raisedDiffers.get(folderId) ?? []).some((id) =>
      current.problems.some((problem) => problem.id === id)
    );
  /** Release every folder the run held: the run has closed. */
  const releaseSheets = (): void => {
    for (const folderId of heldSheets) {
      librarySheet.release(folderId);
    }
    heldSheets.clear();
    holding = null;
  };
  /** Stop holding one folder's sheet. */
  const letGo = (folderId: string): void => {
    heldSheets.delete(folderId);
    librarySheet.release(folderId);
  };
  /**
   * A watched run is over: every folder is let go but those with a `differs`,
   * since the sheet's side of one would be lost with the rewrite.
   */
  const holdDiffering = (filed: FiledProblems): void => {
    const unsettled = new Map<string, Set<string>>();
    for (const { id, kind, movieId, seriesId } of filed.problems) {
      const titleId = movieId ?? seriesId;
      if (kind !== 'differs' || titleId === undefined) {
        continue;
      }
      const folderId = storage.titleSource(titleId)?.folderId;
      if (folderId !== undefined) {
        const ids = unsettled.get(folderId) ?? new Set();
        unsettled.set(folderId, ids.add(id));
      }
    }
    for (const folderId of [...heldSheets]) {
      if (!unsettled.has(folderId)) {
        letGo(folderId);
      }
    }
    holding = { filed, unsettled };
  };
  /** One **Problem** settled: its folder is let go with its last `differs`. */
  const settledFrom = (filed: FiledProblems, id: string): void => {
    if (holding?.filed !== filed) {
      return;
    }
    for (const [folderId, ids] of holding.unsettled) {
      if (ids.delete(id) && ids.size === 0) {
        letGo(folderId);
      }
    }
  };
  /** Each run's Problems, and what it knew when it filed them. */
  const filedBy = new WeakMap<ImportRun, FiledProblems>();
  const filedOf = (current: ImportRun): FiledProblems => {
    const filed = filedBy.get(current) ?? {
      mode: current.mode,
      sheetRoot: null,
      problems: current.problems,
      sources: {},
      differing: {},
    };
    filedBy.set(current, filed);
    return filed;
  };
  /**
   * The run a press is on: one standing for the Problems `filed`, which it
   * shares, else the **Current run**.
   */
  const pressedRun = (filed?: FiledProblems): ImportRun | null => {
    if (filed === undefined) {
      return run;
    }
    const current: ImportRun = {
      ...freshRun('folders', false, filed.mode),
      phase: 'review',
      problems: filed.problems,
    };
    filedBy.set(current, filed);
    return current;
  };
  /** The cancel of the run that is going, and the run itself, to be awaited. */
  let stop: AbortController = new AbortController();
  /** The cancel of the presses in hand: they outlive the run they are on. */
  let stopPresses: AbortController = new AbortController();
  let running: Promise<void> = Promise.resolve();
  /** Who the **Current run** tells how it goes: a **Library sync**, or none. */
  let watching: ScanWatch | null = null;
  /** The same one, when the run reads a sheet. */
  let watchingSheet: SheetWatch | null = null;

  /** A copy of the run, so a caller can never reach into the live one. */
  const snapshot = (): ImportRun | null =>
    run === null
      ? null
      : { ...run, log: [...run.log], problems: [...run.problems] };

  /**
   * Refuse with {@link ImportPathError} a Resolve's found file lying where
   * the save may not read: a video under none of the **Library folders**
   * listed now, whatever the run read, art (a poster, a track) under none of
   * them nor the run's **Sheet root** (log 68). A stored or picked file is
   * never refused here.
   */
  const refuseUnreadable = (
    { sheetRoot }: FiledProblems,
    videos: readonly ResolveFile[],
    art: readonly ResolveFile[]
  ): void => {
    const listed = storage.libraryFolders().map((folder) => folder.path);
    const artRoots = sheetRoot === null ? listed : [...listed, sheetRoot];
    const check = (slot: ResolveFile, roots: readonly string[]): void => {
      if ('found' in slot && !roots.some((root) => isUnder(root, slot.found))) {
        throw new ImportPathError(slot.found);
      }
    };
    for (const slot of videos) {
      check(slot, listed);
    }
    for (const slot of art) {
      check(slot, artRoots);
    }
  };

  /**
   * Give a **Problem** about to be listed an id no other on the run has: two
   * rows can come to the same folder, and a press must tell them apart.
   */
  const withFreeId = (
    current: ImportRun,
    problem: ImportProblem
  ): ImportProblem => {
    const { id } = problem;
    const taken = (): boolean =>
      current.problems.some((listed) => listed.id === problem.id);
    for (let nth = 2; taken(); nth += 1) {
      problem.id = `${id}-${nth}`;
    }
    return problem;
  };

  /** File one **Problem** on a run, and keep what the run knew beside it. */
  const file = (
    current: ImportRun,
    problem: ImportProblem,
    source: ProblemSource
  ): void => {
    current.problems.push(withFreeId(current, problem));
    filedOf(current).sources[problem.id] = source;
  };

  /**
   * Take one **Problem** off a run — `dismiss`, and the last step of
   * `resolve`. `false` for one that is not there. What was filed beside it
   * stays: a press in hand has taken off a row its run still lists.
   */
  const takeOff = (current: ImportRun | null, id: string): boolean => {
    const at =
      current?.problems.findIndex((problem) => problem.id === id) ?? -1;
    if (current === null || at === -1) {
      return false;
    }
    current.problems.splice(at, 1);
    settledFrom(filedOf(current), id);
    return true;
  };

  /** Write one **Log line** onto a run, dropping the oldest past the cap. */
  const log = (current: ImportRun, text: string, kind: LogKind): void => {
    current.log.push({ text, kind });
    if (current.log.length > LOG_CAP) {
      current.log.splice(0, current.log.length - LOG_CAP);
    }
  };

  /**
   * The **Layout fill** run over one title a scan imported or filled: each
   * file it writes one `↓` line, a folder it can't write one Warning line.
   */
  const fillTitleFolder = async (
    current: ImportRun,
    titleId: string
  ): Promise<void> => {
    const { lines } = await layoutFill.fill(titleId);
    for (const line of lines) {
      log(current, line.text, line.kind);
    }
  };

  /**
   * A placed title's `success` line, worded by the run's **Import mode** —
   * `✓ Linked` under `link`, `✓ Imported` under `copy` — the name in the
   * same column either way.
   */
  const logPlaced = (current: ImportRun, label: string): void => {
    log(
      current,
      current.mode === 'link'
        ? `✓ Linked     ${label}`
        : `✓ Imported   ${label}`,
      'success'
    );
  };

  /**
   * The genres a row names that the **Genre pool** knows, in the pool's own
   * spelling; a genre it does not know is dropped and the row still imports,
   * with one **Warning line** per unknown name across the run — the same
   * misspelling on every row is one thing to fix, not a thousand lines.
   */
  const knownGenres = (
    names: string[],
    { pool, warned }: GenreReader,
    current: ImportRun
  ): string[] =>
    names.flatMap((name) => {
      const known = pool.get(name.toLowerCase());
      if (known !== undefined) {
        return [known];
      }
      if (!warned.has(name.toLowerCase())) {
        warned.add(name.toLowerCase());
        log(current, `⚠ Unknown genre "${name}", dropped`, 'warning');
      }
      return [];
    });

  /** The **Genre pool** read for one run, nothing warned of yet. */
  const genreReader = (): GenreReader => ({
    pool: new Map(
      storage
        .listGenrePool()
        .map((genre) => [genre.name.toLowerCase(), genre.name])
    ),
    warned: new Set<string>(),
  });

  /**
   * The row as a held title is planned against: its genres read onto the
   * **Genre pool**, an unknown one dropped and warned of once.
   */
  const pooledRow = (
    row: SheetRow,
    genres: GenreReader,
    current: ImportRun
  ): SheetRow => ({
    ...row,
    genres: knownGenres(row.genres, genres, current),
  });

  /**
   * A held title's **Sheet differences** filed as one `differs` **Problem**,
   * carrying its movie or series — nothing filed when there are none — and
   * the sheet's side of each kept beside it, `proposed`, for _Apply choices_.
   * The run never writes them; _Apply choices_ does.
   */
  const fileDiffers = (
    current: ImportRun,
    row: SheetRow,
    held: Differing,
    differences: SheetDifference[]
  ): void => {
    if (differences.length === 0) {
      return;
    }
    const problem: ImportProblem = {
      ...problemOf(
        'differs',
        held.id,
        titleWithYear(row.title, row.year),
        REASON.differs,
        held.kind === 'movie' ? { movieId: held.id } : { seriesId: held.id }
      ),
      differences,
    };
    file(current, problem, { row, folder: null, candidates: [] });
    filedOf(current).differing[problem.id] = held;
  };

  /**
   * Any **Sheet fill** written onto a held title — the run's fills and
   * _Apply choices_ alike, so a sheet value lands the same whichever wrote
   * it. A film through `updateMovie`, its TMDB rating through `enrichMovie`,
   * its Watched mark through `markWatched`; a series through `enrichSeries`,
   * its rating through `setSeriesRating`; a heart through `setFavorite` or
   * `setSeriesFavorite`. An empty patch is never written.
   */
  const writeSheetFill = ({ kind, id }: HeldTitle, fill: SheetFill): void => {
    if (kind === 'movie') {
      const patch = movieSheetPatch(fill);
      if (Object.keys(patch).length > 0) {
        storage.updateMovie(id, patch);
      }
      if (fill.tmdbScore !== undefined) {
        storage.enrichMovie(id, { tmdbScore: fill.tmdbScore });
      }
      if (fill.watched === true) {
        storage.markWatched(id);
      }
      if (fill.inProgress === true) {
        storage.updateMovie(id, {
          resumePositionSeconds: SHEET_RESUME_POINT_SECONDS,
        });
      }
      if (fill.favorite === true) {
        storage.setFavorite(id, true);
      }
      return;
    }
    const patch = seriesSheetPatch(fill);
    if (Object.keys(patch).length > 0) {
      storage.enrichSeries(id, patch);
    }
    if (fill.rating !== undefined) {
      storage.setSeriesRating(id, fill.rating);
    }
    if (fill.favorite === true) {
      storage.setSeriesFavorite(id, true);
    }
  };

  /**
   * A held series' Episode rows' **Sheet fills**: each row's Watched marking
   * the held episode it names by season and number, when that one is
   * unwatched, and its In progress giving that one the **Sheet resume
   * point** on the same terms. Answers the `SxxEyy` of each episode marked.
   */
  const fillHeldEpisodes = (seriesId: string, rows: SheetRow[]): string[] => {
    const detail = storage.getSeriesDetail(seriesId);
    if (detail === null) {
      return [];
    }
    const marked: string[] = [];
    for (const row of rows) {
      const episode = detail.seasons
        .flatMap((season) => season.episodes)
        .find(
          (each) => each.season === row.season && each.number === row.episode
        );
      if (episode === undefined) {
        continue;
      }
      if (marksWatched(episode.status, row)) {
        storage.setEpisodeWatched(episode.id, true);
        marked.push(
          `${spellEpisodeTag(episode.season, episode.number)} watched`
        );
      }
      if (marksResumePoint(episode.status, row)) {
        storage.setEpisodeResumePoint(episode.id, SHEET_RESUME_POINT_SECONDS);
        marked.push(
          `${spellEpisodeTag(episode.season, episode.number)} in progress`
        );
      }
    }
    return marked;
  };

  /** The **Already in library** line: a held title the run added nothing to. */
  const logAlreadyHeld = (current: ImportRun, row: SheetRow): void => {
    log(
      current,
      `· Already in library ${titleWithYear(row.title, row.year)}`,
      'info'
    );
  };

  /**
   * A held title's `✓ Updated` line, naming what a write took (its **Sheet
   * fills**, or the `video` a **Found again** film took); nothing written
   * when it took nothing. Answers whether it took any.
   */
  const logUpdated = (
    current: ImportRun,
    { title, year }: Pick<SheetRow, 'title' | 'year'>,
    names: readonly string[]
  ): boolean => {
    if (names.length === 0) {
      return false;
    }
    log(
      current,
      `✓ Updated    ${titleWithYear(title, year)} — ${names.join(', ')}`,
      'success'
    );
    return true;
  };

  /**
   * A held title's **Sheet fills** written during the run, through
   * {@link writeSheetFill} — never a field raised as a difference, which is
   * filed instead, and never its title. Answers the names its `✓ Updated`
   * line gives what it took.
   */
  const writeHeldFill = (
    current: ImportRun,
    held: HeldTitle,
    row: SheetRow,
    genres: GenreReader,
    episodeRows: SheetRow[] = []
  ): string[] => {
    const movie = held.kind === 'movie' ? storage.getMovie(held.id) : null;
    const series = held.kind === 'series' ? storage.getSeries(held.id) : null;
    const values =
      movie !== null
        ? heldValues(movie)
        : series !== null
          ? heldSeriesValues(series)
          : null;
    if (values === null) {
      return [];
    }
    const pooled = pooledRow(row, genres, current);
    const { fill, differences, proposed } = planSheetFields(
      values,
      pooled,
      held.kind
    );
    fileDiffers(current, pooled, { ...held, proposed }, differences);
    writeSheetFill(held, fill);
    const episodes =
      held.kind === 'series' ? fillHeldEpisodes(held.id, episodeRows) : [];
    return [...filledNames(fill), ...episodes];
  };

  /**
   * {@link writeHeldFill}, and its `✓ Updated` line: what took nothing is
   * **Already in library** once the caller knows nothing else was added
   * either. Answers whether it took any.
   */
  const fillHeld = (
    current: ImportRun,
    held: HeldTitle,
    row: SheetRow,
    genres: GenreReader,
    episodeRows: SheetRow[] = []
  ): boolean =>
    logUpdated(
      current,
      row,
      writeHeldFill(current, held, row, genres, episodeRows)
    );

  /**
   * The importer's one decision between link and copy, by the **Placed
   * video** rule: under the **Import mode** `link`, the **Linked video** where
   * it lies in its **Library folder**; under `copy`, the file copied `into`
   * managed storage. Everything a run imports beside the video is copied
   * either way.
   */
  const placeVideo = async (
    current: ImportRun,
    libraryFolder: StoredLibraryFolder,
    file: string,
    into: string,
    signal: AbortSignal
  ): Promise<StoredVideo> =>
    placeFoundVideo([libraryFolder], file, current.mode) ?? {
      videoPath: await media.copyIn(into, file, signal),
      videoFolderId: null,
    };

  /**
   * Import one match by the form's own sequence. Answers the movie added, or
   * `null` when the import threw — a locked or vanishing file, a cancel — with
   * the folder taken back and, unless the run was cancelled, `failed` filed
   * with the OS's reason. The run goes on to the next match either way.
   * `named` is whether a **Sheet row** named the match: only a row can name a
   * genre, so only its match can be missing one.
   */
  const importMatch = async (
    { row, folder: scan }: Match,
    named: boolean,
    genreNames: GenreReader,
    current: ImportRun,
    signal: AbortSignal,
    libraryFolder: StoredLibraryFolder
  ): Promise<Movie | null> => {
    const folder = media.reserveFolder(row.title, row.year);
    try {
      const video = await placeVideo(
        current,
        libraryFolder,
        scan.videos[0],
        folder,
        signal
      );
      const posterPath =
        scan.poster === null
          ? undefined
          : await media.copyIn(folder, scan.poster, signal);
      const backdropPath =
        scan.backdrop === null
          ? undefined
          : await media.copyIn(folder, scan.backdrop, signal);
      const subtitles: NewSubtitle[] = [];
      for (const track of scan.subtitles) {
        subtitles.push({
          path: await media.copyIn(folder, track.path, signal),
          language: track.language,
        });
      }
      // A cancel that landed between the last copy and the row: the folder
      // goes, the row is never written, and nothing half-done is left.
      signal.throwIfAborted();
      // The probe's runtime wins; the sheet's stands in when it answers none.
      const facts = derivedVideoFacts(playback, video);
      const runtime = facts.runtimeMinutes ?? row.runtime;
      const videoQuality = facts.videoQuality ?? row.videoQuality;
      const genres = knownGenres(row.genres, genreNames, current);

      const movie: NewMovie = {
        title: row.title,
        ...video,
        watched: row.watched,
        ...(row.inProgress
          ? { resumePositionSeconds: SHEET_RESUME_POINT_SECONDS }
          : {}),
        ...(row.favorite ? { isFavorite: true } : {}),
        ...(row.year === null ? {} : { year: row.year }),
        ...(row.tmdbId === null ? {} : { tmdbId: row.tmdbId }),
        ...(row.tmdbScore === null ? {} : { tmdbScore: row.tmdbScore }),
        ...(runtime === null ? {} : { runtimeMinutes: runtime }),
        ...(videoQuality === null ? {} : { videoQuality }),
        ...(row.director === null ? {} : { director: row.director }),
        ...(row.synopsis === null ? {} : { synopsis: row.synopsis }),
        ...(row.rating === null ? {} : { rating: row.rating }),
        ...(row.cast.length === 0 ? {} : { cast: row.cast }),
        ...(genres.length === 0 ? {} : { genres }),
        ...(posterPath === undefined ? {} : { posterPath }),
        ...(backdropPath === undefined ? {} : { backdropPath }),
        ...(subtitles.length === 0 ? {} : { subtitles }),
        mediaFolder: basename(folder),
      };
      const added = storage.addMovie(movie);
      const source = filmSourceOf(libraryFolder, scan);
      storage.setSourceFolder(
        added.id,
        source.folderId,
        source.sourceFolder,
        source.sourceFile
      );
      // A row no sheet named has no genre to be missing.
      if (genres.length === 0 && named) {
        // Imported — nothing about the film is missing — and then listed,
        // because a film in no genre row is a film the family will not find.
        file(
          current,
          problemOf('missing-meta', added.id, row.title, REASON.missingMeta, {
            movieId: added.id,
          }),
          { row, folder: scan, candidates: [] }
        );
      }
      return added;
    } catch (error) {
      // A match that could not be imported leaves no folder behind, and the
      // run goes on to the next match. A cancel is not a failure: the run is
      // being discarded, so there is nothing to file it on.
      media.removeFolder(folder);
      if (!signal.aborted) {
        const reason = error instanceof Error ? error.message : String(error);
        file(
          current,
          problemOf(
            'failed',
            scan.dir,
            row.title,
            `Couldn't copy the video file: ${reason}.`
          ),
          { row, folder: scan, candidates: [] }
        );
      }
      return null;
    }
  };

  /**
   * A held film's art copy: a copy that fails is one **Warning line**, never
   * a Problem, and the run goes on; a cancel copies nothing more.
   */
  const heldArtCopy =
    (current: ImportRun, title: string, signal: AbortSignal): ArtCopy =>
    async (into, file) => {
      if (file === null || signal.aborted) {
        return undefined;
      }
      try {
        return await media.copyIn(into, file, signal);
      } catch (error) {
        if (!signal.aborted) {
          const reason = error instanceof Error ? error.message : String(error);
          log(
            current,
            `⚠ ${title}: couldn't copy ${basename(file)}: ${reason}`,
            'warning'
          );
        }
        return undefined;
      }
    };

  /** Each track copied in `into` by `copy`, a failed copy left out. */
  const copyTracks = async (
    into: string,
    tracks: readonly SubtitleFound[],
    copy: ArtCopy
  ): Promise<NewSubtitle[]> => {
    const copied: NewSubtitle[] = [];
    for (const track of tracks) {
      const path = await copy(into, track.path);
      if (path !== undefined) {
        copied.push({ path, language: track.language });
      }
    }
    return copied;
  };

  /**
   * One empty place filled: when the title `has` nothing there, `file` copied
   * `into` by `copy` and, when it copied, its path written. Answers whether
   * it took anything.
   */
  const fillEmpty = async (
    has: string | null,
    into: string,
    file: string | null,
    copy: ArtCopy,
    write: (path: string) => void
  ): Promise<boolean> => {
    if (has !== null) {
      return false;
    }
    const path = await copy(into, file);
    if (path === undefined) {
      return false;
    }
    write(path);
    return true;
  };

  /**
   * The tracks of `found` that `held` lacks (`lackingTracks`), copied `into`
   * by `copy` and, when any copied, written. Answers whether it took any.
   */
  const takeTracks = async (
    held: readonly { language: string }[],
    found: readonly SubtitleFound[],
    into: string,
    copy: ArtCopy,
    write: (tracks: NewSubtitle[]) => void
  ): Promise<boolean> => {
    const tracks = await copyTracks(into, lackingTracks(held, found), copy);
    if (tracks.length === 0) {
      return false;
    }
    write(tracks);
    return true;
  };

  /**
   * A held title's empty places filled from its Title folder's read, never
   * replacing what it has, and filing no **Problem**. A film takes its
   * **Poster** and **Backdrop** (its **Path cells** already read into the
   * places the read left empty); a series its **Poster**, **Backdrop**, each
   * season's **Season poster** and each held episode's **Still**, run after
   * the run's new episodes are in so a season the same run adds is filled on
   * that scan. A film, and each held episode, takes each track of a language
   * it holds none of, so a track the **Layout fill** wrote out is never read
   * back as a second copy.
   *
   * Answers what the title took, as its `✓ Updated` line names it: `poster`,
   * `backdrop`, `season posters`, `stills`, `subtitles`.
   */
  const fillHeldFiles = async (
    held: HeldFiles,
    into: string,
    copyArt: ArtCopy
  ): Promise<TakenFile[]> => {
    const taken = new Set<TakenFile>();
    if (held.kind === 'movie') {
      const movie = storage.getMovie(held.id);
      if (movie === null) {
        return [];
      }
      const { scan } = held;
      if (
        await fillEmpty(movie.posterPath, into, scan.poster, copyArt, (path) =>
          storage.enrichMovie(held.id, { posterPath: path })
        )
      ) {
        taken.add('poster');
      }
      if (
        await fillEmpty(
          movie.backdropPath,
          into,
          scan.backdrop,
          copyArt,
          (path) => storage.enrichMovie(held.id, { backdropPath: path })
        )
      ) {
        taken.add('backdrop');
      }
      if (
        await takeTracks(
          movie.subtitles,
          scan.subtitles,
          into,
          copyArt,
          (tracks) => storage.addMovieSubtitles(held.id, tracks)
        )
      ) {
        taken.add('subtitles');
      }
      return TAKEN_ORDER.filter((name) => taken.has(name));
    }
    const { show } = held;
    const detail = storage.getSeriesDetail(held.id);
    if (detail === null) {
      return [];
    }
    const { series, seasons } = detail;
    if (
      await fillEmpty(series.posterPath, into, show.poster, copyArt, (path) =>
        storage.enrichSeries(series.id, { posterPath: path })
      )
    ) {
      taken.add('poster');
    }
    if (
      await fillEmpty(
        series.backdropPath,
        into,
        show.backdrop,
        copyArt,
        (path) => storage.enrichSeries(series.id, { backdropPath: path })
      )
    ) {
      taken.add('backdrop');
    }
    for (const season of seasons) {
      const seasonFolder = media.seasonFolder(into, season.number);
      if (
        await fillEmpty(
          season.posterPath,
          seasonFolder,
          scannedSeasonPoster(show, season.number),
          copyArt,
          (path) => storage.setSeasonPoster(series.id, season.number, path)
        )
      ) {
        taken.add('season posters');
      }
      for (const episode of season.episodes) {
        if (
          await fillEmpty(
            episode.stillPath,
            seasonFolder,
            scannedStill(show, episode.season, episode.number),
            copyArt,
            (path) =>
              storage.enrichEpisode(episode.id, {
                stillPath: path,
                stillSource: 'picked',
              })
          )
        ) {
          taken.add('stills');
        }
        if (
          await takeTracks(
            episode.subtitles,
            scannedTracks(show, episode.season, episode.number),
            seasonFolder,
            copyArt,
            (tracks) => storage.addEpisodeSubtitles(episode.id, tracks)
          )
        ) {
          taken.add('subtitles');
        }
      }
    }
    return TAKEN_ORDER.filter((name) => taken.has(name));
  };

  /**
   * A held show's `✓ Updated` line, naming its **Sheet fills** and the files
   * it `took`; **Already in library** when it took nothing and the run copies
   * none of its episodes.
   */
  const logHeldShow = (
    current: ImportRun,
    match: ShowMatch,
    took: readonly string[]
  ): void => {
    if (
      !logUpdated(current, match.row, [...match.filled, ...took]) &&
      match.episodes.length === 0
    ) {
      logAlreadyHeld(current, match.row);
    }
  };

  /**
   * Import one matched show as a **Series**: one **Series folder** reserved
   * from the row's title and year, every episode copied under its
   * `season-NN/`, its runtime derived after the copy. Each episode is one item
   * on the bar — the current item and its `success` line read `Show · SnnEnn`
   * — and is written as it lands, so a cancel keeps the episodes already
   * copied, as it keeps the films. The series is written with its first
   * episode, from the row: title, year, genres, synopsis, rating, cast, TMDB
   * id, TMDB rating and heart, its _Director_ the creator. Each episode takes
   * its Episode row's Watched (an `In progress` one starts unwatched). An
   * episode whose copy fails is remembered and the show goes on, and the
   * show's failures are one `failed` Problem titled with it — the count and
   * the first error, its detail the failed episodes, naming the series when
   * one is held; a show that ends with no episode leaves no folder behind,
   * and one with none to import reserves none. Each episode's subtitles are
   * copied in beside its video; a subtitle that begins with no episode's stem
   * is a **Warning line**. The show's art is copied in whatever the **Import
   * mode**: a new series' **Poster** and **Backdrop** with it, each **Season
   * poster** once its season holds an episode, each **Still** on its episode
   * as a picked one. An art copy that fails is filed on the show's one
   * `failed` Problem. A show already listed as `failed` is not listed again.
   *
   * A show **Already in library** joins the series it matched: only its
   * `episodes` — those with no held `(season, episode)` — are copied, into
   * the Series folder the held episodes already live in. Once the run's new
   * episodes are in, its empty art is filled from the scan and each held
   * episode takes the tracks of languages it lacks (`fillHeldFiles`), so a
   * season this run adds takes its **Season poster**; nothing is replaced.
   * What it took is named on its `✓ Updated` line; it is _Already in
   * library_ only when it took nothing and copies nothing.
   *
   * Answers the series' id, or `null` when nothing was made or held.
   */
  const importShow = async (
    match: ShowMatch,
    genreNames: GenreReader,
    current: ImportRun,
    signal: AbortSignal,
    libraryFolder: StoredLibraryFolder
  ): Promise<string | null> => {
    const { row, show, held, episodes } = match;
    // Where the show came from, relative to its Library folder: on a held
    // series too, so a re-run backfills a library imported before it was
    // remembered.
    const sourceFolder = sourceFolderOf(libraryFolder.path, show.dir);
    if (held !== null) {
      storage.setSourceFolder(held.series.id, libraryFolder.id, sourceFolder);
    }
    for (const stray of show.straySubtitles) {
      log(
        current,
        `⚠ ${row.title}: ${basename(stray)} matches no episode, skipped`,
        'warning'
      );
    }
    // Every episode whose copy threw, filed as the show's one `failed` row.
    const failures: { video: string; reason: string }[] = [];
    // Every piece of art whose copy threw, filed on that same row.
    const artFailures: { file: string; reason: string }[] = [];
    // The seasons whose Season poster this run has set.
    const postered = new Set<number>();

    /**
     * One piece of the show's art copied `into` managed storage, or
     * `undefined` when there is none or its copy threw: remembered, and the
     * show goes on. A cancel is no failure, and stops the show.
     */
    const copyArt: ArtCopy = async (into, file) => {
      if (file === null) {
        return undefined;
      }
      try {
        return await media.copyIn(into, file, signal);
      } catch (error) {
        signal.throwIfAborted();
        artFailures.push({
          file,
          reason: error instanceof Error ? error.message : String(error),
        });
        return undefined;
      }
    };

    // A held series with no Series folder takes no files, so with nothing new
    // to copy it takes only what its Sheet fills gave it.
    if (episodes.length === 0 && (held === null || held.folder === null)) {
      if (held !== null) {
        logHeldShow(current, match, []);
      }
      return held?.series.id ?? null;
    }
    const folder = held?.folder ?? media.reserveFolder(row.title, row.year);
    let series: Series | null = held?.series ?? null;

    for (const episode of episodes) {
      // A turn of the loop per episode, as per film: see `importPlaced`.
      await nextTurn();
      const label = episodeLabel(row.title, episode);
      current.currentItem = label;
      watching?.reading(libraryFolder, dirname(episode.video));
      try {
        const into = media.seasonFolder(folder, episode.season);
        const video = await placeVideo(
          current,
          libraryFolder,
          episode.video,
          into,
          signal
        );
        const subtitles: NewSubtitle[] = [];
        for (const track of episode.subtitles) {
          subtitles.push({
            path: await media.copyIn(into, track.path, signal),
            language: track.language,
          });
        }
        const stillPath = await copyArt(into, episode.still);
        signal.throwIfAborted();
        const sheetEpisode = match.sheetEpisodes.find(
          (entry) =>
            entry.season === episode.season && entry.episode === episode.episode
        );
        // The probe's runtime wins; the sheet's stands in when it answers none.
        const facts = derivedVideoFacts(playback, video);
        const runtime = facts.runtimeMinutes ?? sheetEpisode?.runtime ?? null;
        const videoQuality =
          facts.videoQuality ?? sheetEpisode?.videoQuality ?? null;
        const title =
          sheetEpisode !== undefined && sheetEpisode.title !== ''
            ? sheetEpisode.title
            : episode.title;
        const airDate = sheetEpisode?.airDate ?? null;

        if (series === null) {
          const genres = knownGenres(row.genres, genreNames, current);
          const posterPath = await copyArt(folder, show.poster);
          const backdropPath = await copyArt(folder, show.backdrop);
          const input: NewSeries = {
            title: row.title,
            ...(row.year === null ? {} : { year: row.year }),
            ...(row.tmdbId === null ? {} : { tmdbId: row.tmdbId }),
            ...(row.tmdbScore === null ? {} : { tmdbScore: row.tmdbScore }),
            ...(row.favorite ? { isFavorite: true } : {}),
            ...(row.endYear === null ? {} : { endYear: row.endYear }),
            ...(row.director === null ? {} : { creator: row.director }),
            ...(row.synopsis === null ? {} : { synopsis: row.synopsis }),
            ...(row.rating === null ? {} : { rating: row.rating }),
            ...(row.cast.length === 0 ? {} : { cast: row.cast }),
            ...(genres.length === 0 ? {} : { genres }),
            ...(posterPath === undefined ? {} : { posterPath }),
            ...(backdropPath === undefined ? {} : { backdropPath }),
            mediaFolder: basename(folder),
          };
          series = storage.addSeries(input);
          storage.setSourceFolder(series.id, libraryFolder.id, sourceFolder);
          if (match.unplaced !== null) {
            match.unplaced.seriesId = series.id;
          }
        }
        storage.addEpisode(series.id, {
          season: episode.season,
          number: episode.episode,
          ...video,
          sourceFile: sourceFileOf(show.dir, episode.video),
          ...(title === null ? {} : { title }),
          ...(airDate === null ? {} : { airDate }),
          ...(runtime === null ? {} : { runtimeMinutes: runtime }),
          ...(videoQuality === null ? {} : { videoQuality }),
          ...(sheetEpisode?.watched === true ? { watched: true } : {}),
          ...(sheetEpisode?.inProgress === true
            ? { resumePositionSeconds: SHEET_RESUME_POINT_SECONDS }
            : {}),
          ...(subtitles.length === 0 ? {} : { subtitles }),
          ...(stillPath === undefined ? {} : { stillPath }),
        });
        // A new series' Season poster, once its season holds an episode.
        if (held === null && !postered.has(episode.season)) {
          postered.add(episode.season);
          const seasonPoster = await copyArt(
            into,
            scannedSeasonPoster(show, episode.season)
          );
          if (seasonPoster !== undefined) {
            storage.setSeasonPoster(series.id, episode.season, seasonPoster);
          }
        }
        logPlaced(current, label);
      } catch (error) {
        if (signal.aborted) {
          break;
        }
        failures.push({
          video: episode.video,
          reason: error instanceof Error ? error.message : String(error),
        });
      }
      if (signal.aborted) {
        break;
      }
      current.done += 1;
      watching?.settled(1);
    }

    // A held series' files are taken once the run's new episodes are in, so
    // a season this run adds takes its Season poster on this scan.
    if (held !== null && held.folder !== null && !signal.aborted) {
      let taken: TakenFile[] = [];
      try {
        taken = await fillHeldFiles(
          { kind: 'series', id: held.series.id, show },
          held.folder,
          copyArt
        );
      } catch (error) {
        if (!signal.aborted) {
          throw error;
        }
      }
      if (!signal.aborted) {
        logHeldShow(current, match, taken);
      }
    }

    // Art that failed under the folder's own sheet is tried again by the
    // uploaded one, and the show keeps the one Problem it has.
    const filed = current.problems.some(
      ({ id, kind }) =>
        kind === 'failed' &&
        filedOf(current).sources[id]?.folder?.dir === show.dir
    );
    if (!filed && (failures.length > 0 || artFailures.length > 0)) {
      file(
        current,
        problemOf(
          'failed',
          show.dir,
          row.title,
          failures.length > 0
            ? failedShowReason(failures.length, failures[0].reason)
            : failedArtReason(artFailures[0].file, artFailures[0].reason),
          series === null ? undefined : { seriesId: series.id }
        ),
        {
          row,
          folder: {
            ...asMatchable(show),
            videos: inNameOrder(failures.map(({ video }) => video)),
          },
          candidates: [],
        }
      );
    }
    if (series === null) {
      media.removeFolder(folder);
    }
    return series?.id ?? null;
  };

  /**
   * A matched show's **Unplaced** videos: one hard Problem for the show,
   * titled with it, its reason the count, its detail listing every video —
   * resolved in the **Series Resolve**. A held series is named on it now; one
   * the run creates, once it has.
   */
  const fileUnplaced = (current: ImportRun, match: ShowMatch) => {
    const { row, show, held } = match;
    const videos = inNameOrder(
      show.unplaced.filter(
        (video) => !held?.sourceFiles.has(sourceFileOf(show.dir, video))
      )
    );
    if (videos.length === 0) {
      return;
    }
    const problem = problemOf(
      'unplaced',
      show.dir,
      row.title,
      unplacedReason(videos.length),
      held === null ? undefined : { seriesId: held.series.id }
    );
    file(current, problem, {
      row,
      folder: { ...asMatchable(show), videos },
      candidates: [],
    });
    match.unplaced = problem;
  };

  /**
   * The two **Warning lines** that never block: subtitles and posters are
   * optional on the form this run shares its save with, so their absence is
   * noted under the imported line rather than held against the match.
   */
  const warnOfMissingFiles = (current: ImportRun, { row, folder }: Match) => {
    if (folder.subtitles.length === 0) {
      log(current, `⚠ ${row.title}: no subtitle track found`, 'warning');
    }
    if (folder.poster === null) {
      log(current, `⚠ ${row.title}: no poster found`, 'warning');
    }
  };

  /**
   * The folder a held title's files live in (its recorded **Media folder**,
   * opened; a series' **Series folder**), or `null` when none is recorded or
   * it is not there.
   */
  const heldFolder = (kind: HeldTitle['kind'], id: string): string | null => {
    const recorded = storage.mediaFolderOf(kind, id);
    return recorded === null ? null : media.openFolder(recorded);
  };

  /**
   * A show as this run imports it: joined to the held series of its key and
   * year, if there is one, with only the episodes that series lacks — a video
   * whose **Source file** the series holds first, whatever its tag says, then
   * one whose `(season, episode)` it holds.
   */
  const showMatch = (
    row: SheetRow,
    show: ShowScan,
    held: HeldSeries | null,
    sheetEpisodes: SheetRow[] = []
  ): ShowMatch => {
    return {
      row,
      show,
      held,
      sheetEpisodes,
      episodes:
        held === null
          ? show.episodes
          : show.episodes.filter(
              (episode) =>
                !held.sourceFiles.has(sourceFileOf(show.dir, episode.video)) &&
                !held.tags.has(spellEpisodeTag(episode.season, episode.episode))
            ),
      unplaced: null,
      filled: [],
    };
  };

  /**
   * Every series the library holds, by key and year, with its episodes' tags
   * and folder — read once per run, before its first `await`, as
   * `heldFilmsByKey` is: a storage read after the walk would sit outside every
   * catch.
   */
  const heldSeriesList = (): HeldSeries[] =>
    storage.getSeriesHome().series.map((series) => {
      const episodes = storage.listEpisodes(series.id);
      return {
        series,
        tags: new Set(
          episodes.map((episode) =>
            spellEpisodeTag(episode.season, episode.number)
          )
        ),
        sourceFiles: new Set(
          episodes.flatMap((episode) =>
            episode.sourceFile === null ? [] : [episode.sourceFile]
          )
        ),
        folder: heldFolder('series', series.id),
      };
    });

  /** The held series by key and year — built once per run, from its list. */
  const heldSeriesByKey = (held: HeldSeries[]): Map<string, HeldSeries> =>
    new Map(
      held.map((entry) => [
        filmKey(entry.series.title, entry.series.year),
        entry,
      ])
    );

  /**
   * Every film the library holds, by key and year, read once per run.
   */
  const heldFilmsByKey = (): Map<string, Movie> =>
    new Map(
      storage
        .listMovies({ sort: 'a-z' })
        .map((movie: Movie) => [filmKey(movie.title, movie.year), movie])
    );

  /**
   * Every held film whose video is a **Missing video**, by id, read once per
   * run as `heldFilmsByKey` is. A film **Found again** comes off, so it is
   * found again at most once per run.
   */
  const missingFilms = (filmsByKey: Map<string, Movie>): Map<string, Movie> =>
    new Map(
      [...filmsByKey.values()]
        .filter((movie) => playback.videoFile(movie).kind === 'missing')
        .map((movie) => [movie.id, movie])
    );

  /**
   * The **Missing video** rule: the held film whose Missing video has the file
   * name of one of these found videos, when exactly one missing film has it;
   * `null` for none, and for two or more.
   */
  const heldByMissingVideo = (
    missing: Map<string, Movie>,
    videos: readonly string[]
  ): string | null => {
    for (const video of videos) {
      const name = basename(video);
      const named = [...missing.values()].filter(
        (movie) => basename(movie.videoPath) === name
      );
      if (named.length === 1) {
        return named[0].id;
      }
    }
    return null;
  };

  /**
   * A held film's **Found again** check: when its video is a **Missing
   * video**, the found video it takes (the one with its file's name, else the
   * folder's only one), and the film comes off `missing`. `null` for a film
   * whose video is there, or a folder that gives no one video.
   */
  const foundAgainOf = (
    missing: Map<string, Movie>,
    heldId: string,
    scan: FilmScan
  ): FoundAgain | null => {
    const movie = missing.get(heldId);
    if (movie === undefined) {
      return null;
    }
    const video =
      scan.videos.find(
        (found) => basename(found) === basename(movie.videoPath)
      ) ?? (scan.videos.length === 1 ? scan.videos[0] : undefined);
    if (video === undefined) {
      return null;
    }
    missing.delete(heldId);
    return { movie, video };
  };

  /**
   * The film the **Title key** holds where a found video is at stake: one
   * still in the run's `missing` map is passed over, so the found video is
   * imported; an `unreachable` one still holds, and so does one **Found
   * again** earlier in the run, which has come off the map.
   */
  const heldByKey = (
    filmsByKey: Map<string, Movie>,
    missing: Map<string, Movie>,
    row: SheetRow
  ): string | null => {
    const movie = filmsByKey.get(filmKey(row.title, row.year));
    if (movie === undefined || missing.has(movie.id)) {
      return null;
    }
    return movie.id;
  };

  /**
   * Import one folder from the **Review step** under one row — the **Folder
   * picker**'s and _Import as_'s one way in. The row comes off before the
   * copy, so a second press finds nothing to import. A folder without exactly
   * one video is `redrawn` as its `no-video` Problem in the row's place, and
   * a copy that fails as the `failed` Problem it filed, in the same place;
   * otherwise `imported`. `named` is whether a **Sheet row** is the row.
   */
  const importFromReview = async (
    current: ImportRun,
    id: string,
    row: SheetRow,
    named: boolean,
    scan: FilmScan,
    libraryFolder: StoredLibraryFolder
  ): Promise<ReviewOutcome> => {
    const at = current.problems.findIndex((problem) => problem.id === id);
    takeOff(current, id);

    /** The row redrawn in its own place, as `problem` reads it. */
    const redraw = (
      problem: ImportProblem,
      kept: ProblemSource
    ): ReviewOutcome => {
      current.problems.splice(at, 0, withFreeId(current, problem));
      filedOf(current).sources[problem.id] = kept;
      return { kind: 'redrawn', problem };
    };

    if (scan.videos.length !== 1) {
      // Its new problem, under an id of its own, as a failed copy's is.
      return redraw(
        problemOf(
          'no-video',
          scan.dir,
          row.title,
          scan.videos.length === 0
            ? MATCH_REASON.noVideo
            : MATCH_REASON.manyVideos
        ),
        { row, folder: scan, candidates: [] }
      );
    }

    const before = current.problems.length;
    const added = await importMatch(
      { row, folder: scan },
      named,
      genreReader(),
      current,
      stopPresses.signal,
      libraryFolder
    );
    if (added === null && current.problems.length > before) {
      // The copy failed: the row becomes the `failed` Problem it filed.
      const [failed] = current.problems.splice(before, 1);
      const kept = filedOf(current).sources[failed.id] ?? {
        row,
        folder: scan,
        candidates: [],
      };
      return redraw(failed, kept);
    }
    return { kind: 'imported' };
  };

  /**
   * The **Import phase** both runs end in: the placed titles imported by
   * {@link importTitles}, and the completion line — `✓ Import complete` for
   * a sheet, `✓ Scan complete` for a **Folder scan**. `earlier` are the
   * titles a sheet run already imported from its folders' own sheets. A cancel
   * stops it where it is, and the run never reaches review. Before the
   * completion line, the **Missing check** over the folders it `read`, so the
   * line's count of those needing attention includes each `missing` film and
   * show. Reaching review records every folder the walk `read` that its last
   * title did not, one whose sheet raised a `differs`; a watched run leaves
   * that to its watcher ({@link ScanEnd.recordDiffering}). A watched run then
   * lets go of every sheet but those of a `differs`; any other holds them
   * until it closes.
   */
  const importPlaced = async (
    current: ImportRun,
    placed: PlacedTitles,
    missing: Map<string, Movie>,
    read: StoredLibraryFolder[],
    verb: 'Import' | 'Scan',
    signal: AbortSignal,
    genres: GenreReader,
    earlier: readonly TitleReference[] = []
  ): Promise<void> => {
    const imported = await importTitles(
      current,
      placed,
      read,
      verb,
      signal,
      genres
    );
    if (imported === null) {
      return;
    }

    checkMissing(current, missing, read);
    current.currentItem = '';
    log(
      current,
      `✓ ${verb} complete: ${count(earlier.length + imported.length)} imported, ${count(current.problems.length)} need attention.`,
      'success'
    );
    const watch = watching;
    const differing: { id: string; hash: string | undefined }[] = [];
    for (const { id } of read.filter((folder) => !recorded.has(folder.id))) {
      if (watch !== null && stillDiffers(current, id)) {
        differing.push({ id, hash: readSheetHashes.get(id) });
      } else {
        recordFolder(id);
      }
    }
    current.phase = 'review';
    watching = null;
    watchingSheet = null;
    if (watch === null) {
      return;
    }
    const filed = filedOf(current);
    holdDiffering(filed);
    watch.ended({
      added: [...earlier, ...imported],
      foldersRead: read.length,
      problems: [...current.problems],
      filed,
      recordDiffering: () => {
        for (const { id, hash } of differing) {
          recordFolder(id, hash);
          // One settled since was let go while still Foreign, and left unwritten.
          if (!stillDiffers(current, id) && !heldSheets.has(id)) {
            librarySheet.release(id);
          }
        }
      },
    });
  };

  /**
   * A **Take out** of a whole title: its recorded **Media folder** read
   * first, then its rows deleted, then the folder removed best-effort. The
   * movie and series `DELETE` routes' step, without their `leaveOut`, so a
   * put-back file is imported by the next scan (log 66 Q9).
   */
  const takeOutTitle = (kind: 'movie' | 'series', id: string): void => {
    const folder = storage.mediaFolderOf(kind, id);
    if (kind === 'movie') {
      storage.deleteMovie(id);
    } else {
      storage.deleteSeries(id);
    }
    if (folder !== null) {
      media.removeTitleFolder(folder);
    }
  };

  /**
   * A `missing` show's _Take out_: its recorded gone episodes asked of
   * playback again, so one whose file came back is kept. With every held
   * episode still gone, the show goes as the series Delete does; else only
   * those rows go, and the managed files no row points at any more are
   * unlinked. No **Left-out video** is recorded; a show deleted elsewhere is
   * passed over (**Gone is gone**).
   */
  const takeOutShow = (seriesId: string, recorded: string[]): void => {
    if (storage.getSeries(seriesId) === null) {
      return;
    }
    const held = storage.listEpisodes(seriesId);
    const ids = new Set(recorded);
    const gone = held.filter(
      (episode) =>
        ids.has(episode.id) && playback.videoFile(episode).kind === 'missing'
    );
    if (gone.length === 0) {
      return;
    }
    if (gone.length === held.length) {
      takeOutTitle('series', seriesId);
      return;
    }
    for (const path of storage.removeEpisodes(
      seriesId,
      gone.map((episode) => episode.id)
    )) {
      media.removeFile(path);
    }
  };

  /**
   * A `missing` film's _Take out_: its video asked of playback again, and the
   * whole film gone by {@link takeOutTitle} only while it is still missing. One
   * that is back, or out of reach, is kept with its history; a film deleted
   * elsewhere is passed over (**Gone is gone**).
   */
  const takeOutFilm = (movieId: string): void => {
    const movie = storage.getMovie(movieId);
    if (movie !== null && playback.videoFile(movie).kind === 'missing') {
      takeOutTitle('movie', movieId);
    }
  };

  /**
   * The **Missing check**: each film still in the run's `missing` map (a
   * film **Found again** has come off it) whose recorded **Library folder**
   * the run `read`, its video asked of playback again after the imports. A
   * `missing` answer files one `missing` Problem and one **Warning line**.
   * Then each held show of a folder the run `read`: its episodes whose videos
   * answer `missing` fold into one Problem and one Warning line per show.
   * A listed title's own Title folder, turned away by the walk because only
   * its art is left, is not listed again under `off-layout`: a gone title
   * appears once.
   */
  const checkMissing = (
    current: ImportRun,
    missing: Map<string, Movie>,
    read: StoredLibraryFolder[]
  ): void => {
    const readPaths = new Map(read.map((folder) => [folder.id, folder.path]));
    checkMissingFilms(current, missing, readPaths);
    checkMissingShows(current, readPaths);
  };

  /**
   * Take the `off-layout` Problem filed for the folder at `dir` off
   * `current`, if there is one: a listed title's own folder, so a gone title appears once.
   */
  const dropOffLayoutAt = (current: ImportRun, dir: string): void => {
    const at = current.problems.findIndex((problem) => {
      const off = filedOf(current).sources[problem.id]?.dir;
      return (
        problem.kind === 'off-layout' &&
        off !== undefined &&
        resolve(off) === dir
      );
    });
    if (at !== -1) {
      current.problems.splice(at, 1);
    }
  };

  /**
   * The **Missing check**'s films: each still in `missing` whose recorded
   * **Library folder** is in `readPaths` and whose video playback answers
   * `missing` files one `missing` Problem and one **Warning line**, in place
   * of its own folder's `off-layout` one.
   */
  const checkMissingFilms = (
    current: ImportRun,
    missing: Map<string, Movie>,
    readPaths: ReadonlyMap<string, string>
  ): void => {
    for (const movie of missing.values()) {
      const source = storage.titleSource(movie.id);
      const root = source === null ? undefined : readPaths.get(source.folderId);
      if (source === null || root === undefined) {
        continue;
      }
      if (playback.videoFile(movie).kind !== 'missing') {
        continue;
      }
      dropOffLayoutAt(current, resolve(root, source.sourceFolder));
      file(
        current,
        {
          ...problemOf(
            'missing',
            movie.id,
            movie.title,
            missingReason(movie.videoPath),
            { movieId: movie.id }
          ),
          takeOut: TAKE_OUT_TITLE,
        },
        { row: null, folder: null, candidates: [] }
      );
      log(
        current,
        `⚠ ${spellFolderKey(movie.title, movie.year)} is missing its video`,
        'warning'
      );
    }
  };

  /**
   * The **Missing check**'s shows: each held show of a folder in
   * `readPaths` with episodes whose videos answer `missing` files one
   * `missing` Problem and one **Warning line**, however many are gone.
   */
  const checkMissingShows = (
    current: ImportRun,
    readPaths: ReadonlyMap<string, string>
  ): void => {
    for (const series of storage.getSeriesHome().series) {
      const source = storage.titleSource(series.id);
      if (source === null || !readPaths.has(source.folderId)) {
        continue;
      }
      const episodes = storage.listEpisodes(series.id);
      const goneEpisodes = episodes.filter(
        (episode) => playback.videoFile(episode).kind === 'missing'
      );
      // `listEpisodes` answers in season-and-episode order, so the tags do too.
      const gone = goneEpisodes.map((episode) =>
        spellEpisodeTag(episode.season, episode.number)
      );
      if (gone.length === 0) {
        continue;
      }
      file(
        current,
        {
          ...problemOf(
            'missing',
            series.id,
            series.title,
            missingEpisodesReason(gone, episodes.length),
            { seriesId: series.id }
          ),
          takeOut: takeOutWords(gone.length, episodes.length),
        },
        {
          row: null,
          folder: null,
          candidates: [],
          gone: goneEpisodes.map((episode) => episode.id),
        }
      );
      log(
        current,
        `⚠ ${spellFolderKey(series.title, series.year)} is missing ${gone.length} episode videos`,
        'warning'
      );
    }
  };

  /**
   * The placed titles of `folders`, imported folder by folder on the run's
   * progress bar. Each folder is stamped, and its sheet's hash recorded, as
   * its last title settles, unless its own sheet raised a `differs` still
   * unsettled then: that one waits for the run's end. Answers the titles
   * imported, or `null` once the run was cancelled.
   */
  const importTitles = async (
    current: ImportRun,
    placed: PlacedTitles,
    folders: readonly StoredLibraryFolder[],
    verb: 'Import' | 'Scan',
    signal: AbortSignal,
    genres: GenreReader
  ): Promise<TitleReference[] | null> => {
    const { films, shows, foundAgain } = placed;
    // Only new imports count: a held show taking episodes is not one, nor a
    // film found again.
    current.matched +=
      films.length + shows.filter(({ match }) => match.held === null).length;
    // Each episode is one item on the bar, as each film is.
    current.total +=
      films.length +
      foundAgain.length +
      shows.reduce((sum, { match }) => sum + match.episodes.length, 0);
    current.phase = 'importing';

    const imported: TitleReference[] = [];
    for (const { id } of folders) {
      const inFolder = ({ libraryFolder }: Placed<unknown>): boolean =>
        libraryFolder.id === id;
      const added = await importFolder(
        current,
        {
          films: films.filter(inFolder),
          shows: shows.filter(inFolder),
          foundAgain: foundAgain.filter(inFolder),
        },
        verb,
        signal,
        genres
      );
      // Asked before the stamp: a cancel may land with the last title.
      if (added === null || signal.aborted) {
        return null;
      }
      imported.push(...added);
      if (!recorded.has(id) && !stillDiffers(current, id)) {
        recordFolder(id);
      }
    }
    return imported;
  };

  /**
   * One folder's placed titles imported: its films **Found again**, its films,
   * then its shows. A sheet's films are named by its rows (`Import`); a scan's
   * by their folders (`Scan`). Answers the titles imported, or `null` once the
   * run was cancelled.
   */
  const importFolder = async (
    current: ImportRun,
    { films, shows, foundAgain }: PlacedTitles,
    verb: 'Import' | 'Scan',
    signal: AbortSignal,
    genres: GenreReader
  ): Promise<TitleReference[] | null> => {
    for (const { match, libraryFolder } of foundAgain) {
      await nextTurn();
      current.currentItem = match.movie.title;
      watching?.reading(libraryFolder, dirname(match.video));
      watchingSheet?.title(match.movie.title);
      await placeFoundAgain(current, match, libraryFolder, signal);
      if (signal.aborted) {
        return null;
      }
      current.done += 1;
      watching?.settled(1);
    }

    const imported: TitleReference[] = [];
    for (const { match, libraryFolder } of films) {
      // A turn of the loop before each title. A Link run awaits nothing for a
      // title with no art or subtitles, and its runtime is a synchronous
      // probe, so without it no poll is answered until the run is in review:
      // the Running step would sit frozen on an empty Activity log.
      await nextTurn();
      current.currentItem = match.row.title;
      watching?.reading(libraryFolder, match.folder.dir);
      watchingSheet?.title(match.row.title);
      const added = await importMatch(
        match,
        verb === 'Import',
        genres,
        current,
        signal,
        libraryFolder
      );
      if (signal.aborted) {
        return null;
      }
      if (added !== null) {
        imported.push({ kind: 'movie', id: added.id });
        watchingSheet?.titleAdded();
        logPlaced(current, match.row.title);
        warnOfMissingFiles(current, match);
        if (verb === 'Scan') {
          await fillTitleFolder(current, added.id);
        }
      }
      current.done += 1;
      watching?.settled(1);
    }

    for (const { match, libraryFolder } of shows) {
      watchingSheet?.title(match.row.title);
      const seriesId = await importShow(
        match,
        genres,
        current,
        signal,
        libraryFolder
      );
      if (signal.aborted) {
        return null;
      }
      // A new series is one title imported; a held one gaining episodes none.
      if (seriesId !== null && match.held === null) {
        imported.push({ kind: 'series', id: seriesId });
        watchingSheet?.titleAdded();
      }
      if (seriesId !== null && verb === 'Scan') {
        await fillTitleFolder(current, seriesId);
        void frameFill.fill(seriesId);
      }
    }

    return imported;
  };

  /**
   * File one `loose` Problem for each of `videos`, the ones at the top of a
   * **Library folder**, but for a **Held video** and a **Left-out video**.
   */
  const fileLoose = (
    current: ImportRun,
    folder: StoredLibraryFolder,
    videos: readonly string[]
  ): void => {
    if (videos.length === 0) {
      return;
    }
    const out = storage.leftOut(folder.id);
    for (const video of videos) {
      const spelled = spellLinkedVideo(folder.path, video);
      if (
        out.has(spelled) ||
        storage.titleHolding(folder.id, spelled) !== null
      ) {
        continue;
      }
      file(
        current,
        problemOf(
          'loose',
          video,
          basename(video),
          looseReason(folder.path, video)
        ),
        { row: null, folder: null, candidates: [] }
      );
    }
  };

  /**
   * The walk both starts take: one `Scanning   <path>` line per listed
   * **Library folder**, in the order given, then each folder walked — one that
   * cannot be reached skipped with a **Warning line**, the run going on over
   * the others — and the found line. Each folder answers its films and its
   * shows, so every title is placed against the folder
   * it was found under. Beside them, the folders it `read`. `null` once the
   * run was cancelled mid-walk.
   */
  const walkListed = async (
    current: ImportRun,
    folders: StoredLibraryFolder[],
    signal: AbortSignal
  ): Promise<ListedWalk | null> => {
    for (const folder of folders) {
      log(current, `Scanning   ${folder.path}`, 'scan');
    }
    const walked: WalkedFolder[] = [];
    const read: StoredLibraryFolder[] = [];
    let found = 0;
    let leftOut = 0;
    let videos = 0;
    const sheets = new Map<StoredLibraryFolder, string>();
    // Every folder the walk went through, by the found line's rule, before
    // left-out videos come off: `run.found` follows it as the walk goes.
    const walkedFolders = new Set<string>();
    for (const folder of folders) {
      if ((await readableFolder(folder.path)) !== 'readable') {
        log(current, `⚠ Can't reach ${folder.path}, skipped`, 'warning');
        watching?.skipped(folder);
        continue;
      }
      watching?.reading(folder, folder.path);
      let titles: WalkedTitle[] = [];
      try {
        const walk = await walkLibraryFolder(
          folder.path,
          (title) => {
            for (const scan of scansOf(title)) {
              addFoldersUnder(walkedFolders, folder.path, scan);
            }
            current.found = walkedFolders.size;
            current.currentItem = title.dir;
            watching?.reading(folder, title.dir);
          },
          (dir) => {
            log(current, `⚠ Could not read ${dir}, skipped`, 'warning');
            file(
              current,
              problemOf('failed', dir, basename(dir), UNREADABLE_REASON),
              { row: null, folder: null, candidates: [] }
            );
          }
        );
        for (const warning of walk.warnings) {
          log(current, warning, 'warning');
        }
        for (const off of walk.offLayout) {
          file(
            current,
            problemOf(
              'off-layout',
              off.dir,
              off.name,
              OFF_LAYOUT_REASON[off.reason]
            ),
            { row: null, folder: null, candidates: [], dir: off.dir }
          );
        }
        fileLoose(current, folder, walk.loose);
        titles = walk.titles;
        if (walk.sheet !== null) {
          sheets.set(folder, walk.sheet);
        }
        read.push(folder);
        holdSheet(folder.id);
      } catch {
        // A folder that stopped being readable mid-walk: what was found is
        // what there is, and the run still reaches review.
        watching?.skipped(folder);
      }
      if (signal.aborted) {
        return null;
      }
      for (const scan of titles.flatMap(scansOf)) {
        videos += scan.videos.length;
        addFoldersUnder(walkedFolders, folder.path, scan);
      }
      current.found = walkedFolders.size;
      const out = storage.leftOut(folder.id);
      const films: FilmScan[] = [];
      const shows: ShowScan[] = [];
      for (const title of titles) {
        if (title.kind === 'film') {
          const kept = withoutLeftOut(folder, out, [title]);
          leftOut += kept.skipped;
          films.push(...kept.scans);
          continue;
        }
        const kept = withoutLeftOut(folder, out, title.seasons);
        leftOut += kept.skipped;
        if (kept.scans.length > 0) {
          shows.push(numberShow({ ...title, seasons: kept.scans }));
        }
      }
      // Titles, not folders: every film and every show, held or new.
      found += films.length + shows.length;
      walked.push({
        folder,
        films,
        shows,
        sheet: sheets.get(folder) ?? null,
      });
    }

    log(
      current,
      `✓ Found ${count(found)} titles across ${count(walkedFolders.size)} folders. Starting import…`,
      'success'
    );
    if (leftOut > 0) {
      log(
        current,
        `· Left out ${leftOut} ${leftOut === 1 ? 'video' : 'videos'} you deleted earlier`,
        'info'
      );
    }
    watching?.counted(videos);
    watching?.settled(leftOut);
    return { walked, read };
  };

  /**
   * One walked folder's scans with every **Left-out video** taken out before
   * any match or held check: a folder left with no video goes whole, so a
   * Show folder all left out makes no series. Answers how many were skipped.
   */
  const withoutLeftOut = <T extends FolderScan>(
    folder: StoredLibraryFolder,
    out: ReadonlySet<string>,
    scans: T[]
  ): { scans: T[]; skipped: number } => {
    if (out.size === 0) {
      return { scans, skipped: 0 };
    }
    let skipped = 0;
    const kept: T[] = [];
    for (const scan of scans) {
      const videos = scan.videos.filter(
        (video) => !out.has(spellLinkedVideo(folder.path, video))
      );
      skipped += scan.videos.length - videos.length;
      if (videos.length === scan.videos.length) {
        kept.push(scan);
      } else if (videos.length > 0) {
        kept.push({ ...scan, videos });
      }
    }
    return { scans: kept, skipped };
  };

  /**
   * The film the library already holds for a **Source folder**, by the
   * **Already in library** rules in order: the folder on record first,
   * whatever its title now says (a **Collection folder** film by its Source
   * file), then `heldByVideo`, then `heldByMissingVideo`, then `heldByKey`,
   * the title key and year the row or the folder gives, passing over a
   * **Missing video**.
   */
  const heldFilm = (
    filmsByKey: Map<string, Movie>,
    missing: Map<string, Movie>,
    folder: StoredLibraryFolder,
    scan: FilmScan,
    row: SheetRow
  ): string | null => {
    const source = filmSourceOf(folder, scan);
    return (
      storage.titleAt(
        source.folderId,
        source.sourceFolder,
        source.sourceFile
      ) ??
      heldByVideo(storage.titleHolding, folder, scan.videos, 'movie') ??
      heldByMissingVideo(missing, scan.videos) ??
      heldByKey(filmsByKey, missing, row)
    );
  };

  /**
   * Place one film **Found again** by the run's **Import mode** (in Copy,
   * into its **Media folder**, one reserved and recorded when that is gone),
   * derive its runtime again, and write only its video columns, then the
   * `✓ Updated` line naming `video`. A copy that throws leaves no reserved
   * folder behind and is a **Warning line**; a cancel, nothing.
   */
  const placeFoundAgain = async (
    current: ImportRun,
    { movie, video: found }: FoundAgain,
    libraryFolder: StoredLibraryFolder,
    signal: AbortSignal
  ): Promise<void> => {
    let reserved: string | null = null;
    try {
      let video = placeFoundVideo([libraryFolder], found, current.mode);
      if (video === null) {
        const into =
          heldFolder('movie', movie.id) ??
          (reserved = media.reserveFolder(movie.title, movie.year));
        video = {
          videoPath: await media.copyIn(into, found, signal),
          videoFolderId: null,
        };
      }
      signal.throwIfAborted();
      const { runtimeMinutes, videoQuality } = derivedVideoFacts(
        playback,
        video
      );
      storage.updateMovie(movie.id, {
        ...video,
        ...(runtimeMinutes === null ? {} : { runtimeMinutes }),
        ...(videoQuality === null ? {} : { videoQuality }),
        ...(reserved === null ? {} : { mediaFolder: basename(reserved) }),
      });
      logUpdated(current, movie, ['video']);
    } catch (error) {
      if (reserved !== null) {
        media.removeFolder(reserved);
      }
      if (!signal.aborted) {
        const reason = error instanceof Error ? error.message : String(error);
        log(
          current,
          `⚠ ${titleWithYear(movie.title, movie.year)}: couldn't copy the video file: ${reason}`,
          'warning'
        );
      }
    }
  };

  /**
   * The same rules for a **Show folder**, over the held series: the folder
   * on record, then `heldByVideo` over its episode videos, found in their
   * list; then the key and year in their map. A series has no Missing video
   * rule.
   */
  const heldShow = (
    held: HeldSeries[],
    seriesByKey: Map<string, HeldSeries>,
    folder: StoredLibraryFolder,
    show: ShowScan,
    row: SheetRow
  ): HeldSeries | null => {
    const atFolder = storage.titleAt(
      folder.id,
      sourceFolderOf(folder.path, show.dir)
    );
    const holder = heldByVideo(
      storage.titleHolding,
      folder,
      show.episodes.map((episode) => episode.video),
      'series'
    );
    return (
      held.find((entry) => entry.series.id === atFolder) ??
      held.find((entry) => entry.series.id === holder) ??
      seriesByKey.get(filmKey(row.title, row.year)) ??
      null
    );
  };

  /**
   * A Resolve's Found video in a Link run → the **Linked video** it records,
   * relative to its listed **Library folder** with forward slashes; `null` in
   * a Copy run, for a picked file, or for a path under no listed folder.
   */
  const linkedVideo = (
    current: ImportRun,
    slot: ResolveFile
  ): StoredVideo | null => {
    if (!('found' in slot)) {
      return null;
    }
    return placeFoundVideo(storage.libraryFolders(), slot.found, current.mode);
  };

  /**
   * A held film linked to where it was found, answering whether it is **Found
   * again** there: what to place when its video is missing, else `null`.
   */
  const linkHeld = (
    missing: Map<string, Movie>,
    heldId: string,
    folder: StoredLibraryFolder,
    scan: FilmScan
  ): FoundAgain | null => {
    const source = filmSourceOf(folder, scan);
    storage.setSourceFolder(
      heldId,
      source.folderId,
      source.sourceFolder,
      source.sourceFile
    );
    return foundAgainOf(missing, heldId, scan);
  };

  /**
   * A **Review step** press on a film the library already holds: its Problem
   * comes off before any copy, and the film is linked to the folder. One whose
   * video is missing is **Found again**, and its `missing` Problem comes off
   * once the video is there; a copy that fails leaves that one listed. A film
   * a **Sheet row** names (`named`) takes its **Sheet fills**, and its **Sheet
   * differences** are the `differs` Problem the row is `redrawn` as, in its
   * place; otherwise `imported`.
   */
  const settleHeld = async (
    current: ImportRun,
    id: string,
    heldId: string,
    missing: Map<string, Movie>,
    row: SheetRow,
    named: boolean,
    scan: FilmScan,
    libraryFolder: StoredLibraryFolder
  ): Promise<ReviewOutcome> => {
    const at = current.problems.findIndex((problem) => problem.id === id);
    takeOff(current, id);
    const again = linkHeld(missing, heldId, libraryFolder, scan);
    const before = current.problems.length;
    const filled =
      named &&
      fillHeld(current, { kind: 'movie', id: heldId }, row, genreReader());
    const [differs] = current.problems.splice(before, 1);
    if (differs !== undefined) {
      current.problems.splice(at, 0, differs);
    }
    const outcome: ReviewOutcome =
      differs === undefined
        ? { kind: 'imported' }
        : { kind: 'redrawn', problem: differs };
    if (again === null) {
      if (!filled) {
        logAlreadyHeld(current, row);
      }
      return outcome;
    }
    await placeFoundAgain(current, again, libraryFolder, stopPresses.signal);
    const film = storage.getMovie(heldId);
    const listed = current.problems.find(
      (problem) => problem.kind === 'missing' && problem.movieId === heldId
    );
    if (
      film !== null &&
      listed !== undefined &&
      playback.videoFile(film).kind !== 'missing'
    ) {
      takeOff(current, listed.id);
    }
    return outcome;
  };

  /**
   * One folder of a **Review step** press settled under its row: linked when
   * its film is held, else imported. Asked of the library as it is at the
   * press: a film added since the run read it, by hand or by another row, is
   * held. The disk is asked again too: a **Linked video** no longer there is
   * `refused`, where a copy would fail on its own.
   */
  const settlePress = async (
    current: ImportRun,
    id: string,
    row: SheetRow,
    named: boolean,
    scan: FilmScan,
    libraryFolder: StoredLibraryFolder
  ): Promise<ReviewOutcome> => {
    const [video] = scan.videos;
    const linked =
      video === undefined
        ? null
        : placeFoundVideo([libraryFolder], video, current.mode);
    if (linked !== null && playback.videoFile(linked).kind !== 'file') {
      return { kind: 'refused', error: REFUSAL.gone };
    }
    const filmsByKey = heldFilmsByKey();
    const missing = missingFilms(filmsByKey);
    const heldId = heldFilm(filmsByKey, missing, libraryFolder, scan, row);
    return heldId === null
      ? importFromReview(current, id, row, named, scan, libraryFolder)
      : settleHeld(
          current,
          id,
          heldId,
          missing,
          row,
          named,
          scan,
          libraryFolder
        );
  };

  /** What a run knew when it filed a **Problem** it still lists. */
  const sourceOf = (
    current: ImportRun | null,
    id: string
  ): ProblemSource | undefined =>
    current?.problems.some((problem) => problem.id === id) === true
      ? filedOf(current).sources[id]
      : undefined;

  /** The last press sent, settled or not: the next waits for it. */
  let pressing: Promise<unknown> = Promise.resolve();

  /**
   * A **Folder picker** or _Import as_ press, made once those before it have
   * settled, so it finds what they added.
   */
  const inTurn = (
    press: () => Promise<ReviewOutcome>
  ): Promise<ReviewOutcome> => {
    const settled = pressing.then(press);
    pressing = settled.catch(() => undefined);
    return settled;
  };

  /** One _Import as_, its turn come: run and library read as they are now. */
  const importGuessedNow = async (
    id: string,
    filed?: FiledProblems
  ): Promise<ReviewOutcome> => {
    const current = pressedRun(filed);
    const listed = current?.problems.find((problem) => problem.id === id);
    if (current === null || listed === undefined || listed.kind !== 'no-row') {
      return { kind: 'not-found' };
    }
    const folder = filedOf(current).sources[id]?.folder ?? null;
    if (folder === null) {
      return { kind: 'not-found' };
    }
    const libraryFolder = listedFolderOf(storage.libraryFolders(), folder.dir);
    if (libraryFolder === null) {
      return { kind: 'refused', error: REFUSAL.unlisted };
    }
    const row = guessedRow(folder.name);
    return settlePress(current, id, row, false, folder, libraryFolder);
  };

  /** One **Folder picker** press, its turn come, as {@link importGuessedNow}. */
  const pickNow = async (
    id: string,
    folder: string,
    filed?: FiledProblems
  ): Promise<ReviewOutcome> => {
    const current = pressedRun(filed);
    const source = sourceOf(current, id);
    if (current === null || source === undefined) {
      return { kind: 'not-found' };
    }
    const candidate = source.candidates.find((each) => each.dir === folder);
    const row = source.row;
    if (candidate === undefined || row === null) {
      return { kind: 'refused', error: REFUSAL.notCandidate };
    }
    const libraryFolder = listedFolderOf(
      storage.libraryFolders(),
      candidate.dir
    );
    if (libraryFolder === null) {
      return { kind: 'refused', error: REFUSAL.unlisted };
    }
    return settlePress(current, id, row, true, candidate, libraryFolder);
  };

  /**
   * Whether a folder's **Library sheet** is a **Foreign sheet**. One that
   * cannot be read is not.
   */
  const holdsForeignSheet = async (
    folder: StoredLibraryFolder,
    sheet: string
  ): Promise<boolean> => {
    const stored = storage.sheetHash(folder.id);
    try {
      return isForeignSheet(await readFile(sheet), stored);
    } catch {
      return false;
    }
  };

  /**
   * A sheet run's first pass: a **New folder** with a **Library sheet** other
   * than the upload, or a folder that holds a **Foreign sheet**, is placed and
   * imported by its own sheet, as a **Folder scan** would. The uploaded sheet
   * is read once: a folder whose own sheet it is was read by the upload
   * already. Answers what came in and which folders it read, or `null` once
   * the run was cancelled.
   */
  const importByOwnSheets = async (
    current: ImportRun,
    walked: readonly WalkedFolder[],
    sheetPath: string,
    genres: GenreReader,
    signal: AbortSignal
  ): Promise<OwnSheetPass | null> => {
    const ownSheetFirst: WalkedFolder[] = [];
    for (const walkedFolder of walked) {
      const { folder, sheet } = walkedFolder;
      if (
        sheet !== null &&
        resolve(sheet) !== resolve(sheetPath) &&
        (folder.scannedAt === null || (await holdsForeignSheet(folder, sheet)))
      ) {
        ownSheetFirst.push(walkedFolder);
      }
    }
    if (ownSheetFirst.length === 0) {
      return { imported: [], read: new Set() };
    }
    const placed = await placeFolders(
      current,
      ownSheetFirst,
      heldIndex(),
      genres,
      signal
    );
    if (placed === null) {
      return null;
    }
    const imported = await importTitles(
      current,
      placed,
      ownSheetFirst.map(({ folder }) => folder),
      'Scan',
      signal,
      genres
    );
    return imported === null
      ? null
      : {
          imported,
          read: new Set(ownSheetFirst.map(({ folder }) => folder)),
        };
  };

  /**
   * The scans of a sheet run no row names. A show imports anyway, under the
   * title its folder suggests: a `no-row` **Problem** would open a form that
   * cannot take a series. A held one is only read for new episodes, so nothing
   * is imported under its folder's name to warn of. A film the library holds
   * is linked to where it was found, and **Found again** when its video is
   * missing, as a film a row names is; any other is a `no-row` Problem.
   * Answers the shows and the films Found again, for the Import phase.
   */
  const placeUnclaimed = (
    current: ImportRun,
    unclaimed: readonly FilmScan[],
    { folderOf, showOf }: MatchableScans,
    { filmsByKey, missing, held, seriesByKey }: HeldIndex
  ): Pick<PlacedTitles, 'shows' | 'foundAgain'> => {
    const shows: Placed<ShowMatch>[] = [];
    const foundAgain: Placed<FoundAgain>[] = [];
    for (const scan of unclaimed) {
      const libraryFolder = folderOf.get(scan);
      if (libraryFolder === undefined) {
        continue;
      }
      const show = showOf.get(scan);
      if (show !== undefined) {
        const row = guessedRow(show.name);
        const holder = heldShow(held, seriesByKey, libraryFolder, show, row);
        if (holder === null) {
          log(
            current,
            `⚠ ${titleWithYear(row.title, row.year)}: not in the spreadsheet, imported under its folder’s name`,
            'warning'
          );
        }
        const unnamed = showMatch(row, show, holder);
        fileUnplaced(current, unnamed);
        shows.push({ match: unnamed, libraryFolder });
        continue;
      }
      const guess = guessedRow(scan.name);
      const heldId = heldFilm(filmsByKey, missing, libraryFolder, scan, guess);
      if (heldId !== null) {
        const again = linkHeld(missing, heldId, libraryFolder, scan);
        if (again !== null) {
          foundAgain.push({ match: again, libraryFolder });
        } else {
          logAlreadyHeld(current, guess);
        }
        continue;
      }
      file(
        current,
        {
          ...problemOf('no-row', scan.dir, scan.name, REASON.noRow),
          guess: titleWithYear(guess.title, guess.year),
        },
        { row: null, folder: scan, candidates: [] }
      );
    }
    return { shows, foundAgain };
  };

  /**
   * A sheet run, in order: every listed folder walked; the folders read by
   * their own sheet first (`importByOwnSheets`); each **Sheet row** naming its
   * folder through `matchRows`, in whichever listed folder it lies; the rows
   * the matcher could not settle; the folders no row names
   * (`placeUnclaimed`); then the Import phase.
   *
   * The uploaded rows meet the first pass's titles as held ones: a **Sheet
   * fill** for a cell a title lacks, a **Sheet difference** for one the two
   * sheets disagree on (the **Export round trip**). What failed in that pass
   * keeps its one **Problem**, named by the uploaded rows too or not.
   */
  const execute = async (
    current: ImportRun,
    { rows, skips, hash }: SheetRead,
    sheetPath: string,
    folders: StoredLibraryFolder[],
    signal: AbortSignal
  ): Promise<void> => {
    const genres = genreReader();

    const walk = await walkListed(current, folders, signal);
    if (walk === null) {
      return;
    }
    const { walked, read } = walk;
    for (const skip of skips) {
      log(current, skipLine(skip), 'warning');
    }

    // An upload that is a folder's own sheet counts as reading it.
    for (const { folder, sheet } of walked) {
      if (sheet !== null && resolve(sheet) === resolve(sheetPath)) {
        readSheetHashes.set(folder.id, hash);
      }
    }

    const firstPass = await importByOwnSheets(
      current,
      walked,
      sheetPath,
      genres,
      signal
    );
    if (firstPass === null) {
      return;
    }

    const earlierDiffers = new Set(differingIds(current));
    // Read after the first pass, so the uploaded rows meet the titles it placed.
    const index = heldIndex();
    const { filmsByKey, missing, held, seriesByKey } = index;

    // A show is matched by the film's own rule, over a scan standing for it —
    // and told apart again once matched. Every scan remembers its folder.
    const folderOf = new Map<FilmScan, StoredLibraryFolder>();
    const showOf = new Map<FilmScan, ShowScan>();
    const films: FilmScan[] = [];
    for (const { folder, films: found, shows } of walked) {
      for (const scan of found) {
        folderOf.set(scan, folder);
        films.push(scan);
      }
      for (const show of shows) {
        const matchable = asMatchable(show);
        folderOf.set(matchable, folder);
        showOf.set(matchable, show);
      }
    }

    /** Whether the first pass read this folder, and so filed its Problems. */
    const settledFirst = (scan: FilmScan): boolean => {
      const libraryFolder = folderOf.get(scan);
      return libraryFolder !== undefined && firstPass.read.has(libraryFolder);
    };

    // A Movie or Series row names a Title folder; a Season or Episode row is
    // read with the series its Folder key names, never matched on its own.
    const titleRows = rows.filter(isTitleRow);
    const verdicts = matchRows(titleRows, [...films, ...showOf.keys()]);
    const sheetRoot = sheetRootOf(sheetPath);
    const matched: Placed<Match>[] = [];
    const matchedShows: Placed<ShowMatch>[] = [];
    const foundAgain: Placed<FoundAgain>[] = [];
    // A row may be read twice, and is counted once.
    const rowsRead = new Set<SheetRow>();
    for (const match of verdicts.matched) {
      const libraryFolder = folderOf.get(match.folder);
      rowsRead.add(match.row);
      if (showOf.has(match.folder)) {
        for (const part of partRowsOf(rows, match.row.folder)) {
          rowsRead.add(part);
        }
      }
      watchingSheet?.rowsRead(rowsRead.size);
      // A turn of the loop for each, so a poll is answered and a cancel heard.
      await nextTurn();
      if (signal.aborted) {
        return;
      }
      if (libraryFolder === undefined) {
        continue;
      }
      const show = showOf.get(match.folder);
      if (show !== undefined) {
        const holder = heldShow(
          held,
          seriesByKey,
          libraryFolder,
          show,
          match.row
        );
        const settled = settledFirst(match.folder);
        // As a film below: it failed under its folder's own sheet.
        if (settled && holder === null) {
          continue;
        }
        const joined = showMatch(
          match.row,
          await showWithCells(
            show,
            match.row,
            partRowsOf(rows, match.row.folder),
            sheetRoot
          ),
          holder,
          episodeRowsOf(rows, match.row.folder)
        );
        if (settled) {
          // An episode it still lacks failed there too, and is on its Problem.
          joined.episodes = [];
        }
        if (joined.held !== null) {
          joined.filled = writeHeldFill(
            current,
            { kind: 'series', id: joined.held.series.id },
            match.row,
            genres,
            joined.sheetEpisodes
          );
        }
        matchedShows.push({ match: joined, libraryFolder });
        continue;
      }
      const heldId = heldFilm(
        filmsByKey,
        missing,
        libraryFolder,
        match.folder,
        match.row
      );
      if (heldId !== null) {
        // Already in library: nothing is added, but where it came from is
        // remembered — the backfill for a library imported before this was —
        // and its empty fields take the row's **Sheet fills**. A film whose
        // video is missing is **Found again**, in the Import phase.
        const again = linkHeld(missing, heldId, libraryFolder, match.folder);
        if (again !== null) {
          foundAgain.push({ match: again, libraryFolder });
        }
        if (
          !fillHeld(
            current,
            { kind: 'movie', id: heldId },
            match.row,
            genres
          ) &&
          again === null
        ) {
          logAlreadyHeld(current, match.row);
        }
        continue;
      }
      // It failed under its folder's own sheet, which filed its one Problem.
      if (settledFirst(match.folder)) {
        continue;
      }
      matched.push({
        match: {
          ...match,
          folder: await filmWithCells(match.folder, match.row, sheetRoot),
        },
        libraryFolder,
      });
    }
    // Every match-time problem is on the snapshot before the first byte is
    // copied: the rows the matcher could not settle, and then the folders no
    // row claimed.
    for (const { kind, reason, row, candidates } of verdicts.problems) {
      // A row for a title held with no folder found is reached by its key and
      // year, and filled.
      const key = filmKey(row.title, row.year);
      const heldId = filmsByKey.get(key)?.id;
      const heldSeries = seriesByKey.get(key);
      const heldTitle: HeldTitle | null =
        heldId !== undefined
          ? { kind: 'movie', id: heldId }
          : heldSeries !== undefined
            ? { kind: 'series', id: heldSeries.series.id }
            : null;
      if (heldTitle !== null) {
        // No folder found, so nothing else is added to say it took nothing.
        if (
          !fillHeld(
            current,
            heldTitle,
            row,
            genres,
            episodeRowsOf(rows, row.folder)
          )
        ) {
          logAlreadyHeld(current, row);
        }
      } else if (kind !== 'no-video' || !candidates.some(settledFirst)) {
        // A folder with no single video that its own sheet settled has its
        // Problem already.
        //
        // The first folder weighed is the one the detail is about — the one
        // an `ambiguous` prefills from, the one a `no-video` matched — and
        // only an `ambiguous` has others to name.
        const [first] = candidates;
        const problem = problemOf(
          kind,
          kind === 'no-video' && first !== undefined
            ? first.dir
            : JSON.stringify([row.folder, row.title, row.year]),
          row.title,
          reason
        );
        file(
          current,
          kind === 'ambiguous'
            ? { ...problem, candidates: candidateFolders(candidates) }
            : problem,
          {
            row,
            folder: first ?? null,
            candidates: kind === 'ambiguous' ? candidates : [],
            // A row no folder holds offers the art its cells name (log 68).
            ...(kind === 'no-folder'
              ? { cells: await rowCellFiles(row, sheetRoot) }
              : {}),
          }
        );
      }
    }
    // The rows' differences are the sheet's own folder's, when it lies in one.
    for (const { folder, sheet } of walked) {
      if (sheet !== null && resolve(sheet) === resolve(sheetPath)) {
        noteDiffers(current, folder.id, earlierDiffers);
      }
    }
    for (const { match, libraryFolder } of matchedShows) {
      if (!firstPass.read.has(libraryFolder)) {
        fileUnplaced(current, match);
      }
    }
    // One settled by its folder's own sheet is held, or has its one Problem.
    const unnamed = placeUnclaimed(
      current,
      verdicts.unclaimed.filter((scan) => !settledFirst(scan)),
      { folderOf, showOf },
      index
    );
    const placedShows = [...matchedShows, ...unnamed.shows];
    // The rows no folder settled are read by now, each on its Problem.
    watchingSheet?.rowsRead(rows.length);
    watchingSheet?.adding(
      firstPass.imported.length +
        matched.length +
        placedShows.filter(({ match }) => match.held === null).length
    );
    await importPlaced(
      current,
      {
        films: matched,
        shows: placedShows,
        foundAgain: [...foundAgain, ...unnamed.foundAgain],
      },
      missing,
      read,
      'Import',
      signal,
      genres,
      firstPass.imported
    );
  };

  /**
   * A Library folder's **Library sheet**, read for a **Folder scan**. The walk
   * already held the folder, so the **Library sheet** keeps the values the run
   * reads until it closes. Each skip the reader reports is a **Warning line**
   * by `skipLine`, as an upload logs it; a sheet that cannot be read is one
   * too: the folder is scanned by its layout alone and the sheet left as it is.
   * The hash of one that reads is kept for the folder's stamp.
   */
  const readMetaSheet = async (
    current: ImportRun,
    folderId: string,
    sheetPath: string
  ): Promise<SheetRow[]> => {
    try {
      const bytes = await readFile(sheetPath);
      const rows = await readSheet(bytes, sheetPath, (skip) => {
        log(current, skipLine(skip), 'warning');
      });
      readSheetHashes.set(folderId, sheetHashOf(bytes));
      return rows;
    } catch {
      log(
        current,
        `⚠ Could not read ${sheetPath}, scanned without it and left as it is`,
        'warning'
      );
      return [];
    }
  };

  /**
   * A **Folder scan**: each listed folder walked in the order given, every
   * film and show named by its folder's **Library sheet**, through `matchRows`,
   * else off its own folder. **Already in library** is the sheet run's rules
   * in order; a held title a row names takes its **Sheet fills** and files
   * its **Sheet differences**. A held show still gains the episodes it lacks.
   *
   * Every column of a row is read back onto the title it names (its TMDB
   * match and score, its heart, each episode's Watched) and its **Path
   * cells** resolved inside its Title folder, so a library written to its
   * sheet, Factory reset and scanned back is the same library, and the sheet
   * rewritten on close the same sheet: the **Round trip**. A row whose Folder
   * key no Title folder holds is an **Orphaned row**: one Warning line, never
   * a Problem, and the sheet written on close drops it.
   */
  const executeScan = async (
    current: ImportRun,
    folders: StoredLibraryFolder[],
    signal: AbortSignal
  ): Promise<void> => {
    const index = heldIndex();
    const genres = genreReader();

    const walk = await walkListed(current, folders, signal);
    if (walk === null) {
      return;
    }
    const { walked, read } = walk;

    const placed = await placeFolders(current, walked, index, genres, signal);
    if (placed === null) {
      return;
    }

    await importPlaced(
      current,
      placed,
      index.missing,
      read,
      'Scan',
      signal,
      genres
    );
  };

  /** The library's held films and series, as a placing pass reads them. */
  const heldIndex = (): HeldIndex => {
    const filmsByKey = heldFilmsByKey();
    const held = heldSeriesList();
    return {
      filmsByKey,
      missing: missingFilms(filmsByKey),
      held,
      seriesByKey: heldSeriesByKey(held),
    };
  };

  /**
   * Each walked folder placed in order (`placeFolder`), their titles gathered
   * into one for the Import phase: the Folder scan's whole walk, the sheet
   * run's folders read by their own sheet first. `null` once the run was
   * cancelled.
   */
  const placeFolders = async (
    current: ImportRun,
    walked: readonly WalkedFolder[],
    index: HeldIndex,
    genres: GenreReader,
    signal: AbortSignal
  ): Promise<PlacedTitles | null> => {
    const placed: PlacedTitles = { films: [], shows: [], foundAgain: [] };
    for (const walkedFolder of walked) {
      const earlier = new Set(differingIds(current));
      const titles = await placeFolder(
        current,
        walkedFolder,
        index,
        genres,
        signal
      );
      if (titles === null) {
        return null;
      }
      noteDiffers(current, walkedFolder.folder.id, earlier);
      placed.films.push(...titles.films);
      placed.shows.push(...titles.shows);
      placed.foundAgain.push(...titles.foundAgain);
    }
    return placed;
  };

  /**
   * One walked folder placed as a **Folder scan** places it: every film and
   * show named by the folder's own **Library sheet**, through `matchRows`, else
   * off its own folder. A held title is linked, takes its **Sheet fills** and
   * files its **Sheet differences** here; the rest are answered for the
   * Import phase. `null` once the run was cancelled.
   */
  const placeFolder = async (
    current: ImportRun,
    { folder, films: foundFilms, shows: foundShows, sheet }: WalkedFolder,
    { filmsByKey, missing, held, seriesByKey }: HeldIndex,
    genres: GenreReader,
    signal: AbortSignal
  ): Promise<PlacedTitles | null> => {
    const films: Placed<Match>[] = [];
    const shows: Placed<ShowMatch>[] = [];
    const foundAgain: Placed<FoundAgain>[] = [];
    const rows =
      sheet === null ? [] : await readMetaSheet(current, folder.id, sheet);
    if (signal.aborted) {
      return null;
    }
    // A folder with no sheet has no path cells: its own path stands in.
    const sheetRoot = sheet === null ? folder.path : sheetRootOf(sheet);
    // A show is matched by the film's own rule, over a scan standing for it.
    const showOf = new Map<FilmScan, ShowScan>();
    for (const show of foundShows) {
      showOf.set(asMatchable(show), show);
    }
    // Each folder a row names, with that row as read (log 67 Q12).
    const named = new Map<FilmScan, SheetRow>();
    const titleRows = rows.filter(isTitleRow);
    if (titleRows.length > 0) {
      const verdicts = matchRows(titleRows, [...foundFilms, ...showOf.keys()]);
      for (const match of verdicts.matched) {
        named.set(match.folder, match.row);
      }
      // An **Orphaned row**: a Folder key no Title folder holds is one
      // **Warning line**, never a Problem, its Season and Episode rows with
      // it; the sheet written on close no longer holds it.
      for (const { kind, row } of verdicts.problems) {
        if (kind === 'no-folder') {
          log(
            current,
            `⚠ ${row.folder} is in the sheet but has no folder, left out`,
            'warning'
          );
        }
      }
    }

    for (const scan of foundFilms) {
      // A turn of the loop per title, as the Import phase takes: a library
      // already held awaits nothing here, and no poll would be answered.
      await nextTurn();
      if (signal.aborted) {
        return null;
      }
      watching?.reading(folder, scan.dir);
      const sheetRow = named.get(scan);
      const row = sheetRow ?? guessedRow(scan.name);
      const heldId = heldFilm(filmsByKey, missing, folder, scan, row);
      if (heldId !== null) {
        // Held: linked to where it was found, and nothing is added; a film
        // whose video is missing is **Found again**, in the Import phase.
        // A row naming it fills its empty fields.
        const again = linkHeld(missing, heldId, folder, scan);
        if (again !== null) {
          foundAgain.push({ match: again, libraryFolder: folder });
        }
        const into = heldFolder('movie', heldId);
        let taken: TakenFile[] = [];
        if (into !== null) {
          taken = await fillHeldFiles(
            {
              kind: 'movie',
              id: heldId,
              scan: await filmWithCells(scan, row, sheetRoot),
            },
            into,
            heldArtCopy(current, row.title, signal)
          );
          if (signal.aborted) {
            return null;
          }
        }
        const filled =
          sheetRow === undefined
            ? []
            : writeHeldFill(
                current,
                { kind: 'movie', id: heldId },
                sheetRow,
                genres
              );
        const updated = logUpdated(current, row, [...filled, ...taken]);
        if (!updated && again === null) {
          logAlreadyHeld(current, row);
        }
        // The Layout fill runs after Sheet fills only: every file
        // `fillHeldFiles` took was read out of this Title folder already.
        if (filled.length > 0) {
          await fillTitleFolder(current, heldId);
        }
        // The video of one Found again is settled once it is placed.
        watching?.settled(scan.videos.length - (again === null ? 0 : 1));
        continue;
      }
      if (scan.videos.length > 1) {
        // One film beside its extras: the maintainer picks, on the
        // Found-file choice, as a sheet run's matcher already asks.
        file(
          current,
          problemOf('no-video', scan.dir, row.title, MATCH_REASON.manyVideos),
          { row: null, folder: scan, candidates: [] }
        );
        watching?.settled(scan.videos.length);
        continue;
      }
      films.push({
        match: { row, folder: await filmWithCells(scan, row, sheetRoot) },
        libraryFolder: folder,
      });
    }
    for (const [matchable, show] of showOf) {
      await nextTurn();
      if (signal.aborted) {
        return null;
      }
      watching?.reading(folder, show.dir);
      const sheetRow = named.get(matchable);
      const row = sheetRow ?? guessedRow(show.name);
      const match = showMatch(
        row,
        sheetRow === undefined
          ? show
          : await showWithCells(
              show,
              sheetRow,
              partRowsOf(rows, sheetRow.folder),
              sheetRoot
            ),
        heldShow(held, seriesByKey, folder, show, row),
        sheetRow === undefined ? [] : episodeRowsOf(rows, sheetRow.folder)
      );
      if (sheetRow !== undefined && match.held !== null) {
        match.filled = writeHeldFill(
          current,
          { kind: 'series', id: match.held.series.id },
          sheetRow,
          genres,
          match.sheetEpisodes
        );
      }
      fileUnplaced(current, match);
      // All but the episodes the Import phase takes: held, or Unplaced.
      watching?.settled(
        show.episodes.length + show.unplaced.length - match.episodes.length
      );
      shows.push({ match, libraryFolder: folder });
    }
    return { films, shows, foundAgain };
  };

  /** A run's first state, from its source and the flag it carries. */
  const freshRun = (
    source: ImportRun['source'],
    enrich: boolean,
    mode: ImportMode
  ): ImportRun => ({
    id: randomUUID(),
    phase: 'scanning',
    startedAt: new Date().toISOString(),
    found: 0,
    total: 0,
    done: 0,
    matched: 0,
    currentItem: '',
    log: [],
    problems: [],
    enrich,
    source,
    mode,
  });

  /**
   * Whether a start must be refused: a run is still scanning or importing. A
   * run in review is not — it has nothing left to copy or roll back, and only
   * _Finish_ lets it go from the screen, so a run left there by Back would
   * otherwise refuse every start onto its stale review until the app restarts.
   */
  const busy = (): boolean => isLiveRun(run);

  /**
   * Make a new run the **Current run**, for either start: refused with
   * {@link ImportBusyError} while one is {@link busy}, a run in review let go
   * as _Finish_ would have, and only once a run just cancelled has finished
   * rolling its folder back. Answers the run, with an empty problem
   * record and a fresh cancel.
   */
  const claimRun = async (
    source: ImportRun['source'],
    enrich: boolean,
    mode: ImportMode
  ): Promise<ImportRun> => {
    if (busy()) {
      throw new ImportBusyError();
    }
    // A run just cancelled may still be rolling its folder back; the new one
    // waits for that rather than reserving beside it.
    await running;
    // Checked again: two starts could have been racing through the wait, and
    // only one of them gets to be the run.
    if (busy()) {
      throw new ImportBusyError();
    }

    // A run in review let go is closed: its sheets are written again.
    releaseSheets();
    const current = freshRun(source, enrich, mode);
    run = current;
    readSheetHashes.clear();
    raisedDiffers.clear();
    recorded.clear();
    stop = new AbortController();
    return current;
  };

  return {
    start: async (sheetPath, enrich = false, mode = 'copy', watch) => {
      // Busy before the sheet is read; `claimRun` asks again after it.
      if (busy()) {
        throw new ImportBusyError();
      }

      const sheet = await checkSheet(sheetPath);
      const folders = storage.libraryFolders();
      if (folders.length === 0) {
        throw new ImportStartError('folders', 'Add a library folder first.');
      }
      const current = await claimRun('sheet', enrich, mode);
      filedOf(current).sheetRoot = sheetRootOf(sheetPath);
      watching = watch ?? null;
      watchingSheet = watch ?? null;
      watchingSheet?.opened(sheet.rows.length);

      // Not awaited: the run goes on in the background, and `current` answers
      // where it has got to. Nothing in `execute` throws past its own catches.
      running = execute(current, sheet, sheetPath, folders, stop.signal);

      return snapshot() as ImportRun;
    },

    scan: async (folders, enrich = false, mode = 'copy', watch) => {
      const current = await claimRun('folders', enrich, mode);

      watching = watch ?? null;
      watchingSheet = null;

      // Not awaited, as a sheet run's is not.
      running = executeScan(current, folders, stop.signal);

      return snapshot() as ImportRun;
    },

    current: snapshot,

    readShowFolder: (path) =>
      readShowFolder(path, {
        folders: storage.libraryFolders(),
        // `heldShow`'s question: the folder on record, kept only for a series.
        heldSeriesAt: (folderId, sourceFolder) => {
          const atFolder = storage.titleAt(folderId, sourceFolder);
          return atFolder !== null && storage.getSeries(atFolder) !== null
            ? atFolder
            : null;
        },
        titleHolding: storage.titleHolding,
      }),

    readFilmFolder,

    flushSheets: () => librarySheet.flush(),

    cancel: async () => {
      // Gone from the first line: a `current` read while the rollback is
      // still going must not show a run that is being discarded.
      run = null;
      const watch = watching;
      watching = null;
      watchingSheet = null;
      watch?.ended(null);
      stop.abort();
      stopPresses.abort();
      stopPresses = new AbortController();
      await running;
      releaseSheets();
    },

    dismiss: (id, filed) => takeOff(pressedRun(filed), id),

    apply: (id, choices, filed) => {
      const current = pressedRun(filed);
      const listed = current?.problems.some((problem) => problem.id === id);
      if (current === null || listed !== true) {
        return false;
      }
      const held = filedOf(current).differing[id];
      if (held === undefined) {
        return false;
      }
      writeSheetFill(held, chosenSheetFill(held.proposed, choices));
      return takeOff(current, id);
    },

    takeOutMissing: (id, filed) => {
      const current = pressedRun(filed);
      const listed = current?.problems.find((problem) => problem.id === id);
      if (listed?.kind !== 'missing') {
        return false;
      }
      if (listed.seriesId !== undefined) {
        takeOutShow(listed.seriesId, sourceOf(current, id)?.gone ?? []);
      } else if (listed.movieId !== undefined) {
        takeOutFilm(listed.movieId);
      }
      return takeOff(current, id);
    },

    pick: (id, folder, filed) => inTurn(() => pickNow(id, folder, filed)),

    importGuessed: (id, filed) => inTurn(() => importGuessedNow(id, filed)),

    problem: (id, filed) => {
      const current = pressedRun(filed);
      const listed = current?.problems.find((problem) => problem.id === id);
      const source = sourceOf(current, id);
      if (listed === undefined || source === undefined) {
        return null;
      }
      const { folder } = source;
      return {
        ...listed,
        // A folder no row claimed has only its name to offer as a title: its
        // **Folder key**'s title, else that name with the tail forms dropped,
        // so the title is already typed, as "Harbor Lights". The snapshot's
        // row keeps naming the folder as it is.
        row:
          source.row === null
            ? { title: guessedRow(listed.title).title, genres: [] }
            : rowDetail(source.row),
        ...(folder === null ? {} : { folder: folder.dir }),
        files: folder === null ? cellFilesOf(source.cells) : filesOf(folder),
      };
    },

    resolve: async (id, form, filed) => {
      const current = pressedRun(filed);
      const source = sourceOf(current, id);
      if (current === null || source === undefined) {
        throw new ProblemNotFoundError(id);
      }

      // Every found path is checked before the first is copied: a refusal
      // copies nothing at all, not even the files named inside a Library folder
      // beside the one named outside it.
      const art: ResolveFile[] = [
        ...(form.poster === null ? [] : [form.poster]),
        ...(form.backdrop === null ? [] : [form.backdrop]),
        ...form.subtitles.map((track) => track.file),
      ];
      refuseUnreadable(filedOf(current), [form.video], art);
      const slots: ResolveFile[] = [form.video, ...art];

      // The folder is the one the route's bytes already went into, when there
      // are any — a found film beside a picked poster is one movie in one
      // folder — and a fresh one otherwise, named as the run would have named
      // it.
      const stored = slots.find(
        (slot): slot is { stored: string } => 'stored' in slot
      );
      const folder =
        (stored === undefined ? null : media.storedFolder(stored.stored)) ??
        media.reserveFolder(form.title, form.year);

      /** A stored file as it is; a found one copied in beside it. */
      const place = (slot: ResolveFile): Promise<string> =>
        'stored' in slot
          ? Promise.resolve(slot.stored)
          : media.copyIn(folder, slot.found);

      try {
        // A Found video in a Link run is linked where it lies; a picked one,
        // already stored, and everything else are placed as before.
        const video: StoredVideo = linkedVideo(current, form.video) ?? {
          videoPath: await place(form.video),
          videoFolderId: null,
        };
        const posterPath =
          form.poster === null ? undefined : await place(form.poster);
        const backdropPath =
          form.backdrop === null ? undefined : await place(form.backdrop);
        const subtitles: NewSubtitle[] = [];
        for (const track of form.subtitles) {
          subtitles.push({
            path: await place(track.file),
            language: track.language,
          });
        }
        const { runtimeMinutes, videoQuality } = derivedVideoFacts(
          playback,
          video
        );

        // The form's fields, not the sheet's: the row only prefilled them.
        // What the sheet alone knows — whether the family has seen it — is
        // carried, because the form has no field to contradict it with.
        const added = storage.addMovie({
          title: form.title,
          ...video,
          mediaFolder: basename(folder),
          ...(source.row === null ? {} : { watched: source.row.watched }),
          ...(source.row?.inProgress === true
            ? { resumePositionSeconds: SHEET_RESUME_POINT_SECONDS }
            : {}),
          ...(form.year === null ? {} : { year: form.year }),
          ...(runtimeMinutes === null ? {} : { runtimeMinutes }),
          ...(videoQuality === null ? {} : { videoQuality }),
          ...(form.director === null ? {} : { director: form.director }),
          ...(form.synopsis === null ? {} : { synopsis: form.synopsis }),
          ...(form.rating === null ? {} : { rating: form.rating }),
          ...(form.cast.length === 0 ? {} : { cast: form.cast }),
          ...(form.genres.length === 0 ? {} : { genres: form.genres }),
          ...(posterPath === undefined ? {} : { posterPath }),
          ...(backdropPath === undefined ? {} : { backdropPath }),
          ...(subtitles.length === 0 ? {} : { subtitles }),
        });
        takeOff(current, id);
        return added;
      } catch (error) {
        // A resolve that could not be made leaves no folder behind — the
        // route's own bytes included, since a resolve is a new movie and
        // nothing older lives in that folder — and the problem stays listed.
        media.removeFolder(folder);
        throw error;
      }
    },

    resolveSeries: async (id, form, filed) => {
      const current = pressedRun(filed);
      const source = sourceOf(current, id);
      const listed = current?.problems.find((problem) => problem.id === id);
      if (current === null || source === undefined || listed === undefined) {
        throw new ProblemNotFoundError(id);
      }

      // Joining: the held series, and every number it has refused up front.
      const heldSeries =
        listed.seriesId === undefined
          ? null
          : storage.getSeries(listed.seriesId);
      const heldEpisodes =
        heldSeries === null ? [] : storage.listEpisodes(heldSeries.id);
      const heldTags = new Set(
        heldEpisodes.map((episode) =>
          spellEpisodeTag(episode.season, episode.number)
        )
      );

      // A join adds episodes and nothing else: the held series keeps its
      // poster and backdrop, so the form's — the held ones, sent back — are
      // not read.
      const poster = heldSeries === null ? form.poster : null;
      const backdrop = heldSeries === null ? form.backdrop : null;
      const seriesArt: ResolveFile[] = [
        ...(poster === null ? [] : [poster]),
        ...(backdrop === null ? [] : [backdrop]),
      ];

      // Every found path is checked before the first is copied, as the
      // film's are.
      const slots: ResolveFile[] = [
        ...seriesArt,
        ...form.episodes.flatMap((episode) => [
          episode.video,
          ...episode.subtitles.map((track) => track.file),
        ]),
      ];
      refuseUnreadable(
        filedOf(current),
        form.episodes.map((episode) => episode.video),
        [
          ...seriesArt,
          ...form.episodes.flatMap((episode) =>
            episode.subtitles.map((track) => track.file)
          ),
        ]
      );
      for (const { season, number } of form.episodes) {
        const tag = spellEpisodeTag(season, number);
        if (heldTags.has(tag)) {
          throw new ResolveRefusedError(
            `Episode ${tag} is already in the series`
          );
        }
      }

      const stored = slots.find(
        (slot): slot is { stored: string } => 'stored' in slot
      );
      const ownFolder =
        heldSeries === null ? null : heldFolder('series', heldSeries.id);
      const folder =
        ownFolder ??
        (stored === undefined ? null : media.storedFolder(stored.stored)) ??
        media.reserveFolder(form.title, form.year ?? null);
      const copied: string[] = [];

      /** A stored file as it is; a found one copied into its season. */
      const place = async (slot: ResolveFile, season: number) => {
        if ('stored' in slot) {
          return slot.stored;
        }
        const path = await media.copyIn(
          media.seasonFolder(folder, season),
          slot.found
        );
        copied.push(path);
        return path;
      };
      const showDir = source.folder?.dir ?? null;
      const sourceFile = (slot: ResolveFile): string | undefined =>
        'found' in slot && showDir !== null
          ? sourceFileOf(showDir, slot.found)
          : undefined;

      try {
        const episodes = [];
        for (const episode of form.episodes) {
          const video: StoredVideo = linkedVideo(current, episode.video) ?? {
            videoPath: await place(episode.video, episode.season),
            videoFolderId: null,
          };
          const subtitles: NewSubtitle[] = [];
          for (const track of episode.subtitles) {
            subtitles.push({
              path: await place(track.file, episode.season),
              language: track.language,
            });
          }
          const { runtimeMinutes, videoQuality } = derivedVideoFacts(
            playback,
            video
          );
          const found = sourceFile(episode.video);
          episodes.push({
            season: episode.season,
            number: episode.number,
            ...video,
            ...(episode.title === undefined ? {} : { title: episode.title }),
            ...(runtimeMinutes === null ? {} : { runtimeMinutes }),
            ...(videoQuality === null ? {} : { videoQuality }),
            ...(subtitles.length === 0 ? {} : { subtitles }),
            ...(found === undefined ? {} : { sourceFile: found }),
          });
        }

        let series: Series;
        if (heldSeries !== null) {
          for (const episode of episodes) {
            storage.addEpisode(heldSeries.id, episode);
          }
          series = heldSeries;
        } else {
          /**
           * A stored file as it is; a found one copied into the Series
           * folder.
           */
          const placeArt = async (
            slot: ResolveFile | null
          ): Promise<string | undefined> =>
            slot === null
              ? undefined
              : 'stored' in slot
                ? slot.stored
                : await media.copyIn(folder, slot.found);
          const posterPath = await placeArt(poster);
          const backdropPath = await placeArt(backdrop);
          const input: NewSeries = {
            title: form.title,
            ...(form.year === undefined ? {} : { year: form.year }),
            ...(form.endYear === undefined ? {} : { endYear: form.endYear }),
            ...(form.creator === undefined ? {} : { creator: form.creator }),
            ...(form.synopsis === undefined ? {} : { synopsis: form.synopsis }),
            ...(form.rating === undefined ? {} : { rating: form.rating }),
            ...(form.cast.length === 0 ? {} : { cast: form.cast }),
            ...(form.genres.length === 0 ? {} : { genres: form.genres }),
            ...(posterPath === undefined ? {} : { posterPath }),
            ...(backdropPath === undefined ? {} : { backdropPath }),
            mediaFolder: basename(folder),
          };
          series = storage.addSeries(input, episodes);
        }
        takeOff(current, id);
        return series;
      } catch (error) {
        // A held series' folder keeps what it held: only this save's copies go.
        if (ownFolder === null) {
          media.removeFolder(folder);
        } else {
          for (const path of copied) {
            media.removeFile(path);
          }
        }
        throw error;
      }
    },
  };
}
