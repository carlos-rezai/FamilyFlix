import { cpSync, mkdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

import type { LibraryStorage, StoredLibraryFolder } from '../../library';

/** `Coco (2017)` as the title and year its folder names. */
function titleOf(titleFolder: string): { title: string; year?: number } {
  const named = /^(.+) \((\d{4})\)$/.exec(titleFolder);
  return named === null
    ? { title: titleFolder }
    : { title: named[1], year: Number(named[2]) };
}

/** Where `Tidewater.S01E02.mkv` stands in its show. */
function placeOf(video: string): { season: number; number: number } {
  const tag = /S(\d+)E(\d+)/i.exec(basename(video));
  if (tag === null) {
    throw new Error(`no SxxEyy in ${video}`);
  }
  return { season: Number(tag[1]), number: Number(tag[2]) };
}

/**
 * One title as an older version copied it in: its videos in a **Media folder**
 * of its own under `media`, its rows naming those copies and, as its
 * **Source folder** and **Source files**, the originals they came from.
 * Nothing copies a video in any more, but such titles are in real libraries,
 * so a suite about one writes it straight through storage. Answers its id.
 *
 * `videos` are the originals' paths under `folder`, forward slashes: one
 * straight in its **Title folder** is a film, `SxxEyy` ones are a show's.
 */
export function copiedIn(
  library: { storage: LibraryStorage; media: string },
  folder: StoredLibraryFolder,
  videos: readonly string[]
): string {
  const { storage, media } = library;
  const [titleFolder] = videos[0].split('/');
  const mediaFolder = titleFolder
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/ /g, '-');
  const copied = videos.map((video) => {
    const sourceFile = video.slice(titleFolder.length + 1);
    const videoPath = `${mediaFolder}/${sourceFile}`;
    mkdirSync(dirname(join(media, videoPath)), { recursive: true });
    cpSync(join(folder.path, video), join(media, videoPath));
    return { videoPath, sourceFile };
  });

  const named = { ...titleOf(titleFolder), mediaFolder };
  if (!/S\d+E\d+/i.test(videos[0])) {
    const { id } = storage.addMovie({
      ...named,
      videoPath: copied[0].videoPath,
    });
    storage.setSourceFolder(id, folder.id, titleFolder);
    return id;
  }
  const { id } = storage.addSeries(
    named,
    copied.map((video) => ({ ...video, ...placeOf(video.sourceFile) }))
  );
  storage.setSourceFolder(id, folder.id, titleFolder);
  return id;
}
