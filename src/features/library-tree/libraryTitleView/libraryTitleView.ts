import type { DeleteSubject, DetailsState, LibraryTitle } from '@/types';
import {
  enrichPath,
  movieFormPath,
  moviePath,
  seriesPath,
  spellCount,
  spellYearSpan,
} from '@/utils';

/** The tone of a **Details state**'s dot, a theme colour's name. */
export type DotTone = 'success' | 'info' | 'warning';

/** A **Title folder** row's words, every sentence spelled once. */
export interface TitleFolderView {
  /** The film's year, a show's **Year range**; `null` with none. */
  year: string | null;
  badge: 'Linked' | 'Copied';
  /** _N files_, or _N seasons · N episodes_. */
  files: string;
  dot: { tone: DotTone; label: string };
  /** _Can’t be reached right now_ for an unreachable title, else `null`. */
  unreachable: string | null;
}

const DOTS: Record<DetailsState, { tone: DotTone; label: string }> = {
  synced: { tone: 'success', label: 'Synced with TMDB' },
  own: { tone: 'info', label: 'Your own details' },
  none: { tone: 'warning', label: 'No details' },
};

/** Pure: a **Library title** → its **Title folder** row's words. */
export function titleFolderView(title: LibraryTitle): TitleFolderView {
  return {
    year:
      title.kind === 'movie'
        ? title.year === null
          ? null
          : String(title.year)
        : spellYearSpan(title.year, title.endYear),
    badge: title.linkedFiles === null ? 'Copied' : 'Linked',
    files:
      title.kind === 'movie'
        ? spellCount(title.files, 'file')
        : `${spellCount(title.seasons, 'season')} · ${spellCount(title.episodes, 'episode')}`,
    dot: DOTS[title.details],
    unreachable:
      title.linkedFiles === 'unreachable' ? 'Can’t be reached right now' : null,
  };
}

/** Where a **Title folder** row's presses go, `addLeaving`'s precedent. */
export interface TitlePaths {
  /** The **Movie form**'s edit of the title. */
  edit: string;
  /** The title's own page. */
  page: string;
  /**
   * Its Sync from the tree, **Started on arrival** with `from=manage`, so its
   * _Finish_ goes back onto the tree.
   */
  sync: string;
}

/**
 * Pure: a **Library title** → where _Edit details_, the peek's press and
 * _Sync with TMDB_ go.
 */
export function titlePaths(title: LibraryTitle): TitlePaths {
  return title.kind === 'movie'
    ? {
        edit: movieFormPath({ movie: title.id }),
        page: moviePath(title.id),
        sync: enrichPath({ movie: title.id, start: true, from: 'manage' }),
      }
    : {
        edit: movieFormPath({ series: title.id }),
        page: seriesPath(title.id),
        sync: enrichPath({ series: title.id, start: true, from: 'manage' }),
      };
}

/** The **Clear dialog**'s words (log 47 Q13), `DeleteView`'s twin. */
export interface ClearView {
  /** _Clear details?_, or _Clear details of 3 titles?_. */
  heading: string;
  /** The sentence under the heading. */
  subtitle: string;
  /** **What goes**. */
  goes: string[];
  /** **What stays**. */
  stays: string[];
}

/** Everything a **Clear details** empties, as the dialog lists it. */
const CLEAR_GOES = [
  'Year, synopsis, credits and genres',
  'Poster, backdrop and artwork',
  'Its TMDB match and score',
];

/** One title or several, as a list (log 85 Q20). */
const listOf = <T>(subject: T | readonly T[]): readonly T[] =>
  Array.isArray(subject) ? (subject as readonly T[]) : [subject as T];

/** Pure: the one title a dialog is asked of, or `null` for several. */
export function onlyTitle<T>(subject: T | readonly T[]): T | null {
  const list = listOf(subject);
  return list.length === 1 ? list[0] : null;
}

/**
 * Pure: a **Library title**, or several, → the **Clear dialog**'s words. A
 * list of one reads as the title alone.
 */
