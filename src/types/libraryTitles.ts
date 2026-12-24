/**
 * A title's **Details state**, a Title folder row's dot: `synced` — a TMDB
 * match held; `none` — nothing a Sync fills held; `own` — anything else.
 */
export const DETAILS_STATES = ['synced', 'own', 'none'] as const;

export type DetailsState = (typeof DETAILS_STATES)[number];

/**
 * A title's **Linked files**, the kind a Delete keeps: its Source folder
 * whole, its unshared linked videos alone, videos another held title plays
 * too (`shared`), or files whose Library folder can't be read right now. A
 * copied title has none: `null`.
 */
export type LinkedFiles = 'folder' | 'videos' | 'shared' | 'unreachable';

/** What both kinds of **Library title** carry. */
interface LibraryTitleBase {
  id: string;
  title: string;
  year: number | null;
  /**
   * Absolute: a linked title's Source folder (a Collection folder film's
   * video), else its Media folder.
   */
  path: string;
  /** `null` for a copied title. */
  linkedFiles: LinkedFiles | null;
  /** A copied title's Source folder in a Library folder, absolute; else `null`. */
  originalPath: string | null;
  details: DetailsState;
  /**
   * The **Library folder** it sits under in the **Library tree**: its own,
   * else its first linked video's; `null` under _Added in FamilyFlix_.
   */
  libraryFolderId: string | null;
  /** Its Title folder's name, else its Media folder's. */
  folderName: string;
  /** Its genres' names, in held order. */
  genres: string[];
  /** The household's rating, 0 to 10; `null` unrated. */
  rating: number | null;
  /** TMDB's score, 0 to 10; `null` with none. */
  tmdbScore: number | null;
}

/**
 * One **Library title** as `GET /api/library-tree` answers it: a film with
 * its file count, or a show with its Year range and counts.
 */
export type LibraryTitle =
  | (LibraryTitleBase & { kind: 'movie'; files: number })
  | (LibraryTitleBase & {
      kind: 'series';
      endYear: number | null;
      seasons: number;
      episodes: number;
    });

/**
 * A title's **Delete facts**: what its **Delete dialog** reads to say what
 * goes and what stays, the Manage library list's and a detail read's alike.
 */
export type DeleteFacts = Pick<
  LibraryTitle,
  'path' | 'linkedFiles' | 'originalPath'
>;

/** What `deleteView` reads off a title: a **Library title**'s, or a page's. */
export type DeleteSubject = Pick<LibraryTitle, 'kind' | 'title'> & DeleteFacts;

/** A film **Library title**. */
export type LibraryMovieTitle = Extract<LibraryTitle, { kind: 'movie' }>;

/** A show **Library title**. */
export type LibrarySeriesTitle = Extract<LibraryTitle, { kind: 'series' }>;

/**
 * One root of the **Library tree**: a listed **Library folder**, or, with
 * `id: null`, _Added in FamilyFlix_ over the Managed media directory.
 */
export interface LibraryTreeFolder {
  id: string | null;
  /** Absolute. */
  path: string;
  /** Whether it could be read right now. */
  reachable: boolean;
  /** Whether a run has read it. */
  scanned: boolean;
}

/**
 * The **Library tree**'s one read: its roots, the listed folders in the order
 * added then _Added in FamilyFlix_ when it holds a title; then every
 * **Library title** A to Z, both kinds together.
 */
export interface LibraryTree {
  folders: LibraryTreeFolder[];
  titles: LibraryTitle[];
}

/**
 * A **Pick** on the wire: the ticked titles, split by table, never one id
 * list. What a bulk Clear details acts on.
 */
export interface TitlePick {
  movieIds: string[];
  seriesIds: string[];
}

/**
 * Which **Tree mode** a host draws the **Library tree** in: `manage` on Manage
 * library, `pick` where titles are picked, `peek` on Library folders,
 * `playlist` in the **Add titles dialog**.
 */
export type TreeMode = 'manage' | 'pick' | 'peek' | 'playlist';

/** One file row under a Title folder in the **Library tree**. */
export interface TreeFile {
  name: string;
  kind: 'video' | 'image';
}

/**
 * What a Title folder opens onto in the **Library tree**: its file rows, and
 * for a series its Season folders, each with its episode videos.
 */
export interface TitleFiles {
  files: TreeFile[];
  seasons: { number: number; folder: string; files: TreeFile[] }[];
}
