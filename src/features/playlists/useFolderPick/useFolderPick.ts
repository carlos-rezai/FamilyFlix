import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react';

import { fetchMovieGrid } from '@/api/fetchMovieGrid/fetchMovieGrid';
import { fetchSeriesHome } from '@/api/fetchSeriesHome/fetchSeriesHome';
import type { PlaylistItem, PlaylistItemRef, TitlePick } from '@/types';
import { NO_PICK, pickSize } from '@/utils';
import {
  addableMovie,
  addableSeries,
  inTitleOrder,
} from '../addableTitle/addableTitle';

export interface FolderPick {
  /** The movies and whole series the playlist holds. */
  inPlaylist: TitlePick;
  /** The **Pick**, less any title that has joined the playlist since. */
  pick: TitlePick;
  /** How many titles it names. */
  count: number;
  onPick: (pick: TitlePick) => void;
  /** Hand the picked titles to `onAdd`, A to Z. Never rejects. */
  addPicked: () => Promise<void>;
  /** The box around the tree, which takes the focus a gone button had. */
  scroller: RefObject<HTMLDivElement | null>;
}

/** `pick` without the titles `gone` names; itself when it names none. */
function without(pick: TitlePick, gone: TitlePick): TitlePick {
  const movies = new Set(gone.movieIds);
  const series = new Set(gone.seriesIds);
  const left = {
    movieIds: pick.movieIds.filter((id) => !movies.has(id)),
    seriesIds: pick.seriesIds.filter((id) => !series.has(id)),
  };
  return pickSize(left) === pickSize(pick) ? pick : left;
}

/** Every movie and whole series, A to Z together. */
async function readTitles(): Promise<PlaylistItem[]> {
  const [{ movies }, { series }] = await Promise.all([
    fetchMovieGrid({ sort: 'a-z' }),
    fetchSeriesHome({ sort: 'a-z' }),
  ]);
  return inTitleOrder([
    ...movies.map((movie) => addableMovie(movie).item),
    ...series.map((show) => addableSeries(show).item),
  ]);
}

/**
 * The **Pick** of the **Add titles dialog**'s _Folders_. The tree picks ids;
 * the titles' names and rows come from the lists the other tabs read, asked for
 * on mount, and again on a press if that read was refused. Refused twice, the
 * press does nothing and the Pick stays.
 */
export function useFolderPick(
  items: PlaylistItemRef[],
  onAdd: (items: PlaylistItem[]) => void
): FolderPick {
  const inPlaylist = useMemo(
    (): TitlePick => ({
      movieIds: items.flatMap((item) =>
        item.kind === 'movie' ? [item.movieId] : []
      ),
      seriesIds: items.flatMap((item) =>
        item.kind === 'series' ? [item.seriesId] : []
      ),
    }),
    [items]
  );

  const [picked, setPicked] = useState(NO_PICK);
  const pick = without(picked, inPlaylist);
  if (pick !== picked) {
    setPicked(pick);
  }
  const count = pickSize(pick);

  const reading = useRef<Promise<PlaylistItem[] | null> | null>(null);
  const titles = () =>
    (reading.current ??= readTitles().catch(() => {
      reading.current = null;
      return null;
    }));
  const titlesRef = useRef(titles);
  useEffect(() => {
    void titlesRef.current();
  }, []);

  const adding = useRef(false);
  const addPicked = async () => {
    if (adding.current) {
      return;
    }
    adding.current = true;
    const read = await titles();
    adding.current = false;
    if (read === null) {
      return;
    }
    const movies = new Set(pick.movieIds);
    const series = new Set(pick.seriesIds);
    const added = read.filter(({ ref }) =>
      ref.kind === 'movie' ? movies.has(ref.movieId) : series.has(ref.seriesId)
    );
    setPicked((current) => without(current, pick));
    if (added.length > 0) {
      onAdd(added);
    }
  };

  // _Add 12 titles_ and _Clear selection_ leave with the Pick, and would take
  // the focus out of the dialog with them.
  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (count === 0 && document.activeElement === document.body) {
      scroller.current?.focus();
    }
  }, [count]);

  return { inPlaylist, pick, count, onPick: setPicked, addPicked, scroller };
}
