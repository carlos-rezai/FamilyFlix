// @vitest-environment node
//
// 92, Moving backdrop, Phase 2 (issue #891): the **Clip sweep**, over movies,
// then series (Phase 3, issue #893), each from its first episode.
//
// `createClipSweep({ storage, media, playback, isShuttingDown })` answers
// `start` and `stop`, nothing else.
//
// - with _Moving backdrop_ off, `start()` does nothing;
// - on, it cuts each movie with no current **Backdrop clip**, A to Z, one at a
//   time, yielding between two, stores it as `backdrop.clip.mp4` in the
//   movie's **Media folder** (reserved when it has none) and records it;
// - a movie that gives no clip is passed over;
// - `stop()` kills the cut in hand and resolves once its process is gone, or,
//   when the cut is done already, once its file and its row are written; a
//   `start()` asked meanwhile runs after it;
// - once `isShuttingDown()` answers true, `start()` starts nothing.
//
// When the library changes (Phase 4, issue #894): `main.ts` asks for a start on
// every **Library change**, and so does the `linkedWorld` here.
//
// - a `start()` asked during a run makes it list again before it ends;
// - a title that gave none is not asked again until a restart, a `stop()`, or
//   its **Clip source** is another; a clip that can't be written counts as
//   none;
// - the Clip source is read again before the file and before the row: one that
//   is gone or another leaves no row, no file and no Media folder.
//
// The storage, the `Media` and the `Playback` are real, over a sandbox; only
// the **Playback component** is scripted, by its video's file name.

import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Movie, Series } from '@/types';

import { createSqliteStorage, type LibraryStorage } from '../../library';
import { createMedia, type Media } from '../../media/createMedia/createMedia';
import { fixedSlot } from '../../test-support/fixedSlot/fixedSlot';
import {
  closeTracked,
  freshStorage,
  track,
} from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { scriptedProcess } from '../../test-support/scriptedProcess/scriptedProcess';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { linkedRoot } from '../../test-support/linkedRoot/linkedRoot';
import {
  createPlayback,
  type Playback,
} from '../createPlayback/createPlayback';
import type {
  PlaybackComponent,
  PlaybackProcess,
} from '../ffmpegComponent/ffmpegComponent';

import { type ClipSweep, createClipSweep } from './createClipSweep';

// Before the sandbox goes: Windows will not remove an open database file.
afterEach(closeTracked);

/** What the component's process does with one video; it cuts by default. */
type Script = 'cuts' | 'fails' | 'hangs';

interface ScriptedComponent extends PlaybackComponent {
  /** Every video cut, by file name, in order. */
  spawned: string[];
  /** The most processes that ever ran at once. */
  mostRunning: number;
  kills: number;
  scripts: Record<string, Script>;
  /** Hold a killed process open until {@link ScriptedComponent.exit}. */
  lingers: boolean;
  /** End the process that was spawned last. */
  exit(): void;
  /** Have the one that `hangs` give its clip and exit cleanly. */
  finish(): void;
}

function scriptedComponent(): ScriptedComponent {
  let running = 0;
  const component: ScriptedComponent = {
    spawned: [],
    mostRunning: 0,
    kills: 0,
    scripts: {},
    lingers: false,
    exit: () => undefined,
    finish: () => undefined,
    hardwareEncoder: null,
    decoders: () => null,
    probe: () => ({
      container: 'matroska',
      videoCodec: 'h264',
      frameSize: { width: 1920, height: 1080 },
      audioStreams: [],
      durationSeconds: 8100,
    }),
    spawn: (args: string[]): PlaybackProcess => {
      const name = basename(args[args.indexOf('-i') + 1] ?? '');
      component.spawned.push(name);
      running += 1;
      component.mostRunning = Math.max(component.mostRunning, running);
      const cut = scriptedProcess({ heldOpen: component.lingers });
      const giveClip = (code: number): void => {
        cut.stdout.end(`clip of ${name}`);
        setImmediate(() => cut.exit(code));
      };
      component.exit = () => cut.exit(null);
      component.finish = () => giveClip(0);
      const script = component.scripts[name] ?? 'cuts';
      if (script !== 'hangs') {
        giveClip(script === 'cuts' ? 0 : 1);
      }
      return {
        stdout: cut.stdout,
        exited: cut.exited.then((code) => {
          running -= 1;
          return code;
        }),
        kill: () => {
          component.kills += 1;
          cut.kill();
        },
      };
    },
  };
  return component;
}

