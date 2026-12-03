import { createWriteStream } from 'node:fs';
import { mkdir, readdir, rename, rm, stat, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pipeline } from 'node:stream/promises';

import type { LogLine } from '@/types';
import type { FileStamp, FillRecord, StillSource } from '../../library';
import type { Media } from '../../media/createMedia/createMedia';
import { episodeTag, spellEpisodeTag } from '../../media/episodeTag/episodeTag';
import {
  IMAGE_EXTENSIONS,
  isImageFilename,
  isSubtitleFilename,
} from '../../media/fileKinds/fileKinds';
import { fileStamp, sameStamp } from '../../media/fileStamp/fileStamp';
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

/**
 * A Layout fill given its **Fill records**: also a record of each art file
 * written.
 */
export interface RecordedLayoutFill extends LayoutFillOutcome {
  recorded: FillRecord[];
}

/**
 * One file to write: the Stored path it is copied from, its name, whether it
 * is art (and so recorded), and the names of the images already in its slot,
 * none for an empty slot, for the fill to weigh as **Replaced art**.
 */
interface Write {
  stored: string;
  name: string;
  art: boolean;
  occupied: string[];
}

/** One folder of the Title folder, its path in segments under it. */
interface FolderPlan {
  at: string[];
  writes(existing: readonly string[]): Write[];
}

/** The Still sources whose Still is written; a **Frame still** never is. */
const WRITTEN_STILLS: ReadonlySet<StillSource> = new Set(['tmdb', 'picked']);

/**
 * Whether an episode's **Still** is one the fill writes: held, with a `tmdb`
 * or `picked` **Still source**.
 */
const writesStill = (
  episode: HeldEpisodeFiles
): episode is HeldEpisodeFiles & { still: string } =>
  episode.still !== null &&
  episode.stillSource !== null &&
  WRITTEN_STILLS.has(episode.stillSource);

/**
 * The Images folder's art by role, and for an occupied role, the images
 * there, for the fill to weigh against their **Fill records**.
 */
function artWrites(
  roles: readonly [role: string, stored: string | null][],
  existing: readonly string[]
): Write[] {
  const images = existing.filter(isImageFilename);
  return roles.flatMap(([role, stored]): Write[] => {
    if (stored === null) {
      return [];
    }
    const name = `${role}${extname(stored)}`;
    const occupied = images.filter((image) => endsInRole(image, role));
    return [{ stored, name, art: true, occupied }];
  });
}

/**
 * The Stills folder's Stills by **Episode tag**: only from `tmdb` or
 * `picked`, and for a tag already there, the images of that tag named for
 * the fill to weigh against their **Fill records**.
 */
