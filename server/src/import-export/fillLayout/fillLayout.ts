import { createWriteStream } from 'node:fs';
import { mkdir, readdir, stat, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { LogLine } from '@/types';
import type { FileStamp, FillRecord, StillSource } from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import { episodeTag, spellEpisodeTag } from '../../media/episodeTag/episodeTag';
import {
  isImageFilename,
  isSubtitleFilename,
} from '../../media/fileKinds/fileKinds';
import {
  endsInRole,
  IMAGES_FOLDER,
  spellTrackName,
  STILLS_FOLDER,
  SUBTITLES_FOLDER,
  trackLanguageOf,
} from '../../media/folderLayout/folderLayout';

/** One subtitle track FamilyFlix holds: its language and its **Stored path**. */
export interface HeldTrack {
  language: string;
  path: string;
}

/** One episode's held files: its **Still** with its **Still source**, its tracks. */
export interface HeldEpisodeFiles {
  number: number;
  still: string | null;
  stillSource: StillSource | null;
  subtitles: HeldTrack[];
}

/**
 * One season's held files: its **Season folder name** relative to the
 * **Title folder**, its **Season poster** and its episodes'.
 */
export interface HeldSeasonFiles {
  number: number;
  folder: string;
  poster: string | null;
  episodes: HeldEpisodeFiles[];
}

/**
 * Every file FamilyFlix holds for one title, each a **Stored path**, and its
 * **Title folder** relative to its **Library folder**: what the **Layout
 * fill** writes from.
 */
export interface HeldTitleFiles {
  folder: string;
  poster: string | null;
  backdrop: string | null;
  subtitles: HeldTrack[];
  seasons: HeldSeasonFiles[];
}

/** What a Layout fill came to: the absolute paths it wrote and its lines. */
export interface LayoutFillOutcome {
  written: string[];
  lines: LogLine[];
}

/** A Layout fill given its **Fill records**: also a record of each art file written. */
export interface RecordedLayoutFill extends LayoutFillOutcome {
  recorded: FillRecord[];
}

/**
 * One file to write: the Stored path it is copied from, its name, whether it
 * is art (and so recorded), and for an occupied slot that may be **Replaced
 * art**, the names of the images already in it.
 */
interface Write {
  stored: string;
  name: string;
  art: boolean;
  occupied?: string[];
}

/** One folder of the Title folder, its path in segments under it. */
interface FolderPlan {
  at: string[];
  writes(existing: readonly string[]): Write[];
}

/** The Still sources whose Still is written; a **Frame still** never is. */
const WRITTEN_STILLS: ReadonlySet<StillSource> = new Set(['tmdb', 'picked']);

/**
 * The Images folder's art by role: none when an image already ends in it,
 * unless the slot is `replaceable`, when the images there are named for the
 * fill to weigh against their **Fill records**.
 */
function artWrites(
  roles: readonly [role: string, stored: string | null][],
  existing: readonly string[],
  replaceable = false
): Write[] {
  const images = existing.filter(isImageFilename);
  return roles.flatMap(([role, stored]): Write[] => {
    if (stored === null) {
      return [];
    }
    const name = `${role}${extname(stored)}`;
    const occupied = images.filter((image) => endsInRole(image, role));
    if (occupied.length === 0) {
      return [{ stored, name, art: true }];
    }
    return replaceable ? [{ stored, name, art: true, occupied }] : [];
  });
}

/**
 * A Subtitles folder's tracks by language: none of a language already there;
 * the first of one `<Language>.<ext>`, the next `<Language> (2).<ext>`.
 */
function trackWrites(
  tracks: readonly HeldTrack[],
  existing: readonly string[]
): Write[] {
  const there = new Set(
    existing
      .filter(isSubtitleFilename)
      .map((name) => trackLanguageOf(name).toLowerCase())
  );
  const counts = new Map<string, number>();
  return tracks.flatMap((track) => {
    if (there.has(track.language.toLowerCase())) {
      return [];
    }
    const count = (counts.get(track.language) ?? 0) + 1;
    counts.set(track.language, count);
    const name = spellTrackName(track.language, count);
    return [
      {
        stored: track.path,
        name: `${name}${extname(track.path)}`,
        art: false,
      },
    ];
  });
}

/** Every folder of the Title folder the Layout fill may write into. */
function folderPlans(title: HeldTitleFiles): FolderPlan[] {
  const plans: FolderPlan[] = [
    {
      at: [IMAGES_FOLDER],
      writes: (existing) =>
        artWrites(
          [
            ['poster', title.poster],
            ['backdrop', title.backdrop],
          ],
          existing
        ),
    },
    {
      at: [SUBTITLES_FOLDER],
      writes: (existing) => trackWrites(title.subtitles, existing),
    },
  ];
  for (const season of title.seasons) {
    const { folder } = season;
    plans.push(
      {
        at: [folder, IMAGES_FOLDER],
        writes: (existing) =>
          artWrites([['poster', season.poster]], existing, true),
      },
      {
        at: [folder, IMAGES_FOLDER, STILLS_FOLDER],
        writes: (existing) => {
          const tags = new Set(
            existing.filter(isImageFilename).flatMap((name) => {
              const tag = episodeTag(name);
              return tag === null
                ? []
                : [spellEpisodeTag(tag.season, tag.episode)];
            })
          );
          return season.episodes.flatMap((episode) => {
            const tag = spellEpisodeTag(season.number, episode.number);
            return episode.still === null ||
              episode.stillSource === null ||
              !WRITTEN_STILLS.has(episode.stillSource) ||
              tags.has(tag)
              ? []
              : [
                  {
                    stored: episode.still,
                    name: `${tag}${extname(episode.still)}`,
                    art: true,
                  },
                ];
          });
        },
      }
    );
    for (const episode of season.episodes) {
      plans.push({
        at: [
          folder,
          SUBTITLES_FOLDER,
          spellEpisodeTag(season.number, episode.number),
        ],
        writes: (existing) => trackWrites(episode.subtitles, existing),
      });
    }
  }
  return plans;
}

const errorCode = (error: unknown): string | undefined =>
  typeof error === 'object' && error !== null && 'code' in error
    ? String((error as { code: unknown }).code)
    : undefined;

/** A folder's names; none for a folder that is not there or not a folder. */
async function namesIn(dir: string): Promise<string[]> {
  try {
    return await readdir(dir);
  } catch {
    return [];
  }
}

/** Whether a path is a directory. */
async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/** A Title folder's path as segments, whichever separator spelled it. */
const segmentsOf = (folder: string): string[] =>
  folder.split(/[\\/]/).filter(Boolean);

/**
 * The paths, relative to the Library folder and `/`-joined, of the files in
 * the slots that may be **Replaced art**: each Season poster as the fill
 * would name it. What a fill reads the title's **Fill records** for.
 */
export function replaceablePaths(title: HeldTitleFiles): string[] {
  return title.seasons.flatMap((season) =>
    season.poster === null
      ? []
      : [
          [
            ...segmentsOf(title.folder),
            season.folder,
            IMAGES_FOLDER,
            `poster${extname(season.poster)}`,
          ].join('/'),
        ]
  );
}

/** A file's File stamp, or `null` when it is not there. */
async function stampOf(path: string): Promise<FileStamp | null> {
  try {
    const { size, mtimeMs } = await stat(path);
    return { size, mtimeMs };
  } catch {
    return null;
  }
}

const sameStamp = (a: FileStamp, b: FileStamp): boolean =>
  a.size === b.size && a.mtimeMs === b.mtimeMs;

/**
 * Whether an occupied slot is **Replaced art**: every image in it has a
 * **Fill record** whose written stamp it still matches, and the source
 * (its Stored path, or that path's stamp) no longer matches a record.
 */
async function isReplaced(
  dir: string,
  occupied: readonly string[],
  recordOf: (name: string) => FillRecord | undefined,
  stored: string,
  source: FileStamp
): Promise<boolean> {
  let changed = false;
  for (const name of occupied) {
    const record = recordOf(name);
    if (record === undefined) {
      return false;
    }
    const now = await stampOf(join(dir, name));
    if (now === null || !sameStamp(now, record.written)) {
      return false;
    }
    if (record.stored !== stored || !sameStamp(record.source, source)) {
      changed = true;
    }
  }
  return changed;
}

/**
 * Copy one stored file to `target`: creating exclusively, or, for **Replaced
 * art**, over the file the fill wrote there.
 */
async function writeOne(
  media: Media,
  stored: string,
  target: string,
  replace = false
): Promise<'written' | 'exists'> {
  const source = await media.readStored(stored);
  try {
    // `wx` creates or fails: a file already there is never opened for
    // writing, unless it is Replaced art.
    const flags = replace ? 'w' : 'wx';
    await pipeline(source, createWriteStream(target, { flags }));
    return 'written';
  } catch (error) {
    source.destroy();
    if (errorCode(error) === 'EEXIST') {
      return 'exists';
    }
    await unlink(target).catch(() => undefined);
    throw error;
  }
}

/**
 * The **Layout fill**: write into the **Title folder** `title.folder`, under
 * the **Library folder** `root`, every file FamilyFlix holds whose slot is
 * empty, each piped out of managed storage and created exclusively. A poster
 * or backdrop only when no image in `Images/` already ends in that role; a
 * **Still** only from `tmdb` or `picked`, never a **Frame still**, and only
 * when none of its **Episode tag** is there; a track only when none of its
 * language is there, a second of one language as `<Language> (2)`. Every
 * season-scoped file (a **Season poster**, a Still, an episode's track) goes
 * under its season's `folder`, the **Season folder name** its episodes lie
 * under (`seasonFolderOf`), so a household's `Season 1/` is filled and no
 * `Season 01/` is made beside it; the fill spells no Season folder itself.
 *
 * Given the Title folder's **Fill records** (each path relative to `root`,
 * `/`-joined), it answers `recorded`: a Fill record of every art file it
 * writes. An occupied Season poster slot is **Replaced art**, written over,
 * when its file has a record, its **File stamp** still matches it, and the
 * held source (its Stored path, or that path's stamp) does not; any other
 * occupied slot is passed over, a file already there never replaced.
 *
 * A folder it can't write costs one Warning line and never a throw; a Title
 * folder that is not there is one Warning line and nothing written.
 */
export async function fillLayout(
  media: Media,
  root: string,
  title: HeldTitleFiles
): Promise<LayoutFillOutcome>;
export async function fillLayout(
  media: Media,
  root: string,
  title: HeldTitleFiles,
  records: readonly FillRecord[]
): Promise<RecordedLayoutFill>;
export async function fillLayout(
  media: Media,
  root: string,
  title: HeldTitleFiles,
  records?: readonly FillRecord[]
): Promise<LayoutFillOutcome | RecordedLayoutFill> {
  const outcome: LayoutFillOutcome = { written: [], lines: [] };
  const recorded: FillRecord[] = [];
  const answer = () =>
    records === undefined ? outcome : { ...outcome, recorded };
  const titleDir = join(root, title.folder);
  if (!(await isDirectory(titleDir))) {
    outcome.lines.push({
      text: `⚠ ${title.folder} is not in ${root}, nothing written`,
      kind: 'warning',
    });
    return answer();
  }
  const byPath = new Map(
    (records ?? []).map((record) => [record.path, record])
  );
  const folderSegments = segmentsOf(title.folder);
  for (const plan of folderPlans(title)) {
    const dir = join(titleDir, ...plan.at);
    const pathOf = (name: string) =>
      [...folderSegments, ...plan.at, name].join('/');
    const writes = plan.writes(await namesIn(dir));
    if (writes.length === 0) {
      continue;
    }
    try {
      await mkdir(dir, { recursive: true });
      for (const { stored, name, art, occupied } of writes) {
        const target = join(dir, name);
        const source = art ? await media.storedStamp(stored) : null;
        const replace = occupied !== undefined;
        if (
          replace &&
          (source === null ||
            !(await isReplaced(
              dir,
              occupied,
              (image) => byPath.get(pathOf(image)),
              stored,
              source
            )))
        ) {
          continue;
        }
        if ((await writeOne(media, stored, target, replace)) === 'written') {
          outcome.written.push(target);
          outcome.lines.push({ text: `↓ ${name}  →  ${target}`, kind: 'scan' });
          const written = source === null ? null : await stampOf(target);
          if (source !== null && written !== null) {
            recorded.push({ path: pathOf(name), stored, source, written });
          }
        }
      }
    } catch {
      outcome.lines.push({
        text: `⚠ Could not write to ${dir}`,
        kind: 'warning',
      });
    }
  }
  return answer();
}
