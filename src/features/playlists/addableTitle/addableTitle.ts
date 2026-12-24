import type { Movie, PlaylistItem, PlaylistItemRef, Series } from '@/types';
import { spellYearSpan, toRuntimeLabel } from '@/utils';
import { playlistItemKey } from '@/utils/playlistItemKey/playlistItemKey';

/** A title as the **Add titles dialog** lists it. */
export interface AddableTitle {
  /** What it is in a playlist, and its row there until the server answers. */
  item: PlaylistItem;
  /** The line under its title. */
  sub: string;
}

function itemOf(
  ref: PlaylistItemRef,
  { id, title, year, posterPath, backdropPath }: Movie | Series,
  runtimeMinutes: number | null
): PlaylistItem {
  return {
    key: playlistItemKey(ref),
    ref,
    title,
    year,
    seasonCount: null,
    episodeCount: null,
    runtimeMinutes,
    art: { titleId: id, posterPath, backdropPath },
  };
}

/** A movie, over its year and length, whichever are known. */
export function addableMovie(movie: Movie): AddableTitle {
  const { id, year, runtimeMinutes } = movie;
  return {
    item: itemOf({ kind: 'movie', movieId: id }, movie, runtimeMinutes),
    sub: [year === null ? null : String(year), toRuntimeLabel(runtimeMinutes)]
      .filter((fact) => fact !== null)
      .join(' · '),
  };
}

/** A whole series, over its **Year range**: its read counts no episodes. */
export function addableSeries(series: Series): AddableTitle {
  return {
    item: itemOf({ kind: 'series', seriesId: series.id }, series, null),
    sub: spellYearSpan(series.year, series.endYear) ?? '',
  };
}

/** ASCII letters folded, as the stored lists fold them (`COLLATE NOCASE`). */
const folded = (title: string) =>
  title.replace(/[A-Z]/g, (letter) => letter.toLowerCase());

/** Movies and series in one A to Z, the order the **Library tree** lists. */
export const inTitleOrder = (items: PlaylistItem[]): PlaylistItem[] =>
  items
    .map((item) => ({ item, name: folded(item.title) }))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
    .map(({ item }) => item);

/** The titles whose name holds what was typed, whatever the case. */
export function matchingTitles(
  titles: AddableTitle[],
  query: string
): AddableTitle[] {
  const typed = query.trim().toLowerCase();
  return titles.filter(({ item }) => item.title.toLowerCase().includes(typed));
}