function stillWrites(
  season: HeldSeasonFiles,
  existing: readonly string[]
): Write[] {
  const images = existing.filter(isImageFilename);
  const tagOf = (name: string): string | null => {
    const tag = episodeTag(name);
    return tag === null ? null : spellEpisodeTag(tag.season, tag.episode);
  };
  return season.episodes.flatMap((episode): Write[] => {
    if (!writesStill(episode)) {
      return [];
    }
    const tag = spellEpisodeTag(season.number, episode.number);
    const name = `${tag}${extname(episode.still)}`;
    const occupied = images.filter((image) => tagOf(image) === tag);
    return [{ stored: episode.still, name, art: true, occupied }];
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
        occupied: [],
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
        writes: (existing) => artWrites([['poster', season.poster]], existing),
      },
      {
        at: [folder, IMAGES_FOLDER, STILLS_FOLDER],
        writes: (existing) => stillWrites(season, existing),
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
 * the slots that may be **Replaced art**: the title's poster and backdrop,
 * each Season poster and each written **Still**, under every image extension
 * the fill may have named it with, so a source with a new extension still
 * finds the file it replaces. What a fill reads the title's **Fill records**
 * for.
 */
export function replaceablePaths(title: HeldTitleFiles): string[] {
  const folder = segmentsOf(title.folder);
  const slot = (at: readonly string[], base: string, stored: string) =>
    [...new Set([extname(stored), ...IMAGE_EXTENSIONS])].map((ext) =>
      [...folder, ...at, `${base}${ext}`].join('/')
    );
  const paths: string[] = [];
  for (const [role, stored] of [
    ['poster', title.poster],
    ['backdrop', title.backdrop],
  ] as const) {
    if (stored !== null) {
      paths.push(...slot([IMAGES_FOLDER], role, stored));
    }
  }
  for (const season of title.seasons) {
    if (season.poster !== null) {
      paths.push(
        ...slot([season.folder, IMAGES_FOLDER], 'poster', season.poster)
      );
    }
    for (const episode of season.episodes) {
      if (writesStill(episode)) {
        paths.push(
          ...slot(
            [season.folder, IMAGES_FOLDER, STILLS_FOLDER],
            spellEpisodeTag(season.number, episode.number),
            episode.still
          )
        );
      }
    }
  }
  return paths;
}

/**
 * Each occupied image's **Fill record**, when every one has a record whose
 * written stamp its file still matches; `null` when any image is unrecorded
 * or changed since the fill wrote it.
 */
async function unchangedRecords(
  dir: string,
  occupied: readonly string[],
  recordOf: (name: string) => FillRecord | undefined
): Promise<FillRecord[] | null> {
  const records: FillRecord[] = [];
  for (const name of occupied) {
    const record = recordOf(name);
    if (record === undefined) {
      return null;
    }
    const now = await fileStamp(join(dir, name));
    if (now === null || !sameStamp(now, record.written)) {
      return null;
    }
    records.push(record);
  }
  return records;
}

/**
 * Whether an occupied slot is **Replaced art**: its images are unchanged
 * since the fill wrote them, and the source (its Stored path, or that path's
 * stamp) no longer matches some record.
 */
async function isReplaced(
  dir: string,
  occupied: readonly string[],
  recordOf: (name: string) => FillRecord | undefined,
  stored: string,
  source: FileStamp
): Promise<boolean> {
  const records = await unchangedRecords(dir, occupied, recordOf);
  return (
    records !== null &&
    records.some(
      (record) => record.stored !== stored || !sameStamp(record.source, source)
    )
  );
}

/**
 * What a replace came to: `'passed'`, or `'written'` with the absolute paths
 * of the slot's old images it could not remove.
 */
type Replaced = { wrote: 'passed' } | { wrote: 'written'; unremoved: string[] };

/**
 * **Replaced art**: copy one stored file exclusively to a temporary
 * `.<name>.familyflix-part` beside `name`, first silently removing one
 * already there (fills run one at a time, so it is stale: left by an
 * earlier, interrupted replace, and the fill's own), check the slot once more
 * (`unchanged`), rename it over the slot's file, then remove the slot's
 * other files (the old one when the extension changed), so a slot never
 * holds two. A slot the household changed meanwhile is left alone
 * (`'passed'`); a failure before the rename removes the temporary file and
 * keeps the old one. Once renamed, the write stands: an old file whose
 * removal fails stays where it is and is answered in `unremoved`, never
 * thrown.
 */
async function replaceOne(
  media: Media,
  stored: string,
  dir: string,
  name: string,
  occupied: readonly string[],
  unchanged: () => Promise<boolean>
): Promise<Replaced> {
  const part = join(dir, `.${name}.familyflix-part`);
  await rm(part, { force: true });
  if ((await writeOne(media, stored, part)) === 'exists') {
    throw new Error(`${part} is already there`);
  }
  try {
    if (!(await unchanged())) {
      await unlink(part);
      return { wrote: 'passed' };
    }
    await rename(part, join(dir, name));
  } catch (error) {
    await unlink(part).catch(() => undefined);
    throw error;
  }
  const unremoved: string[] = [];
  for (const old of occupied) {
    if (old !== name) {
      const path = join(dir, old);
      await unlink(path).catch(() => unremoved.push(path));
    }
  }
  return { wrote: 'written', unremoved };
}

/** Copy one stored file to `target`, creating it exclusively. */
async function writeOne(
  media: Media,
  stored: string,
  target: string
): Promise<'written' | 'exists'> {
  const source = await media.readStored(stored);
  try {
    // `wx` creates or fails: a file already there is never opened for writing.
    await pipeline(source, createWriteStream(target, { flags: 'wx' }));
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
 * writes. Given no records, every occupied slot is passed over, as before
 * log 79. An occupied art slot (the poster, the backdrop, a Season poster, a
 * Still) is **Replaced art**, written over, when every image in it has a
 * record its **File stamp** still matches, and the held source (its Stored
 * path, or that path's stamp) does not; a source with a new extension lands
 * under its own name and the old file goes. Any other occupied slot, and
 * every track, is passed over, a file already there never replaced: a slot
 * with one image of its role unrecorded is the household's, and a cleared
 * art writes and removes nothing.
 *
 * A replacement is written exclusively to `.<name>.familyflix-part` beside
 * the slot, a stale one left there by an interrupted replace removed first
 * without a line (fills run one at a time, so a part file already there is
 * the fill's own), the slot's stamp checked once more, and only then renamed over
 * it; a slot the household changed meanwhile is left whole, its record kept.
 * It logs the same `↓` line and counts in `written`, as any write does; a
 * failed one removes the temporary file, keeps the old file and its record,
 * and answers no new record, so the next fill tries again. Once renamed into
 * place the write stands: an old image of the slot whose removal fails stays
 * on disk and keeps its record, so the next fill removes it, and costs one
 * Warning line naming the file, `⚠ Could not remove <path>`, and no folder
 * Warning.
 *
 * A folder it can't write costs one Warning line and never a throw; a Title
 * folder that is not there is one Warning line and nothing written.
 */
export async function fillLayout(
  media: Media,
  root: string,
  title: HeldTitleFiles,
  records: readonly FillRecord[] = []
): Promise<RecordedLayoutFill> {
  const outcome: RecordedLayoutFill = { written: [], lines: [], recorded: [] };
  const titleDir = join(root, title.folder);
  if (!(await isDirectory(titleDir))) {
    outcome.lines.push({
      text: `⚠ ${title.folder} is not in ${root}, nothing written`,
      kind: 'warning',
    });
    return outcome;
  }
  const byPath = new Map(records.map((record) => [record.path, record]));
  const folderSegments = segmentsOf(title.folder);
  for (const plan of folderPlans(title)) {
    const dir = join(titleDir, ...plan.at);
    const pathOf = (name: string) =>
      [...folderSegments, ...plan.at, name].join('/');
    const recordOf = (name: string) => byPath.get(pathOf(name));
    const writes = plan.writes(await namesIn(dir));
    if (writes.length === 0) {
      continue;
    }
    try {
      await mkdir(dir, { recursive: true });
      for (const { stored, name, art, occupied } of writes) {
        const target = join(dir, name);
        const source = art ? await media.storedStamp(stored) : null;
        const replace = occupied.length > 0;
        if (
          replace &&
          (source === null ||
            !(await isReplaced(dir, occupied, recordOf, stored, source)))
        ) {
          continue;
        }
        const replaced: Replaced = replace
          ? await replaceOne(
              media,
              stored,
              dir,
              name,
              occupied,
              async () =>
                (await unchangedRecords(dir, occupied, recordOf)) !== null
            )
          : (await writeOne(media, stored, target)) === 'written'
            ? { wrote: 'written', unremoved: [] }
            : { wrote: 'passed' };
        if (replaced.wrote === 'written') {
          outcome.written.push(target);
          outcome.lines.push({ text: `↓ ${name}  →  ${target}`, kind: 'scan' });
          const written = source === null ? null : await fileStamp(target);
          if (source !== null && written !== null) {
            outcome.recorded.push({
              path: pathOf(name),
              stored,
              source,
              written,
            });
          }
          for (const path of replaced.unremoved) {
            outcome.lines.push({
              text: `⚠ Could not remove ${path}`,
              kind: 'warning',
            });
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
  return outcome;
}