interface World {
  storage: LibraryStorage;
  component: ScriptedComponent;
  playback: Playback;
  media: Media;
  root: string;
  mediaRoot: string;
  /** A copied movie, its video on disk in its own Media folder. */
  film(title: string): Movie;
  /**
   * A copied show of season 1, its episodes' videos (`Harbor.S01E01.mkv`) in
   * its own Media folder; those in `missing` have a row and no file.
   */
  show(title: string, episodes: number, missing?: number[]): Series;
  sweep(over?: {
    media?: Media;
    playback?: Pick<Playback, 'clip'>;
    isShuttingDown?: () => boolean;
  }): ClipSweep;
}

function world(storage = freshStorage()): World {
  const root = sandboxRoot('familyflix-clip-sweep-');
  const mediaRoot = join(root, 'media');
  mkdirSync(mediaRoot);
  const component = scriptedComponent();
  const playback = createPlayback(
    mediaRoot,
    fixedSlot(component),
    (id) =>
      storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null
  );
  const media = createMedia(mediaRoot, unfittedArt());
  storage.setMovingBackdrop(true);
  return {
    storage,
    component,
    playback,
    media,
    root,
    mediaRoot,
    film: (title) => {
      const folder = title.toLowerCase();
      const videoPath = `${folder}/${title}.mkv`;
      mkdirSync(join(mediaRoot, folder));
      writeFileSync(join(mediaRoot, videoPath), 'a film');
      return storage.addMovie(
        newMovie({
          title,
          videoPath,
          videoFolderId: linkedRoot(storage, mediaRoot),
          mediaFolder: folder,
        })
      );
    },
    show: (title, episodes, missing = []) => {
      const folder = title.toLowerCase();
      mkdirSync(join(mediaRoot, folder, 'season-01'), { recursive: true });
      return storage.addSeries(
        { title, mediaFolder: folder },
        Array.from({ length: episodes }, (_, index) => {
          const number = index + 1;
          const videoPath = `${folder}/season-01/${title}.S01E0${number}.mkv`;
          if (!missing.includes(number)) {
            writeFileSync(join(mediaRoot, videoPath), 'an episode');
          }
          return {
            season: 1,
            number,
            videoPath,
            videoFolderId: linkedRoot(storage, mediaRoot),
          };
        })
      );
    },
    sweep: (over = {}) =>
      createClipSweep({
        storage,
        media,
        playback,
        isShuttingDown: () => false,
        ...over,
      }),
  };
}

/** Let whatever a sweep might still do have its chance. */
const settle = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 30));

/** Whether a promise is over by the time everything else has settled. */
async function isOver(promise: Promise<void>): Promise<boolean> {
  let over = false;
  void promise.then(() => {
    over = true;
  });
  await settle();
  return over;
}

const cutting = (component: ScriptedComponent, name: string) =>
  vi.waitFor(() => expect(component.spawned.at(-1)).toBe(name));

describe('createClipSweep: the switch', () => {
  it('does nothing while Moving backdrop is off', async () => {
    const { storage, component, mediaRoot, film, sweep } = world();
    const solo = film('Solo');
    storage.setMovingBackdrop(false);

    await sweep().start();

    expect(component.spawned).toEqual([]);
    expect(storage.backdropClipOf('movie', solo.id)).toBeNull();
    expect(readdirSync(join(mediaRoot, 'solo'))).toEqual(['Solo.mkv']);
  });

  it('cuts once the switch is on, over the same sweep', async () => {
    const { storage, component, film, sweep } = world();
    film('Solo');
    storage.setMovingBackdrop(false);
    const clips = sweep();
    await clips.start();

    storage.setMovingBackdrop(true);
    await clips.start();

    expect(component.spawned).toEqual(['Solo.mkv']);
  });
});

