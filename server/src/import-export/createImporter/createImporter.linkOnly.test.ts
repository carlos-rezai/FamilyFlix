// @vitest-environment node
//
// 94, Library sync, Phase 13 (issue #925): the importer only links. A start
// takes no **Import mode** and no `enrich`: `scan(folders, watch?)` and
// `start(sheetPath, watch?)`.
//
// - every found video is linked where it lies, a film's and an episode's,
//   while art and subtitles are still copied in;
// - the snapshot names no mode, no hand-off and no **Activity log**.

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { createImporter } from './createImporter';
import { createMedia } from '../../media/createMedia/createMedia';
import { createPlayback } from '../../playback/createPlayback/createPlayback';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import { folderPathIn } from '../../test-support/folderPathIn/folderPathIn';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { libraryFixture } from '../../test-support/libraryFixture/libraryFixture';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';

const EPISODE = 'Tidewater (2018)/Season 01/Tidewater.S01E01.mkv';

/** The fixture's two films and one show in one linked folder. */
function sandbox() {
  const dir = sandboxRoot('familyflix-import-link-only-');
  const media = join(dir, 'media');
  mkdirSync(media);
  const { root, sheet } = libraryFixture(dir, 'library.csv');
  mkdirSync(join(root, 'Tidewater (2018)', 'Season 01'), { recursive: true });
  writeFileSync(join(root, EPISODE), 'an episode');
  const storage = freshStorage();
  const folder = storage.addLibraryFolder(root);
  const importer = createImporter({
    storage,
    media: createMedia(media, unfittedArt()),
    playback: createPlayback(media, fixedSlot(null), folderPathIn(storage)),
    librarySheet: idleLibrarySheet(),
    layoutFill: idleLayoutFill(),
    frameFill: idleFrameFill(),
  });
  return { importer, storage, media, folder, sheet };
}

type Box = ReturnType<typeof sandbox>;

const STARTS: [string, (box: Box) => Promise<unknown>][] = [
  ['a scan', ({ importer, folder }) => importer.scan([folder])],
  ['a sheet', ({ importer, sheet }) => importer.start(sheet)],
];

const untilReview = ({ importer }: Box) =>
  vi.waitFor(() => expect(importer.current()?.phase).toBe('review'), {
    timeout: 10_000,
    interval: 10,
  });

describe.each(STARTS)('createImporter: %s', (_name, begin) => {
  it('links every film it finds, and still copies its art and subtitles', async () => {
    const box = sandbox();

    await begin(box);
    await untilReview(box);

    const films = box.storage.listMovies({ sort: 'a-z' });
    expect(films.map((film) => [film.videoPath, film.videoFolderId])).toEqual([
      ['Amelie (2001)/Amelie.mp4', box.folder.id],
      ['Die Hard (1988)/Die.Hard.1988.1080p.mp4', box.folder.id],
    ]);
    for (const film of films) {
      const copied = [
        film.posterPath,
        film.backdropPath,
        ...film.subtitles.map((track) => track.path),
      ];
      expect(copied.length).toBeGreaterThan(2);
      for (const path of copied) {
        expect(existsSync(join(box.media, path ?? 'none'))).toBe(true);
      }
    }
  });

  it('keeps no video of its own', async () => {
    const box = sandbox();

    await begin(box);
    await untilReview(box);

    const kept = readdirSync(box.media, { recursive: true }).map(String);
    expect(kept.map((path) => extname(path))).not.toContain('.mp4');
    expect(kept.map((path) => extname(path))).not.toContain('.mkv');
  });

  it('answers a snapshot with no Import mode, hand-off or Activity log', async () => {
    const box = sandbox();

    await begin(box);
    await untilReview(box);

    const run = box.importer.current();
    expect(run).not.toHaveProperty('mode');
    expect(run).not.toHaveProperty('enrich');
    expect(run).not.toHaveProperty('log');
  });
});

describe('createImporter: a scan’s episodes', () => {
  it('are linked where they lie', async () => {
    const box = sandbox();

    await box.importer.scan([box.folder]);
    await untilReview(box);

    const [show] = box.storage.getSeriesHome().series;
    expect(
      box.storage
        .listEpisodes(show.id)
        .map((episode) => [episode.videoPath, episode.videoFolderId])
    ).toEqual([[EPISODE, box.folder.id]]);
  });
});
