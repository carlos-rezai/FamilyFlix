import { basename, dirname, join, resolve } from 'node:path';

import type {
  LibraryStorage,
  StoredLibraryMovie,
  StoredLibrarySeries,
} from '../../library';
import { linkedFiles } from '../linkedFiles/linkedFiles';
import { readableFolder } from '../readableFolder/readableFolder';
import type { LibraryTitle, LibraryTree, LibraryTreeFolder } from '@/types';

/**
 * The **Library tree**'s one read. Its roots: each listed **Library folder**
 * in the order added, its reach read afresh once and its `scanned` flag, then
 * _Added in FamilyFlix_ (the Managed media directory) only when it holds a
 * title. Then every **Library title** A to Z, both kinds together: its stored
 * facts made absolute (a linked title's Source folder, a Collection folder
 * film's video, else its Media folder; a copied title's original in a Library
 * folder), its **Linked files** off `media/linkedFiles`, and where it sits:
 * `libraryFolderId ?? its first linked video's folder`, a folder no longer
 * listed falling to _Added in FamilyFlix_. Never throws.
 */
export async function libraryTree(
  storage: LibraryStorage,
  mediaPath: string
): Promise<LibraryTree> {
  const roots: LibraryTreeFolder[] = await Promise.all(
    storage.libraryFolders().map(async (folder) => ({
      id: folder.id,
      path: folder.path,
      reachable: (await readableFolder(folder.path)) === 'readable',
      scanned: folder.scannedAt !== null,
    }))
  );
  const folders = new Map(
    roots.flatMap((root) => (root.id === null ? [] : [[root.id, root]]))
  );
  const { movies, series } = storage.libraryTitles();

  const videosOf = (title: StoredLibraryMovie | StoredLibrarySeries) =>
    title.linkedVideos.flatMap(({ folderId, videoPath }) => {
      const folder = folders.get(folderId);
      return folder === undefined ? [] : [join(folder.path, videoPath)];
    });
  const linked = new Map<string, string[]>(
    [...movies, ...series].map((title) => [title.id, videosOf(title)])
  );
  const holders = videoHolders(linked);
  /**
   * The other held titles' videos `linkedFiles` weighs for this title: those
   * it links too, and one lying in its Source folder if any does. Read off
   * the index, so the list grows with the videos, not titles times videos.
   */
  const othersOf = (id: string, sourceFolder: string | null) => {
    const shared = (linked.get(id) ?? []).filter((video) =>
      [...(holders.byPath.get(video) ?? [])].some((other) => other !== id)
    );
    const inFolder =
      sourceFolder === null
        ? undefined
        : holders.byFolder
            .get(normal(sourceFolder))
            ?.find((held) => held.id !== id)?.video;
    return inFolder === undefined ? shared : [...shared, inFolder];
  };

  function placed(
    title: StoredLibraryMovie | StoredLibrarySeries,
    allLinked: boolean,
    sourceFile: string | null
  ) {
    const videos = linked.get(title.id) ?? [];
    const folderId =
      title.libraryFolderId ?? title.linkedVideos[0]?.folderId ?? null;
    const libraryFolder =
      folderId === null ? null : (folders.get(folderId) ?? null);
    const libraryFolderId = libraryFolder === null ? null : folderId;
    const sourceFolder =
      libraryFolder === null || title.sourceFolder === null
        ? null
        : join(libraryFolder.path, title.sourceFolder);
    const managed = resolve(mediaPath, title.mediaFolder ?? '');
    const answer = linkedFiles({
      videos,
      allLinked,
      sourceFolder,
      libraryFolder,
      others: othersOf(title.id, sourceFolder),
    });
    return {
      id: title.id,
      title: title.title,
      year: title.year,
      libraryFolderId,
      folderName: folderNameOf({
        sourceFolder: title.sourceFolder,
        mediaFolder: title.mediaFolder,
        linked: answer !== null,
        videos,
      }),
      genres: title.genres,
      rating: title.rating,
      tmdbScore: title.tmdbScore,
      path: titlePath({
        managed,
        linked: answer !== null,
        sourceFolder,
        sourceFile,
        videos,
      }),
      linkedFiles: answer,
      originalPath: answer === null ? sourceFolder : null,
      details: title.details,
    };
  }

  const titles: LibraryTitle[] = [
    ...movies.map((movie) => ({
      kind: 'movie' as const,
      ...placed(movie, movie.linkedVideos.length > 0, movie.sourceFile),
      files: movie.files,
    })),
    ...series.map((show) => ({
      kind: 'series' as const,
      ...placed(
        show,
        show.episodes > 0 && show.linkedVideos.length === show.episodes,
        null
      ),
      endYear: show.endYear,
      seasons: show.seasons,
      episodes: show.episodes,
    })),
  ].sort((a, b) => byTitle(a.title, b.title));

  if (titles.some((title) => title.libraryFolderId === null)) {
    roots.push({
      id: null,
      path: mediaPath,
      reachable: (await readableFolder(mediaPath)) === 'readable',
      scanned: true,
    });
  }
  return { folders: roots, titles };
}

