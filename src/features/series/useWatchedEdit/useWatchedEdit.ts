import { useCallback, useRef } from 'react';

import type {
  Episode,
  EpisodeMenuItem,
  EpisodeWatchState,
  WatchMark,
} from '@/types';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { saveEpisodeWatched } from '@/api/saveEpisodeWatched/saveEpisodeWatched';
import {
  useOptimisticEdit,
  type EditRecord,
} from '@/hooks/useOptimisticEdit/useOptimisticEdit';
import { useUndoNotice } from '@/hooks/useUndoNotice/useUndoNotice';
import { saveWatchMark, saveWatchStates } from '../api/api';
import { episodesUpTo } from '../episodesUpTo/episodesUpTo';
import {
  markedAs,
  patchEpisodes,
  restoreEpisodes,
  withWatchState,
} from '../markEpisodes/markEpisodes';
import type { HeldSeries } from '../useSeriesRead/useSeriesRead';

export interface UseWatchedEditResult {
  /** The **Watched button**: flip one episode's mark. */
  toggleEpisode: (episodeId: string) => void;
  /** What one episode's **Episode menu** offers, in order. */
  menuItemsFor: (episodeId: string) => EpisodeMenuItem[];
}

/** The **Watch mark** a watched flag stands for. */
const flagMark = (watched: boolean): WatchMark =>
  watched ? 'watched' : 'unwatched';

const episodes = (count: number) =>
  `${count} ${count === 1 ? 'episode' : 'episodes'}`;

/** What the **Undo notice** says a **Watch mark** did to `count` episodes. */
const markedMessage: Record<WatchMark, (count: number) => string> = {
  watched: (count) => `Marked ${episodes(count)} watched.`,
  unwatched: (count) => `Marked ${episodes(count)} unwatched.`,
  reset: (count) => `Cleared the progress of ${episodes(count)}.`,
};

const NOTHING_UP_TO_HERE = 'Everything up to here is already watched.';

/**
 * The marks made from one episode, over the held series read: each shown at
 * once and, if the save is refused, what it marked put back in silence. The **Episode
 * menu**'s go through the series' marks route and, once stored, raise an **Undo
 * notice**; so does the **Watched button**'s over an episode in progress, whose
 * **Resume position** it costs. Its other presses go through the episode's own
 * route, in silence.
 *
 * Marking everything **Up to here** is about the episodes not yet **Watched**;
 * with none, a plain notice says so and nothing is sent.
 *
 * Every press takes the standing notice off, and only the latest may raise one:
 * an older mark's earlier states no longer describe the screen.
 */
export function useWatchedEdit(
  detail: HeldSeries | null,
  editSeries: EditRecord<HeldSeries>
): UseWatchedEditResult {
  const edit = useOptimisticEdit(detail, editSeries);
  const { raise, retract } = useUndoNotice();
  const { notify } = useSnackbar();
  const latestPress = useRef(0);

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
            ids.has(episode.id) ? markedAs(episode, value) : episode
          ),
        restore: restoreEpisodes,
        save,
      });
    },
    [edit]
  );

  /** A press begins: the standing _Undo_ goes. Answers the press's number. */
  const press = useCallback(() => {
    retract();
    latestPress.current += 1;
    return latestPress.current;
  }, [retract]);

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
            byId.has(episode.id) ? markedAs(episode, as) : episode
          ),
        save: (seriesId) =>
          saveWatchStates(seriesId, before).then(() => before),
      });
    },
    [edit]
  );

  /** A mark that can be undone, through the series' marks route. */
  const markWithUndo = useCallback(
    (targets: Episode[], as: WatchMark) => {
      const pressed = press();
      mark(targets, as, async (seriesId) => {
        const ids = targets.map((episode) => episode.id);
        const before = await saveWatchMark(seriesId, ids, as);
        if (before.length > 0 && pressed === latestPress.current) {
          raise(markedMessage[as](before.length), () => undo(before, as));
        }
        return as;
      });
    },
    [press, mark, raise, undo]
  );

  const markUpTo = useCallback(
    (episodeId: string) => {
      const unwatched = episodesUpTo(detail?.seasons ?? [], episodeId).filter(
        (episode) => !episode.watched
      );
      if (unwatched.length === 0) {
        press();
        notify({ variant: 'info', message: NOTHING_UP_TO_HERE });
        return;
      }
      markWithUndo(unwatched, 'watched');
    },
    [detail, press, notify, markWithUndo]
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
      press();
      const next = !episode.watched;
      mark([episode], flagMark(next), () =>
        saveEpisodeWatched(episodeId, next).then(flagMark)
      );
    },
    [episodeOf, press, mark, markWithUndo]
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

  return { toggleEpisode, menuItemsFor };
}
