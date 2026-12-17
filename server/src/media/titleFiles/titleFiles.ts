import { posix } from 'node:path';

import type { LibraryStorage } from '../../library';
import { spellSeasonFolder } from '../seasonNumberOf/seasonNumberOf';
import type { StoredVideo, TitleFiles, TreeFile } from '@/types';

/** A stored path's last segment, its slashes either way. */
const nameOf = (path: string): string =>
  posix.basename(path.replace(/\\/g, '/'));

const video = (path: string): TreeFile => ({
  name: nameOf(path),
  kind: 'video',
});

const poster = (path: string | null): TreeFile[] =>
  path === null ? [] : [{ name: nameOf(path), kind: 'image' }];

/**
 * The folder a **Linked video** lies in, by name, when it lies in one below
 * its title's; else `null`.
 */
function linkedFolderOf({ videoPath, videoFolderId }: StoredVideo) {
  if (videoFolderId === null) {
    return null;
  }
  const segments = videoPath.replace(/\\/g, '/').split('/');
  return segments.length > 2 ? segments[segments.length - 2] : null;
}

/**
 * What a Title folder opens onto in the **Library tree**, read off the
 * database alone: a movie's video then its poster; a series' poster, then
 * its Season folders in season order, each named by the folder its linked
 * episodes lie in, else `spellSeasonFolder`, its episode videos in episode
 * order. A video is named as it lies, or as in its Media folder. Only videos
 * and the poster are rows. Reads no directory. `null` for an id that kind
 * does not hold.
 */
export async function titleFiles(
  storage: LibraryStorage,
  kind: 'movie' | 'series',
  id: string
): Promise<TitleFiles | null> {
  if (kind === 'movie') {
    const movie = storage.getMovie(id);
    return movie === null
      ? null
      : {
          files: [video(movie.videoPath), ...poster(movie.posterPath)],
          seasons: [],
        };
  }
  const series = storage.getSeries(id);
  if (series === null) {
    return null;
  }
  const episodes = [...storage.listEpisodes(id)].sort(
    (a, b) => a.season - b.season || a.number - b.number
  );
  const seasons: TitleFiles['seasons'] = [];
  for (const episode of episodes) {
    let season = seasons.at(-1);
    if (season?.number !== episode.season) {
      season = { number: episode.season, folder: '', files: [] };
      seasons.push(season);
    }
    season.files.push(video(episode.videoPath));
  }
  for (const season of seasons) {
    const linked = episodes
      .filter((episode) => episode.season === season.number)
      .map(linkedFolderOf)
      .find((folder) => folder !== null);
    season.folder = linked ?? spellSeasonFolder(season.number);
  }
  return { files: poster(series.posterPath), seasons };
}
