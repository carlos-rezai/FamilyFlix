import { useCallback } from 'react';

import type {
  Episode,
  EpisodeMenuItem,
  EpisodeWatchState,
  WatchMark,
} from '@/types';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { saveEpisodeWatched } from '@/api/saveEpisodeWatched/saveEpisodeWatched';
import { useMarkUndo } from '@/hooks/useMarkUndo/useMarkUndo';
import {
  useOptimisticEdit,
  type EditRecord,
} from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import {
  altersWatchState,
  spellCount,
  withWatchMark,
  withWatchState,
} from '@/utils';
import { saveWatchMark, saveWatchStates } from '../api/api';
import { episodesUpTo } from '../episodesUpTo/episodesUpTo';
import { patchEpisodes, restoreEpisodes } from '../patchEpisodes/patchEpisodes';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';

export interface UseWatchedEditResult {
  /** The **Watched button**: flip one episode's mark. */
  toggleEpisode: (episodeId: string) => void;
  /** What one episode's **Episode menu** offers, in order. */
  menuItemsFor: (episodeId: string) => EpisodeMenuItem[];
  /**
   * The **Watched menu**: mark every episode of `season` watched; with none
   * named, the whole show's, its specials included.
   */
  markAll: (season?: number) => void;
  /** The **Watched reset** over `season`, or over the whole show. */
  resetAll: (season?: number) => void;
}

/** The **Watch mark** a watched flag stands for. */
const flagMark = (watched: boolean): WatchMark =>
  watched ? 'watched' : 'unwatched';

const episodes = (count: number) => spellCount(count, 'episode');

/** What the **Undo notice** says a **Watch mark** did to `count` episodes. */
const markedMessage: Record<WatchMark, (count: number) => string> = {
  watched: (count) => `Marked ${episodes(count)} watched.`,
  unwatched: (count) => `Marked ${episodes(count)} unwatched.`,
  reset: (count) => `Cleared the progress of ${episodes(count)}.`,
};

/** What it says of a **Watched reset**, where **Start over** clears progress. */
const resetMessage = (count: number) => `Reset ${episodes(count)}.`;

const ALL_WATCHED = 'Every episode is already watched.';
const NOTHING_TO_RESET = 'Nothing to reset.';
const NOTHING_UP_TO_HERE = 'Everything up to here is already watched.';

/**
 * The marks made from one episode, or over a whole season or show, on the held
 * series read: each shown at once and, if the save is refused, what it marked
 * put back in silence. The **Episode menu**'s and the **Watched menu**'s go
 * through the series' marks route and, once stored, raise an **Undo notice**;
 * so does the **Watched button**'s over an episode in progress, whose **Resume
 * position** it costs. Its other presses go through the episode's own route, in
 * silence.
 *
 * A mark over many is about the episodes it would change: marking **Up to
 * here** or a season or show, those not yet **Watched**; a **Watched reset**,
 * those **Watched** or holding a position. With none, a plain notice says so
 * and nothing is sent.
 *
 * Every press starts a mark, one with nothing to do included, and only the
 * latest can be undone, which is `useMarkUndo`'s to keep.
 */