describe('createClipSweep: the run', () => {
  it('writes the clip into the movie’s Media folder and records it', async () => {
    const { storage, mediaRoot, film, sweep } = world();
    const solo = film('Solo');

    await sweep().start();

    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
    expect(
      readFileSync(join(mediaRoot, 'solo', 'backdrop.clip.mp4'), 'utf8')
    ).toBe('clip of Solo.mkv');
  });

  it('cuts movies A to Z, one at a time', async () => {
    const { component, film, sweep } = world();
    film('Zulu');
    film('Amelie');
    film('Heat');

    await sweep().start();

    expect(component.spawned).toEqual(['Amelie.mkv', 'Heat.mkv', 'Zulu.mkv']);
    expect(component.mostRunning).toBe(1);
  });

  it('yields between two, so a waiting request is served', async () => {
    const { storage, playback, sweep } = world();
    // No file behind them: each answers at once, so only the sweep can yield.
    for (const title of ['Amelie', 'Heat', 'Zulu']) {
      storage.addMovie(newMovie({ title, videoPath: `${title}.mkv` }));
    }
    const log: string[] = [];

    await sweep({
      playback: {
        clip: (video, signal) => {
          log.push(video.videoPath);
          setImmediate(() => log.push('a request'));
          return playback.clip(video, signal);
        },
      },
    }).start();

    expect(log.slice(0, 5)).toEqual([
      'Amelie.mkv',
      'a request',
      'Heat.mkv',
      'a request',
      'Zulu.mkv',
    ]);
  });

  it('started twice, makes one run', async () => {
    const { component, film, sweep } = world();
    film('Amelie');
    film('Heat');
    const clips = sweep();

    await Promise.all([clips.start(), clips.start()]);

    expect(component.spawned).toEqual(['Amelie.mkv', 'Heat.mkv']);
    expect(component.mostRunning).toBe(1);
  });

  it('passes over a movie that gives no clip and goes on', async () => {
    const { storage, component, mediaRoot, film, sweep } = world();
    const amelie = film('Amelie');
    const gone = storage.addMovie(
      newMovie({ title: 'Gone', videoPath: 'gone/Gone.mkv' })
    );
    const heat = film('Heat');
    component.scripts['Amelie.mkv'] = 'fails';

    await sweep().start();

    expect(storage.backdropClipOf('movie', amelie.id)).toBeNull();
    expect(readdirSync(join(mediaRoot, 'amelie'))).toEqual(['Amelie.mkv']);
    expect(storage.backdropClipOf('movie', gone.id)).toBeNull();
    expect(storage.backdropClipOf('movie', heat.id)).toBe(
      'heat/backdrop.clip.mp4'
    );
  });

  it('passes over a movie whose clip cannot be written and goes on', async () => {
    const { storage, media, film, sweep } = world();
    const amelie = film('Amelie');
    const heat = film('Heat');

    await sweep({
      media: {
        ...media,
        storeNamed: (folder, ...rest) =>
          folder.includes('amelie')
            ? Promise.reject(new Error('ENOSPC'))
            : media.storeNamed(folder, ...rest),
      },
    }).start();

    expect(storage.backdropClipOf('movie', amelie.id)).toBeNull();
    expect(storage.backdropClipOf('movie', heat.id)).toBe(
      'heat/backdrop.clip.mp4'
    );
  });

  it('does not cut a movie with a current clip again, after a restart included', async () => {
    const dbPath = join(sandboxRoot('familyflix-clip-sweep-db-'), 'lib.db');
    const first = world(track(createSqliteStorage(dbPath)));
    const solo = first.film('Solo');
    const clips = first.sweep();
    await clips.start();
    await clips.start();
    expect(first.component.spawned).toEqual(['Solo.mkv']);
    first.storage.close();

    const storage = track(createSqliteStorage(dbPath));
    await createClipSweep({
      storage,
      media: first.media,
      playback: first.playback,
      isShuttingDown: () => false,
    }).start();

    expect(first.component.spawned).toEqual(['Solo.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
  });

  it('gives a Linked video’s movie a Media folder, and writes nothing beside the original', async () => {
    const { storage, root, mediaRoot, sweep } = world();
    const library = join(root, 'Movies');
    const original = join(library, 'Solo (2018)', 'Solo.mkv');
    mkdirSync(dirname(original), { recursive: true });
    writeFileSync(original, 'a film');
    const folder = storage.addLibraryFolder(library);
    const solo = storage.addMovie(
      newMovie({
        title: 'Solo',
        year: 2018,
        videoPath: 'Solo (2018)/Solo.mkv',
        videoFolderId: folder.id,
      })
    );
    expect(storage.mediaFolderOf('movie', solo.id)).toBeNull();

    await sweep().start();

    expect(storage.mediaFolderOf('movie', solo.id)).toBe('solo-2018');
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo-2018/backdrop.clip.mp4'
    );
    expect(readdirSync(join(mediaRoot, 'solo-2018'))).toEqual([
      'backdrop.clip.mp4',
    ]);
    expect(readdirSync(library)).toEqual(['Solo (2018)']);
    expect(readdirSync(dirname(original))).toEqual(['Solo.mkv']);
  });

  it('reserves no Media folder for a Linked video that gives no clip', async () => {
    const { storage, component, root, mediaRoot, sweep } = world();
    const library = join(root, 'Movies');
    mkdirSync(library);
    writeFileSync(join(library, 'Solo.mkv'), 'a film');
    const folder = storage.addLibraryFolder(library);
    const solo = storage.addMovie(
      newMovie({
        title: 'Solo',
        videoPath: 'Solo.mkv',
        videoFolderId: folder.id,
      })
    );
    component.scripts['Solo.mkv'] = 'fails';

    await sweep().start();

    expect(component.spawned).toEqual(['Solo.mkv']);
    expect(storage.mediaFolderOf('movie', solo.id)).toBeNull();
    expect(readdirSync(mediaRoot)).toEqual([]);
  });
});

describe('createClipSweep: series', () => {
  it('cuts series A to Z after the last movie, one at a time, each from its first episode', async () => {
    const { component, film, show, sweep } = world();
    show('Tidewater', 2);
    show('Amber', 2);
    film('Zulu');
    film('Heat');

    await sweep().start();

    expect(component.spawned).toEqual([
      'Heat.mkv',
      'Zulu.mkv',
      'Amber.S01E01.mkv',
      'Tidewater.S01E01.mkv',
    ]);
    expect(component.mostRunning).toBe(1);
  });

  it('writes each clip into the show’s own Media folder and records it', async () => {
    const { storage, mediaRoot, show, sweep } = world();
    const harbor = show('Harbor', 1);

    await sweep().start();

    expect(storage.backdropClipOf('series', harbor.id)).toBe(
      'harbor/backdrop.clip.mp4'
    );
    expect(
      readFileSync(join(mediaRoot, 'harbor', 'backdrop.clip.mp4'), 'utf8')
    ).toBe('clip of Harbor.S01E01.mkv');
  });

  it('gives a linked show a Media folder, and writes nothing beside the originals', async () => {
    const { storage, root, mediaRoot, sweep } = world();
    const library = join(root, 'Shows');
    const season = join(library, 'Harbor (2019)', 'Season 01');
    mkdirSync(season, { recursive: true });
    writeFileSync(join(season, 'S01E01.mkv'), 'an episode');
    const folder = storage.addLibraryFolder(library);
    const harbor = storage.addSeries({ title: 'Harbor', year: 2019 }, [
      {
        season: 1,
        number: 1,
        videoPath: 'Harbor (2019)/Season 01/S01E01.mkv',
        videoFolderId: folder.id,
      },
    ]);
    expect(storage.mediaFolderOf('series', harbor.id)).toBeNull();

    await sweep().start();

    expect(storage.mediaFolderOf('series', harbor.id)).toBe('harbor-2019');
    expect(storage.backdropClipOf('series', harbor.id)).toBe(
      'harbor-2019/backdrop.clip.mp4'
    );
    expect(readdirSync(join(mediaRoot, 'harbor-2019'))).toEqual([
      'backdrop.clip.mp4',
    ]);
    expect(readdirSync(join(library, 'Harbor (2019)'))).toEqual(['Season 01']);
    expect(readdirSync(season)).toEqual(['S01E01.mkv']);
  });

  it('gives no clip to a show whose first episode’s file is missing, trying no other', async () => {
    const { storage, component, show, sweep } = world();
    const harbor = show('Harbor', 2, [1]);
    const tidewater = show('Tidewater', 1);

    await sweep().start();

    expect(component.spawned).toEqual(['Tidewater.S01E01.mkv']);
    expect(storage.backdropClipOf('series', harbor.id)).toBeNull();
    expect(storage.backdropClipOf('series', tidewater.id)).toBe(
      'tidewater/backdrop.clip.mp4'
    );
  });

  it('gives no clip to a show whose first episode is on a drive not there, trying no other', async () => {
    const { storage, component, root, mediaRoot, show, sweep } = world();
    const unplugged = storage.addLibraryFolder(join(root, 'Unplugged'));
    const amber = storage.addSeries({ title: 'Amber', mediaFolder: 'amber' }, [
      {
        season: 1,
        number: 1,
        videoPath: 'Amber/S01E01.mkv',
        videoFolderId: unplugged.id,
      },
      { season: 1, number: 2, videoPath: 'amber/Amber.S01E02.mkv' },
    ]);
    mkdirSync(join(mediaRoot, 'amber'));
    writeFileSync(join(mediaRoot, 'amber', 'Amber.S01E02.mkv'), 'an episode');
    show('Harbor', 1);

    await sweep().start();

    expect(component.spawned).toEqual(['Harbor.S01E01.mkv']);
    expect(storage.backdropClipOf('series', amber.id)).toBeNull();
    expect(readdirSync(join(mediaRoot, 'amber'))).toEqual(['Amber.S01E02.mkv']);
  });

  it('cuts again over the clip of an episode that is no longer first', async () => {
    const { storage, component, mediaRoot, show, sweep } = world();
    const harbor = show('Harbor', 1);
    const clips = sweep();
    await clips.start();
    const earlier = 'harbor/season-01/Harbor.S01E00.mkv';
    writeFileSync(join(mediaRoot, earlier), 'an episode');
    storage.addEpisode(harbor.id, {
      season: 1,
      number: 0,
      videoPath: earlier,
      videoFolderId: linkedRoot(storage, mediaRoot),
    });

    await clips.start();
    await clips.start();

    expect(component.spawned).toEqual([
      'Harbor.S01E01.mkv',
      'Harbor.S01E00.mkv',
    ]);
    expect(storage.backdropClipOf('series', harbor.id)).toBe(
      'harbor/backdrop.clip.mp4'
    );
    expect(
      readFileSync(join(mediaRoot, 'harbor', 'backdrop.clip.mp4'), 'utf8')
    ).toBe('clip of Harbor.S01E00.mkv');
  });
});

describe('createClipSweep: stop', () => {
  it('kills the cut in hand, keeps the clips made, and cuts nothing more', async () => {
    const { storage, component, mediaRoot, film, sweep } = world();
    const amelie = film('Amelie');
    const heat = film('Heat');
    film('Zulu');
    component.scripts['Heat.mkv'] = 'hangs';
    const clips = sweep();
    const run = clips.start();
    await cutting(component, 'Heat.mkv');

    await clips.stop();
    await run;
    await settle();

    expect(component.kills).toBe(1);
    expect(component.spawned).toEqual(['Amelie.mkv', 'Heat.mkv']);
    expect(storage.backdropClipOf('movie', amelie.id)).toBe(
      'amelie/backdrop.clip.mp4'
    );
    expect(existsSync(join(mediaRoot, 'amelie', 'backdrop.clip.mp4'))).toBe(
      true
    );
    expect(storage.backdropClipOf('movie', heat.id)).toBeNull();
    expect(readdirSync(join(mediaRoot, 'heat'))).toEqual(['Heat.mkv']);
  });

  it('resolves only once the killed process is gone', async () => {
    const { component, film, sweep } = world();
    film('Solo');
    component.scripts['Solo.mkv'] = 'hangs';
    component.lingers = true;
    const clips = sweep();
    void clips.start();
    await cutting(component, 'Solo.mkv');

    const stopped = clips.stop();
    expect(await isOver(stopped)).toBe(false);
    expect(component.kills).toBe(1);

    component.exit();
    await expect(stopped).resolves.toBeUndefined();
  });

  it('resolves at once with no run, and leaves a later start to run', async () => {
    const { component, film, sweep } = world();
    film('Solo');
    const clips = sweep();

    await clips.stop();
    await clips.start();

    expect(component.spawned).toEqual(['Solo.mkv']);
  });

  it('runs a start asked meanwhile after it, whoever asked for the stop going first', async () => {
    const { storage, component, film, sweep } = world();
    const solo = film('Solo');
    component.scripts['Solo.mkv'] = 'hangs';
    component.lingers = true;
    const clips = sweep();
    void clips.start();
    await cutting(component, 'Solo.mkv');

    const stopped = clips.stop().then(() => component.spawned.length);
    component.scripts['Solo.mkv'] = 'cuts';
    const again = clips.start();
    await settle();
    expect(component.spawned).toEqual(['Solo.mkv']);

    component.exit();
    // What asked for the stop goes on before the new run's first cut.
    expect(await stopped).toBe(1);
    await again;

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.mkv']);
    expect(component.mostRunning).toBe(1);
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
  });

  it('that arrives once the cut is done waits for its file and its row', async () => {
    const { storage, component, media, mediaRoot, film, sweep } = world();
    const amelie = film('Amelie');
    film('Heat');
    let write: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      write = resolve;
    });
    const storeNamed = vi.fn<Media['storeNamed']>(async (...args) => {
      await held;
      return media.storeNamed(...args);
    });
    const clips = sweep({ media: { ...media, storeNamed } });
    void clips.start();
    await vi.waitFor(() => expect(storeNamed).toHaveBeenCalledTimes(1));

    const stopped = clips.stop();
    expect(await isOver(stopped)).toBe(false);

    write();
    await stopped;

    expect(storage.backdropClipOf('movie', amelie.id)).toBe(
      'amelie/backdrop.clip.mp4'
    );
    expect(
      readFileSync(join(mediaRoot, 'amelie', 'backdrop.clip.mp4'), 'utf8')
    ).toBe('clip of Amelie.mkv');
    await settle();
    expect(component.spawned).toEqual(['Amelie.mkv']);
  });
});

