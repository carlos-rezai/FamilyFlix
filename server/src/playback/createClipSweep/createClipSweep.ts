import type { StoredVideo } from '@/types';

import type { LibraryStorage, UnclippedTitle } from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import { lateReserve } from '../../media/lateReserve/lateReserve';
import type { Playback } from '../createPlayback/createPlayback';

/** What the **Clip sweep** reads, cuts, stores and records through. */
export interface ClipSweepDeps {
  storage: Pick<
    LibraryStorage,
    | 'settings'
    | 'unclippedTitles'
    | 'clipSourceOf'
    | 'recordBackdropClip'
    | 'mediaFolderOf'
    | 'recordMediaFolder'
  >;
  media: Media;
  playback: Pick<Playback, 'clip'>;
  /** Whether the **Ordered shutdown** has begun: from then on no run starts. */
  isShuttingDown: () => boolean;
}

/** The **Clip sweep**: one background pass over the titles with no clip. */
export interface ClipSweep {
  /**
   * Cut what has no **Backdrop clip**, if **Moving backdrop** is on. A run
   * going already is the one answered, and lists the titles again before it
   * ends; one being stopped is waited for first.
   * Resolves when the run ends; never rejects.
   */
  start(): Promise<void>;
  /**
   * Kill the cut in hand; resolves once its process is gone. A cut already
   * done is stored and recorded first. Forgets which titles gave no clip, so
   * the next run asks them again.
   */
  stop(): Promise<void>;
}

/** A clip's file name in its title's **Media folder**. */
const CLIP_NAME = 'backdrop.clip.mp4';

/** Hand the event loop a turn, so a waiting request is served. */
function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

/** Whether a title's **Clip source** as it is now is still `video`. */
function isSource(now: StoredVideo | null, video: StoredVideo): boolean {
  return (
    now !== null &&
    now.videoPath === video.videoPath &&
    now.videoFolderId === video.videoFolderId
  );
}

/** One run of the sweep. */
interface SweepRun {
  stopping: AbortController;
  /** Asked for since the titles were last listed, so they are listed again. */
  asked: boolean;
  done: Promise<void>;
}

/**
 * The **Clip sweep**: every title with no current **Backdrop clip**, movies
 * then series, each A to Z, cut one at a time from its **Clip source** by
 * `playback.clip`, written into its **Media folder** and recorded. The folder
 * is reserved only once a clip is in hand, so a title that gives none is left
 * as it was. It is remembered with its video, and asked again only once that
 * is another, after a `stop`, or on the next start of FamilyFlix. Before each
 * cut it yields to the event loop, so a request waits behind at most one.
 */
export function createClipSweep({
  storage,
  media,
  playback,
  isShuttingDown,
}: ClipSweepDeps): ClipSweep {
  /** The last run asked for: going, being stopped, or waiting on one that is. */
  let latest: SweepRun | null = null;
  /** The titles that gave no clip, by id, each with the video that didn't. */
  const gaveNone = new Map<string, StoredVideo>();

  const isCurrent = (title: UnclippedTitle): boolean =>
    isSource(storage.clipSourceOf(title.kind, title.id), title);

  /**
   * Whether the title gave a clip. The signal is not read past the cut: a clip
   * in hand is kept, unless its title is gone or has another video by then.
   */
  const cutOne = async (
    title: UnclippedTitle,
    signal: AbortSignal
  ): Promise<boolean> => {
    const outcome = await playback.clip(title, signal);
    if (outcome.kind === 'none') {
      return false;
    }
    if (!isCurrent(title)) {
      return true;
    }
    const folder = lateReserve({ storage, media }, title.kind, title);
    const stored = await media.storeNamed(folder(), CLIP_NAME, outcome.clip);
    if (isCurrent(title)) {
      storage.recordBackdropClip(title.kind, title.id, title, stored);
    } else {
      media.removeFile(stored);
    }
    return true;
  };

  /** List the titles once, and cut each that has not given none already. */
  const pass = async (signal: AbortSignal): Promise<void> => {
    for (const title of storage.unclippedTitles()) {
      if (isSource(gaveNone.get(title.id) ?? null, title)) {
        continue;
      }
      // Before the first cut too: what asked for a stop goes on ahead of it.
      await yieldToEventLoop();
      if (signal.aborted) {
        return;
      }
      // A clip that can't be written counts as none, or every change after it
      // would cut it again; it never ends the run.
      const gave = await cutOne(title, signal).catch(() => false);
      // A cut killed by `stop` says nothing of its video.
      if (!gave && !signal.aborted) {
        gaveNone.set(title.id, title);
      }
    }
  };

  const sweep = async (run: SweepRun): Promise<void> => {
    const { signal } = run.stopping;
    try {
      while (
        run.asked &&
        !signal.aborted &&
        !isShuttingDown() &&
        storage.settings().movingBackdrop
      ) {
        run.asked = false;
        await pass(signal);
      }
    } finally {
      // In the same turn as the last look at `asked`, so no start is lost.
      if (latest === run) {
        latest = null;
      }
    }
  };

  return {
    start() {
      if (latest !== null && !latest.stopping.signal.aborted) {
        latest.asked = true;
        return latest.done;
      }
      const before = latest?.done ?? Promise.resolve();
      const run: SweepRun = {
        stopping: new AbortController(),
        asked: true,
        done: before.then(() => sweep(run)).catch(() => undefined),
      };
      latest = run;
      return run.done;
    },
    async stop() {
      gaveNone.clear();
      latest?.stopping.abort();
      await latest?.done;
    },
  };
}
