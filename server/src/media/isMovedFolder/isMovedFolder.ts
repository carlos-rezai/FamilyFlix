import { join } from 'node:path';

import { fileStamp } from '../fileStamp/fileStamp';

/** The most **Linked videos** the proof looks for. */
const SAMPLE_SIZE = 20;

/** Up to {@link SAMPLE_SIZE} of the videos, spread evenly over them. */
function sampleOf(videos: readonly string[]): string[] {
  if (videos.length <= SAMPLE_SIZE) {
    return [...videos];
  }
  const step = videos.length / SAMPLE_SIZE;
  return Array.from(
    { length: SAMPLE_SIZE },
    (_, index) => videos[Math.floor(index * step)]
  );
}

/**
 * Whether `path` is the **Moved folder** these **Linked videos** belong to:
 * more than half of a sample of them lie under it, at the same relative paths.
 * No Linked videos is a no.
 */
export async function isMovedFolder(
  path: string,
  linkedVideos: readonly string[]
): Promise<boolean> {
  const sample = sampleOf(linkedVideos);
  const stamps = await Promise.all(
    sample.map((video) => fileStamp(join(path, video)))
  );
  const found = stamps.filter((stamp) => stamp !== null).length;
  return found > sample.length / 2;
}