interface LinkedWorld extends World {
  /** The listed **Library folder**, on disk. */
  library: string;
  folderId: string;
  clips: ClipSweep;
  /** A file under the Library folder, by its path there. */
  place(path: string): string;
  /** A linked film, `<title>/<title>.mkv`: a **Library change**. */
  link(title: string): Movie;
  /** A Library change that leaves every video as it is: a heart pressed. */
  heart(movie: Movie): void;
}

/** A world whose sweep is asked for on every Library change, as `main.ts` does. */
function linkedWorld(
  over: (base: World) => Parameters<World['sweep']>[0] = () => ({})
): LinkedWorld {
  const base = world();
  const { storage, root } = base;
  const library = join(root, 'Movies');
  mkdirSync(library);
  const folderId = storage.addLibraryFolder(library).id;
  const clips = base.sweep(over(base));
  storage.onChange(() => void clips.start());
  const place = (path: string): string => {
    mkdirSync(dirname(join(library, path)), { recursive: true });
    writeFileSync(join(library, path), 'a video');
    return path;
  };
  return {
    ...base,
    library,
    folderId,
    clips,
    place,
    link: (title) => {
      const movie = storage.addMovie(
        newMovie({
          title,
          videoPath: place(`${title}/${title}.mkv`),
          videoFolderId: folderId,
        })
      );
      storage.setSourceFolder(movie.id, folderId, title);
      return movie;
    },
    heart: (movie) => storage.setFavorite(movie.id, true),
  };
}

