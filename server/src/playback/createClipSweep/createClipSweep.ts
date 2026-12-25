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
   * going already is the one answered; one being stopped is waited for first.
   * Resolves when the run ends; never rejects.
   */
  start(): Promise<void>;
  /**
   * Kill the cut in hand; resolves once its process is gone. A cut already
   * done is stored and recorded first.
   */
  stop(): Promise<void>;
}

/** A clip's file name in its title's **Media folder**. */
const CLIP_NAME = 'backdrop.clip.mp4';

/** Hand the event loop a turn, so a waiting request is served. */
function yieldToEventLoop(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

/**
 * The **Clip sweep**: every title with no current **Backdrop clip**, movies
 * then series, each A to Z, cut one at a time from its **Clip source** by
 * `playback.clip`, written into its **Media folder** and recorded. The folder
 * is reserved only once a clip is in hand, so a title that gives none is left
 * as it was; it is passed over and asked again on the next run. Before each cut
 * it yields to the event loop, so a request waits behind at most one.
 */
export function createClipSweep({
  storage,
  media,
  playback,
  isShuttingDown,
}: ClipSweepDeps): ClipSweep {
  /** The last run asked for: going, being stopped, or waiting on one that is. */
  let latest: { stopping: AbortController; done: Promise<void> } | null = null;

  /** The signal is not read past the cut: a clip in hand is always kept. */
  const cutOne = async (
    title: UnclippedTitle,
    signal: AbortSignal
  ): Promise<void> => {
    const outcome = await playback.clip(title, signal);
    if (outcome.kind === 'none') {
      return;
    }
    const folder = lateReserve({ storage, media }, title.kind, title);
    const stored = await media.storeNamed(folder(), CLIP_NAME, outcome.clip);
    storage.recordBackdropClip(title.kind, title.id, title, stored);
  };

  const run = async (signal: AbortSignal): Promise<void> => {
    if (
      signal.aborted ||
      isShuttingDown() ||
      !storage.settings().movingBackdrop
    ) {
      return;
    }
    for (const title of storage.unclippedTitles()) {
      // Before the first cut too: what asked for a stop goes on ahead of it.
      await yieldToEventLoop();
      if (signal.aborted) {
        return;
      }
      try {
        await cutOne(title, signal);
      } catch {
        // One clip that can't be written is passed over, never the whole run.
      }
    }
  };

  return {
    start() {
      if (latest !== null && !latest.stopping.signal.aborted) {
        return latest.done;
      }
      const stopping = new AbortController();
      const done = (latest?.done ?? Promise.resolve())
        .then(() => run(stopping.signal))
        .catch(() => undefined)
        .finally(() => {
          if (latest?.stopping === stopping) {
            latest = null;
          }
        });
      latest = { stopping, done };
      return done;
    },
    async stop() {
      latest?.stopping.abort();
      await latest?.done;
    },
  };
}
