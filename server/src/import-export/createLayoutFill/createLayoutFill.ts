import type { LibraryStorage } from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import {
  LIBRARY_SHEET_DELAY_MS,
  type LibrarySheet,
} from '../createLibrarySheet/createLibrarySheet';
import { readableFolder } from '../../media/readableFolder/readableFolder';
import {
  fillLayout,
  replaceablePaths,
  type HeldTitleFiles,
  type LayoutFillOutcome,
} from '../fillLayout/fillLayout';
import { seasonFolderOf } from '../seasonFolderOf/seasonFolderOf';

/** What the **Layout fill** reads the library through and copies out of. */
export interface LayoutFillDeps {
  storage: Pick<
    LibraryStorage,
    | 'titleSource'
    | 'libraryFolders'
    | 'getMovie'
    | 'getSeriesDetail'
    | 'stillSourcesOf'
    | 'fillRecordsIn'
    | 'recordFills'
  >;
  media: Media;
  /** The **Library sheet** a fill that writes touches. */
  librarySheet: Pick<LibrarySheet, 'touch'>;
}

/**
 * The **Layout fill**: run after a save, and as the **Touched fill** after a
 * **Library change**.
 */
export interface LayoutFill {
  /** Fill one title's **Title folder** from what the library holds of it. */
  fill(titleId: string): Promise<LayoutFillOutcome>;
  /**
   * The **Touched fill**: note the titles a write touched, each filled once,
   * {@link LAYOUT_FILL_DELAY_MS} after the last touch.
   */
  touch(titleIds: readonly string[]): void;
  /** Fill every noted title now, settling once they are filled. */
  flush(): Promise<void>;
}

/**
 * How long the **Touched fill** waits after the last touch: the **Library
 * sheet**'s own delay, imported so the two cannot drift apart.
 */
export const LAYOUT_FILL_DELAY_MS = LIBRARY_SHEET_DELAY_MS;

const NOTHING: LayoutFillOutcome = { written: [], lines: [] };

/**
 * The **Layout fill** a save runs: a title, film or series, read from the
 * library and its held files written into its **Title folder** through
 * {@link fillLayout}, given the title's **Fill records** read before it and
 * saving the records it answers after, so art it wrote and the household
 * left alone can be **Replaced art** when a new one is chosen. Only for a
 * title with a **Source folder** in a listed, reachable **Library folder**:
 * any other gets none, nothing written and no line. It runs explicitly by a
 * save, or as the **Touched fill** after a **Library change**. Every fill
 * waits its turn behind the one in flight. A touched fill drops its lines
 * and swallows its failure, so it fails no write. A fill that writes, a
 * replacement included, touches its folder's **Library sheet**, so a Path
 * cell names the file that landed; one that writes nothing touches nothing,
 * so the fill and the sheet never trigger each other.
 */
export function createLayoutFill({
  storage,
  media,
  librarySheet,
}: LayoutFillDeps): LayoutFill {
  /** Every file the library holds of a title, under its Source folder. */
  function heldFiles(titleId: string, folder: string): HeldTitleFiles | null {
    const movie = storage.getMovie(titleId);
    if (movie !== null) {
      return {
        folder,
        poster: movie.posterPath,
        backdrop: movie.backdropPath,
        subtitles: movie.subtitles.map(({ language, path }) => ({
          language,
          path,
        })),
        seasons: [],
      };
    }
    const detail = storage.getSeriesDetail(titleId);
    if (detail === null) {
      return null;
    }
    const stillSources = storage.stillSourcesOf(titleId);
    return {
      folder,
      poster: detail.series.posterPath,
      backdrop: detail.series.backdropPath,
      subtitles: [],
      seasons: detail.seasons.map((season) => ({
        number: season.number,
        folder: seasonFolderOf(season),
        poster: season.posterPath,
        episodes: season.episodes.map((episode) => ({
          number: episode.number,
          still: episode.stillPath,
          stillSource: stillSources.get(episode.id) ?? null,
          subtitles: episode.subtitles.map(({ language, path }) => ({
            language,
            path,
          })),
        })),
      })),
    };
  }

  /** The last fill queued: each fill runs in turn behind it. */
  let filling: Promise<unknown> = Promise.resolve();
  function inTurn<T>(task: () => Promise<T>): Promise<T> {
    const run = filling.then(task, task);
    filling = run.catch(() => undefined);
    return run;
  }

  /** Fill one title's Title folder, touching its sheet when it writes. */
  async function fillOne(titleId: string): Promise<LayoutFillOutcome> {
    const source = storage.titleSource(titleId);
    if (source === null) {
      return NOTHING;
    }
    const root = storage
      .libraryFolders()
      .find((listed) => listed.id === source.folderId)?.path;
    if (root === undefined || (await readableFolder(root)) !== 'readable') {
      return NOTHING;
    }
    const held = heldFiles(titleId, source.sourceFolder);
    if (held === null) {
      return NOTHING;
    }
    const records = storage.fillRecordsIn(
      source.folderId,
      replaceablePaths(held)
    );
    const { recorded, ...outcome } = await fillLayout(
      media,
      root,
      held,
      records
    );
    if (recorded.length > 0) {
      storage.recordFills(source.folderId, recorded);
    }
    if (outcome.written.length > 0) {
      librarySheet.touch([source.folderId]);
    }
    return outcome;
  }

  /** The titles touched and not yet filled. */
  const pending = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** Take every pending title and queue its fill behind any in flight. */
  function fillPending(): Promise<void> {
    clearTimeout(timer);
    timer = undefined;
    const titles = [...pending];
    pending.clear();
    return inTurn(async () => {
      // A title the fill cannot reach fills nothing and fails no write.
      for (const titleId of titles) {
        await fillOne(titleId).catch(() => undefined);
      }
    });
  }

  return {
    fill: (titleId) => inTurn(() => fillOne(titleId)),
    touch(titleIds) {
      // A write that names no title (a scan stamp) never restarts the delay.
      if (titleIds.length === 0) {
        return;
      }
      for (const titleId of titleIds) {
        pending.add(titleId);
      }
      clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        void fillPending();
      }, LAYOUT_FILL_DELAY_MS);
    },
    flush: fillPending,
  };
}