const clipBytes = (mediaRoot: string, folder: string) =>
  readFileSync(join(mediaRoot, folder, 'backdrop.clip.mp4'), 'utf8');

describe('createClipSweep: a Library change', () => {
  it('starts a run, so an added film gets its clip without a restart', async () => {
    const { storage, component, link } = linkedWorld();

    const solo = link('Solo');

    await vi.waitFor(() =>
      expect(storage.backdropClipOf('movie', solo.id)).toBe(
        'solo/backdrop.clip.mp4'
      )
    );
    expect(component.spawned).toEqual(['Solo.mkv']);
  });

  it('during a run has it list again before it ends, so a title added meanwhile is cut in it', async () => {
    const { storage, component, clips, link } = linkedWorld();
    component.scripts['Heat.mkv'] = 'hangs';
    const heat = link('Heat');
    const run = clips.start();
    await cutting(component, 'Heat.mkv');

    // Before Heat in the order, so only a second listing can reach it.
    const amelie = link('Amelie');
    component.finish();
    await run;

    expect(component.spawned).toEqual(['Heat.mkv', 'Amelie.mkv']);
    expect(component.mostRunning).toBe(1);
    for (const { id } of [heat, amelie]) {
      expect(storage.backdropClipOf('movie', id)).not.toBeNull();
    }
  });

  it('during the second listing has it list once more', async () => {
    const { component, clips, link } = linkedWorld();
    component.scripts['Heat.mkv'] = 'hangs';
    component.scripts['Amelie.mkv'] = 'hangs';
    link('Heat');
    const run = clips.start();
    await cutting(component, 'Heat.mkv');
    link('Amelie');
    component.finish();
    await cutting(component, 'Amelie.mkv');

    link('Aladdin');
    component.finish();
    await run;

    expect(component.spawned).toEqual([
      'Heat.mkv',
      'Amelie.mkv',
      'Aladdin.mkv',
    ]);
  });

  it('has a replaced video’s clip answered null at once, and the new cut written over it', async () => {
    const { storage, component, mediaRoot, clips, link, place } = linkedWorld();
    const solo = link('Solo');
    await clips.start();
    expect(storage.backdropClipOf('movie', solo.id)).not.toBeNull();

    storage.updateMovie(solo.id, { videoPath: place('Solo/Solo.4K.mkv') });
    expect(storage.backdropClipOf('movie', solo.id)).toBeNull();
    await clips.start();

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.4K.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
    expect(clipBytes(mediaRoot, 'solo')).toBe('clip of Solo.4K.mkv');
    expect(readdirSync(mediaRoot)).toEqual(['solo']);
  });

  it('that adds an earlier first episode has the show’s clip cut again from it', async () => {
    const { storage, component, mediaRoot, folderId, clips, place } =
      linkedWorld();
    const episode = (number: number) => ({
      season: 1,
      number,
      videoPath: place(`Harbor/Harbor.S01E0${number}.mkv`),
      videoFolderId: folderId,
    });
    const harbor = storage.addSeries({ title: 'Harbor' }, [episode(2)]);
    storage.setSourceFolder(harbor.id, folderId, 'Harbor');
    await clips.start();
    expect(clipBytes(mediaRoot, 'harbor')).toBe('clip of Harbor.S01E02.mkv');

    storage.addEpisode(harbor.id, episode(1));
    expect(storage.backdropClipOf('series', harbor.id)).toBeNull();

    await vi.waitFor(() =>
      expect(storage.backdropClipOf('series', harbor.id)).toBe(
        'harbor/backdrop.clip.mp4'
      )
    );
    expect(clipBytes(mediaRoot, 'harbor')).toBe('clip of Harbor.S01E01.mkv');
    expect(component.spawned).toEqual([
      'Harbor.S01E02.mkv',
      'Harbor.S01E01.mkv',
    ]);
  });

  it('that edits or clears the details, or finds the folder under another letter, cuts nothing again', async () => {
    const { storage, component, root, library, folderId, clips, link } =
      linkedWorld();
    const solo = link('Solo');
    await clips.start();

    storage.updateMovie(solo.id, {
      title: 'Solo: A Star Wars Story',
      year: 2018,
      genres: ['Adventure'],
    });
    storage.clearMovieDetails(solo.id);
    const moved = join(root, 'Moved');
    renameSync(library, moved);
    storage.relocateLibraryFolder(folderId, moved);
    await clips.start();
    await settle();

    expect(component.spawned).toEqual(['Solo.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
  });
});

describe('createClipSweep: a title that gave none', () => {
  it('is not asked again however many changes follow, during the run or after', async () => {
    const { component, clips, link, heart } = linkedWorld();
    component.scripts['Amelie.mkv'] = 'fails';
    component.scripts['Heat.mkv'] = 'hangs';
    const amelie = link('Amelie');
    const heat = link('Heat');
    const run = clips.start();
    await cutting(component, 'Heat.mkv');

    heart(amelie);
    component.finish();
    await run;
    for (const movie of [amelie, heat, amelie]) {
      heart(movie);
      await clips.start();
    }

    expect(component.spawned).toEqual(['Amelie.mkv', 'Heat.mkv']);
  });

  it('is asked again after a restart', async () => {
    const { storage, component, clips, link, heart, sweep } = linkedWorld();
    component.scripts['Solo.mkv'] = 'fails';
    const solo = link('Solo');
    await clips.start();
    heart(solo);
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv']);

    component.scripts['Solo.mkv'] = 'cuts';
    await sweep().start();

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).not.toBeNull();
  });

  it('is asked again after a stop, with no run going too', async () => {
    const { storage, component, clips, link, heart } = linkedWorld();
    component.scripts['Solo.mkv'] = 'fails';
    const solo = link('Solo');
    await clips.start();
    heart(solo);
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv']);

    component.scripts['Solo.mkv'] = 'cuts';
    await clips.stop();
    await clips.start();

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).not.toBeNull();
  });

  it('is asked again once its video is another, the same path in another Library folder too', async () => {
    const { storage, component, root, clips, link, heart, place } =
      linkedWorld();
    component.scripts['Solo.mkv'] = 'fails';
    component.scripts['Solo.4K.mkv'] = 'fails';
    const solo = link('Solo');
    await clips.start();
    heart(solo);
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv']);

    storage.updateMovie(solo.id, { videoPath: place('Solo/Solo.4K.mkv') });
    await clips.start();
    heart(solo);
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.4K.mkv']);

    const other = join(root, 'Other');
    mkdirSync(join(other, 'Solo'), { recursive: true });
    writeFileSync(join(other, 'Solo', 'Solo.4K.mkv'), 'a video');
    component.scripts['Solo.4K.mkv'] = 'cuts';
    storage.updateMovie(solo.id, {
      videoFolderId: storage.addLibraryFolder(other).id,
    });
    await clips.start();

    expect(component.spawned).toEqual([
      'Solo.mkv',
      'Solo.4K.mkv',
      'Solo.4K.mkv',
    ]);
    expect(storage.backdropClipOf('movie', solo.id)).not.toBeNull();
  });
});

