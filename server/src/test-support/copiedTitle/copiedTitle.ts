import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

import type { LibraryStorage } from '../../library';
import type { Movie, NewEpisode, NewMovie, NewSeries, Series } from '@/types';
import { FIXTURE_VIDEO } from '../fixtureVideo/fixtureVideo';

/** A freshly composed API's library: its storage and its managed directory. */
export interface Library {
  storage: LibraryStorage;
  media: string;
}

/** `harbor-and-vine-2019`, the **Media folder** a title's name earns. */
const mediaFolderOf = ({
  title,
  year,
}: {
  title: string;
  year?: number | null;
}) =>
  [...title.toLowerCase().split(/[^a-z0-9]+/), year].filter(Boolean).join('-');

/** Writes `file`'s bytes at `path` under `media`, answering its Stored path. */
async function put(media: string, path: string, file: File): Promise<string> {
  mkdirSync(dirname(join(media, path)), { recursive: true });
  writeFileSync(join(media, path), new Uint8Array(await file.arrayBuffer()));
  return path;
}

/** The fixture film at `path` under `media`, answering its Stored path. */
function putVideo(media: string, path: string): string {
  mkdirSync(dirname(join(media, path)), { recursive: true });
  copyFileSync(FIXTURE_VIDEO, join(media, path));
  return path;
}

/** Art and a video, as the files a test holds them in. */
interface FilmFiles {
  /** A file name alone holds the fixture film. */
  video: string | File;
  poster?: File;
  backdrop?: File;
}

/**
 * A film an older version copied in, its files in a **Media folder** of its
 * own, written straight through storage: a suite about an edit starts here.
 */
export async function copiedFilm(
  { storage, media }: Library,
  { video, poster, backdrop }: FilmFiles,
  film: Omit<NewMovie, 'videoPath'>
): Promise<Movie> {
  const mediaFolder = mediaFolderOf(film);
  const at = (name: string) => `${mediaFolder}/${name}`;
  return storage.addMovie({
    ...film,
    videoPath:
      typeof video === 'string'
        ? putVideo(media, at(video))
        : await put(media, at(video.name), video),
    ...(poster && { posterPath: await put(media, at(poster.name), poster) }),
    ...(backdrop && {
      backdropPath: await put(media, at(backdrop.name), backdrop),
    }),
    mediaFolder,
  });
}

/** One copied episode: its row, and its tracks as files with their languages. */
type CopiedEpisode = Omit<NewEpisode, 'videoPath' | 'subtitles'> & {
  tracks?: [language: string, file: File][];
};

interface ShowArt {
  poster?: File;
  backdrop?: File;
}

/** `season-01`, the Season folder in a Media folder. */
const seasonOf = (season: number) =>
  `season-${String(season).padStart(2, '0')}`;

/** A show an older version copied in, as `copiedFilm` is a film. */
export async function copiedShow(
  { storage, media }: Library,
  { poster, backdrop }: ShowArt,
  show: NewSeries,
  episodes: CopiedEpisode[]
): Promise<Series> {
  const mediaFolder = mediaFolderOf(show);
  const at = (name: string) => `${mediaFolder}/${name}`;
  const rows: NewEpisode[] = [];
  for (const { tracks = [], ...episode } of episodes) {
    const season = at(seasonOf(episode.season));
    const tag = `S${String(episode.season).padStart(2, '0')}E${String(
      episode.number
    ).padStart(2, '0')}`;
    const subtitles = [];
    for (const [language, file] of tracks) {
      const path = await put(media, `${season}/${file.name}`, file);
      subtitles.push({ path, language });
    }
    rows.push({
      ...episode,
      videoPath: putVideo(media, `${season}/${tag}.mp4`),
      ...(subtitles.length > 0 && { subtitles }),
    });
  }
  return storage.addSeries(
    {
      ...show,
      ...(poster && { posterPath: await put(media, at(poster.name), poster) }),
      ...(backdrop && {
        backdropPath: await put(media, at(backdrop.name), backdrop),
      }),
      mediaFolder,
    },
    rows
  );
}