export function useWatchedEdit(
  detail: HeldSeries | null,
  editSeries: EditRecord<HeldSeries>
): UseWatchedEditResult {
  const edit = useOptimisticEdit(detail, editSeries);
  const startMark = useMarkUndo(detail?.id ?? null);
  const { notify } = useSnackbar();

  const episodeOf = useCallback(
    (episodeId: string) =>
      detail?.seasons
        .flatMap((season) => season.episodes)
        .find((episode) => episode.id === episodeId),
    [detail]
  );

  const mark = useCallback(
    (
      targets: Episode[],
      as: WatchMark,
      save: (seriesId: string) => Promise<WatchMark>
    ) => {
      const ids = new Set(targets.map((episode) => episode.id));
      edit<WatchMark, Episode[]>({
        next: as,
        capture: () => targets,
        apply: (held, value) =>
          patchEpisodes(held, (episode) =>
            ids.has(episode.id) ? withWatchMark(episode, value) : episode
          ),
        restore: restoreEpisodes,
        save,
      });
    },
    [edit]
  );

  /** Put `before` back at once and post it; refused, the mark `as` returns. */
  const undo = useCallback(
    (before: EpisodeWatchState[], as: WatchMark) => {
      const byId = new Map(before.map((state) => [state.id, state]));
      edit<EpisodeWatchState[], null>({
        next: before,
        capture: () => null,
        apply: (held) =>
          patchEpisodes(held, (episode) => {
            const state = byId.get(episode.id);
            return state === undefined
              ? episode
              : withWatchState(episode, state);
          }),
        // Told by the mark, not captured: `edit` holds the read from before it.
        restore: (held) =>
          patchEpisodes(held, (episode) =>
            byId.has(episode.id) ? withWatchMark(episode, as) : episode
          ),
        save: (seriesId) =>
          saveWatchStates(seriesId, before).then(() => before),
      });
    },
    [edit]
  );

  /** A mark that can be undone, through the series' marks route. */
  const markWithUndo = useCallback(
    (
      targets: Episode[],
      as: WatchMark,
      message: (count: number) => string = markedMessage[as]
    ) => {
      const offerUndo = startMark();
      mark(targets, as, async (seriesId) => {
        const ids = targets.map((episode) => episode.id);
        const before = await saveWatchMark(seriesId, ids, as);
        if (before.length > 0) {
          offerUndo(message(before.length), () => undo(before, as));
        }
        return as;
      });
    },
    [startMark, mark, undo]
  );

  /**
   * A mark over a run of episodes, asked only of those it would change. With
   * none, a plain notice says `nothingToDo` and nothing is sent; an empty run
   * does nothing at all.
   */
  const markMany = useCallback(
    (
      run: Episode[],
      as: WatchMark,
      nothingToDo: string,
      message?: (count: number) => string
    ) => {
      if (run.length === 0) {
        return;
      }
      const targets = run.filter((episode) => altersWatchState(episode, as));
      if (targets.length === 0) {
        startMark();
        notify({ variant: 'info', message: nothingToDo });
        return;
      }
      markWithUndo(targets, as, message);
    },
    [startMark, notify, markWithUndo]
  );

  const markUpTo = useCallback(
    (episodeId: string) =>
      markMany(
        episodesUpTo(detail?.seasons ?? [], episodeId),
        'watched',
        NOTHING_UP_TO_HERE
      ),
    [detail, markMany]
  );

  /** The episodes of `season` (`0` is the specials), or of the whole show. */
  const episodesIn = useCallback(
    (season?: number) =>
      (detail?.seasons ?? [])
        .filter((held) => season === undefined || held.number === season)
        .flatMap((held) => held.episodes),
    [detail]
  );

  const markAll = useCallback(
    (season?: number) => markMany(episodesIn(season), 'watched', ALL_WATCHED),
    [episodesIn, markMany]
  );

  const resetAll = useCallback(
    (season?: number) =>
      markMany(episodesIn(season), 'reset', NOTHING_TO_RESET, resetMessage),
    [episodesIn, markMany]
  );

  const toggleEpisode = useCallback(
    (episodeId: string) => {
      const episode = episodeOf(episodeId);
      if (episode === undefined) {
        return;
      }
      if (episode.status === 'in-progress') {
        markWithUndo([episode], 'watched');
        return;
      }
      startMark();
      const next = !episode.watched;
      mark([episode], flagMark(next), () =>
        saveEpisodeWatched(episodeId, next).then(flagMark)
      );
    },
    [episodeOf, startMark, mark, markWithUndo]
  );

  const menuItemsFor = useCallback(
    (episodeId: string): EpisodeMenuItem[] => {
      const episode = episodeOf(episodeId);
      if (episode === undefined) {
        return [];
      }
      const item = (label: string, as: WatchMark): EpisodeMenuItem => ({
        label,
        onSelect: () => markWithUndo([episode], as),
      });
      return [
        episode.watched
          ? item('Mark as unwatched', 'unwatched')
          : item('Mark as watched', 'watched'),
        {
          label: 'Mark everything up to here as watched',
          onSelect: () => markUpTo(episodeId),
        },
        ...(episode.status === 'in-progress'
          ? [item('Start over (clear progress)', 'reset')]
          : []),
      ];
    },
    [episodeOf, markWithUndo, markUpTo]
  );

  return { toggleEpisode, menuItemsFor, markAll, resetAll };
}