export function clearView(
  subject: LibraryTitle | readonly LibraryTitle[]
): ClearView {
  const titles = listOf(subject);
  if (titles.length === 1) {
    const title = titles[0];
    const noun = title.kind === 'movie' ? 'movie' : 'series';
    return {
      heading: 'Clear details?',
      subtitle: `The ${noun} stays in your library under its title, with no details, until you edit it or sync it with TMDB.`,
      goes: [...CLEAR_GOES],
      stays: ['Its title and files', 'Watch history, rating and heart'],
    };
  }
  return {
    heading: `Clear details of ${spellCount(titles.length, 'title')}?`,
    subtitle:
      'They stay in your library under their titles, with no details, until you edit them or sync them with TMDB.',
    goes: [...CLEAR_GOES],
    stays: ['Their titles and files', 'Watch history, rating and heart'],
  };
}

/** The **Delete dialog**'s words (log 47 Q12, log 52 Q4, Q8). */
export interface DeleteView {
  /** _Delete “Coco”?_ */
  heading: string;
  /** The sentence under it: the title leaves FamilyFlix, not undone here. */
  subtitle: string;
  /** **What goes**. */
  goes: string[];
  /** **What stays**: what the delete leaves on disk, else _Nothing_. */
  stays: string[];
  /** _Delete movie_ / _Delete series_. */
  confirm: string;
  /** The **Dialog loader**'s label once **Shown**: _Deleting “Coco”_. */
  loader: string;
  /** A failed delete's line: _Couldn’t delete “Coco”. Try again._ */
  failure: string;
}

const SHARED_GOES = [
  'Its details, poster and artwork',
  'Its watch history, rating and heart',
];

/** What goes beyond the details and history: a copied title's copy. */
function filesGoing(title: DeleteSubject): string[] {
  return title.linkedFiles === null
    ? ['FamilyFlix’s copy of its video and subtitles']
    : [];
}

/** What stays, by the title's files: a Delete keeps originals. */
function filesStaying(title: DeleteSubject): string[] {
  switch (title.linkedFiles) {
    case 'folder':
      return ['Its folder, in your library folder'];
    case 'videos':
      return ['Its video file(s), in your library folder'];
    case 'shared':
      return ['Its video file(s), which another title plays'];
    case 'unreachable':
      return [`Its files on ${title.path} — they can’t be reached right now`];
    default:
      return title.originalPath !== null
        ? [
            'Your original in its library folder — Scan all folders would bring it back',
          ]
        : ['Nothing'];
  }
}

/**
 * Pure: a title, or several, → the **Delete dialog**'s words. A Delete keeps
 * originals, so a linked title's files are listed under What stays, where
 * they lie. A list of one reads as the title alone; several are counted:
 * the copied ones' copies go, the linked ones' files stay.
 */
export function deleteView(
  subject: DeleteSubject | readonly DeleteSubject[]
): DeleteView {
  const list = listOf(subject);
  if (list.length === 1) {
    const title = list[0];
    const noun = title.kind === 'movie' ? 'movie' : 'series';
    return {
      heading: `Delete “${title.title}”?`,
      subtitle: `This takes the ${noun} out of FamilyFlix. It can’t be undone from here.`,
      goes: [...SHARED_GOES, ...filesGoing(title)],
      stays: filesStaying(title),
      confirm: `Delete ${noun}`,
      loader: `Deleting “${title.title}”`,
      failure: `Couldn’t delete “${title.title}”. Try again.`,
    };
  }
  const many = spellCount(list.length, 'title');
  const copied = list.filter((title) => title.linkedFiles === null).length;
  const linked = list.length - copied;
  return {
    heading: `Delete ${many}?`,
    subtitle:
      'This takes them out of FamilyFlix. It can’t be undone from here.',
    goes: [
      'Their details, poster and artwork',
      'Their watch history, rating and heart',
      ...(copied > 0
        ? [`FamilyFlix’s copies of ${spellCount(copied, 'title')}`]
        : []),
    ],
    stays: [
      ...(linked > 0
        ? [`The files of ${spellCount(linked, 'linked title')}, where they lie`]
        : []),
      'Everything else in your Library folders',
    ],
    confirm: `Delete ${many}`,
    loader: `Deleting ${many}`,
    failure: `Couldn’t delete ${many}. Try again.`,
  };
}