describe('createClipSweep: a clip that cannot be written', () => {
  it('counts as none: not cut again on a change, cut again after a stop', async () => {
    let full = true;
    const { storage, component, clips, link, heart } = linkedWorld(
      ({ media }) => ({
        media: {
          ...media,
          storeNamed: (...args) =>
            full
              ? Promise.reject(new Error('ENOSPC'))
              : media.storeNamed(...args),
        },
      })
    );
    const solo = link('Solo');
    await clips.start();
    heart(solo);
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv']);

    full = false;
    await clips.stop();
    await clips.start();

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).not.toBeNull();
  });
});

describe('createClipSweep: a title that changes under its cut', () => {
  it('deleted mid-cut, leaves no row, no file and no folder, and the run goes on', async () => {
    const { storage, component, mediaRoot, clips, link } = linkedWorld();
    component.scripts['Amelie.mkv'] = 'hangs';
    const amelie = link('Amelie');
    const heat = link('Heat');
    const run = clips.start();
    await cutting(component, 'Amelie.mkv');

    storage.deleteMovie(amelie.id);
    component.finish();
    await run;

    expect(storage.backdropClipOf('movie', amelie.id)).toBeNull();
    expect(storage.backdropClipOf('movie', heat.id)).toBe(
      'heat/backdrop.clip.mp4'
    );
    expect(readdirSync(mediaRoot)).toEqual(['heat']);
  });

  it('given another video mid-cut, is cut in the same run from that one alone', async () => {
    const written: string[] = [];
    const { storage, component, clips, link, place } = linkedWorld(
      ({ media, mediaRoot }) => ({
        media: {
          ...media,
          storeNamed: async (...args) => {
            const path = await media.storeNamed(...args);
            written.push(clipBytes(mediaRoot, 'solo'));
            return path;
          },
        },
      })
    );
    component.scripts['Solo.mkv'] = 'hangs';
    const solo = link('Solo');
    const run = clips.start();
    await cutting(component, 'Solo.mkv');

    storage.updateMovie(solo.id, { videoPath: place('Solo/Solo.4K.mkv') });
    component.finish();
    await run;

    expect(written).toEqual(['clip of Solo.4K.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).toBe(
      'solo/backdrop.clip.mp4'
    );
  });

  it('given a video mid-cut that gives none, is left with no file and no folder', async () => {
    const { storage, component, mediaRoot, clips, link, place } = linkedWorld();
    component.scripts['Solo.mkv'] = 'hangs';
    component.scripts['Solo.4K.mkv'] = 'fails';
    const solo = link('Solo');
    const run = clips.start();
    await cutting(component, 'Solo.mkv');

    storage.updateMovie(solo.id, { videoPath: place('Solo/Solo.4K.mkv') });
    component.finish();
    await run;

    expect(component.spawned).toEqual(['Solo.mkv', 'Solo.4K.mkv']);
    expect(storage.backdropClipOf('movie', solo.id)).toBeNull();
    expect(storage.mediaFolderOf('movie', solo.id)).toBeNull();
    expect(readdirSync(mediaRoot)).toEqual([]);
  });

  it.each<[string, (storage: LibraryStorage, id: string) => void]>([
    ['deleted', (storage, id) => storage.deleteMovie(id)],
    [
      'given another video',
      (storage, id) =>
        void storage.updateMovie(id, { videoPath: 'Solo/Solo.4K.mkv' }),
    ],
  ])(
    '%s while its file is written, leaves no row and no file',
    async (_, change) => {
      let soloId = '';
      const { storage, component, mediaRoot, clips, link, place } = linkedWorld(
        ({ media, storage: held }) => ({
          media: {
            ...media,
            storeNamed: async (...args) => {
              const path = await media.storeNamed(...args);
              change(held, soloId);
              return path;
            },
          },
        })
      );
      component.scripts['Solo.4K.mkv'] = 'fails';
      place('Solo/Solo.4K.mkv');
      soloId = link('Solo').id;

      await clips.start();

      expect(component.spawned[0]).toBe('Solo.mkv');
      expect(storage.backdropClipOf('movie', soloId)).toBeNull();
      expect(existsSync(join(mediaRoot, 'solo', 'backdrop.clip.mp4'))).toBe(
        false
      );
    }
  );
});

describe('createClipSweep: the shutdown', () => {
  it('begun, a Library change starts nothing, nor has a run going list again', async () => {
    let shuttingDown = false;
    const { component, clips, link, heart } = linkedWorld(() => ({
      isShuttingDown: () => shuttingDown,
    }));
    component.scripts['Heat.mkv'] = 'hangs';
    const heat = link('Heat');
    const run = clips.start();
    await cutting(component, 'Heat.mkv');

    shuttingDown = true;
    link('Amelie');
    component.finish();
    await run;
    heart(heat);
    await settle();

    expect(component.spawned).toEqual(['Heat.mkv']);
  });

  it('starts nothing once the shutdown has begun, before its stop and after', async () => {
    const { component, film, sweep } = world();
    film('Solo');
    let shuttingDown = false;
    const clips = sweep({ isShuttingDown: () => shuttingDown });

    shuttingDown = true;
    await clips.start();
    await clips.stop();
    await clips.start();
    expect(component.spawned).toEqual([]);

    shuttingDown = false;
    await clips.start();
    expect(component.spawned).toEqual(['Solo.mkv']);
  });
});