/**
 * A to Z as the stored lists are (`COLLATE NOCASE`): ASCII letters folded,
 * so films and series merge in the order each list already holds.
 */
function byTitle(a: string, b: string): number {
  const left = a.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  const right = b.replace(/[A-Z]/g, (letter) => letter.toLowerCase());
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * A title's `folderName`: its Title folder's name (its Source folder's, else
 * a linked title's first video's folder's), else its Media folder's.
 */
function folderNameOf({
  sourceFolder,
  mediaFolder,
  linked,
  videos,
}: {
  sourceFolder: string | null;
  mediaFolder: string | null;
  linked: boolean;
  videos: readonly string[];
}): string {
  if (sourceFolder !== null && sourceFolder !== '') {
    return basename(sourceFolder);
  }
  if (linked && videos[0] !== undefined) {
    return basename(dirname(videos[0]));
  }
  return mediaFolder === null ? '' : basename(mediaFolder);
}

/**
 * A path as `folderOverlap` compares it: resolved, and case-folded on
 * Windows.
 */
function normal(path: string): string {
  const resolved = resolve(path);
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

/**
 * Every held title's linked videos, indexed once: by the exact path, the
 * titles linking it; by each folder a video lies in (the video's own path
 * and every ancestor, compared as `folderOverlap` compares), the videos
 * there and whose they are.
 */
function videoHolders(linked: ReadonlyMap<string, readonly string[]>) {
  const byPath = new Map<string, Set<string>>();
  const byFolder = new Map<string, { id: string; video: string }[]>();
  for (const [id, videos] of linked) {
    for (const video of videos) {
      byPath.set(video, (byPath.get(video) ?? new Set()).add(id));
      let folder = normal(video);
      for (;;) {
        const held = byFolder.get(folder) ?? [];
        held.push({ id, video });
        byFolder.set(folder, held);
        const parent = dirname(folder);
        if (parent === folder) break;
        folder = parent;
      }
    }
  }
  return { byPath, byFolder };
}

/**
 * A **Library title**'s `path`, the one the dialogs print, in the rule's
 * order: a copied title's Media folder; a linked **Collection folder** film's
 * video; a linked title's Source folder; a linked title with no Source
 * folder, its first video's folder — else, with none, its Media folder.
 */
function titlePath({
  managed,
  linked,
  sourceFolder,
  sourceFile,
  videos,
}: {
  managed: string;
  linked: boolean;
  sourceFolder: string | null;
  sourceFile: string | null;
  videos: readonly string[];
}): string {
  if (!linked) {
    return managed;
  }
  if (sourceFolder !== null && sourceFile !== null) {
    return join(sourceFolder, sourceFile);
  }
  if (sourceFolder !== null) {
    return sourceFolder;
  }
  return videos[0] === undefined ? managed : dirname(videos[0]);
}
