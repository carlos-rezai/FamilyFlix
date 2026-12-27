// @vitest-environment node
//
// 92, Moving backdrop, Phase 4 (issue #895): the **Clip sweep** makes way for
// what needs the **Playback component** or the library to itself.
//
// - `POST /api/playback/component` stops it just before the install, and
//   `DELETE /api/playback/component` before the remove; each starts it again
//   whatever the slot answered, without waiting for its run. An upload refused
//   before its install never touches it.
// - `POST /api/reset` stops it last before the erase, after the pending fills
//   and sheets are written, and starts it again only if the erase was refused.
//   A `409` never touches it, but for a run that started during the reset's
//   own waits: that one is refused after the stop, and starts it again.
// - So a cut in hand never causes the **In-use refusal**, while a film being
//   played still does; a title that gave no clip is asked again after a swap;
//   and a start asked during one of these stops cuts nothing until the
//   install, the remove or the erase has gone first.
//
// Over a real listener, a real `fetch`, a real library and the real sweep; the
// component is scripted, and its slot is locked while any process of it runs,
// as Windows locks a running `ffmpeg.exe`. Where only the order matters, the
// sweep is a double that writes it down.

import express from 'express';
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createApiRouter } from '.';
import { createEnrichment } from '../enrichment/createEnrichment/createEnrichment';
import { createImporter } from '../import-backup/createImporter/createImporter';
import type { LibraryStorage } from '../library';
import { createMedia } from '../media/createMedia/createMedia';
import type {
  ComponentSlot,
  InstallOutcome,
  RemoveOutcome,
} from '../playback/componentSlot/componentSlot';
import {
  type ClipSweep,
  createClipSweep,
} from '../playback/createClipSweep/createClipSweep';
import { createPlayback } from '../playback/createPlayback/createPlayback';
import type {
  PlaybackComponent,
  PlaybackProcess,
} from '../playback/ffmpegComponent/ffmpegComponent';
import {
  closeTracked,
  freshStorage,
} from '../test-support/freshStorage/freshStorage';
import { idleFrameFill } from '../test-support/idleFrameFill/idleFrameFill';
import { idleLayoutFill } from '../test-support/idleLayoutFill/idleLayoutFill';
import { idleLibrarySheet } from '../test-support/idleLibrarySheet/idleLibrarySheet';
import { idleRelocate } from '../test-support/idleRelocate/idleRelocate';
import { idleSync } from '../test-support/idleSync/idleSync';
import { newMovie } from '../test-support/newMovie/newMovie';
import { offlineTmdb } from '../test-support/offlineTmdb/offlineTmdb';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { scriptedProcess } from '../test-support/scriptedProcess/scriptedProcess';
import { unfittedArt } from '../test-support/unfittedArt/unfittedArt';
import { folderPathIn } from '../test-support/folderPathIn/folderPathIn';
import { linkedRoot } from '../test-support/linkedRoot/linkedRoot';
import type { EnrichmentRun, Movie } from '@/types';

const IN_USE =
  "The playback component is in use. Stop the film that's playing and try again.";

const servers: Server[] = [];

afterEach(async () => {
  for (const server of servers.splice(0)) {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
  closeTracked();
});

/** What a component does with every cut asked of it. */
type Cuts = 'gives' | 'fails' | 'hangs';

/**
 * The scripted components' one machine: what happened on it, in order, and
 * what is running. A film's conversion runs until it is killed.
 */
interface Machine {
  events: string[];
  running: { cuts: number; films: number };
  /** Keep a killed cut's process there until {@link Machine.exit}. */
  lingers: boolean;
  /** End the last cut's process. */
  exit(): void;
  component(cuts: Cuts): PlaybackComponent;
}

function machine(): Machine {
  const self: Machine = {
    events: [],
    running: { cuts: 0, films: 0 },
    lingers: false,
    exit: () => undefined,
    component: (cuts) => ({
      hardwareEncoder: null,
      decoders: () => null,
      // HEVC, so that a film played is a conversion.
      probe: () => ({
        container: 'matroska',
        videoCodec: 'hevc',
        frameSize: { width: 1920, height: 1080 },
        audioStreams: [],
        durationSeconds: 8100,
      }),
      spawn: (_args, options): PlaybackProcess => {
        const isCut = options?.background === true;
        const which = isCut ? 'cuts' : 'films';
        const { stdout, exited, exit, kill } = scriptedProcess({
          heldOpen: true,
        });
        let over = false;

        self.running[which] += 1;
        if (isCut) {
          self.events.push('cut');
          self.exit = () => exit(null);
        }
        if (!isCut) {
          stdout.write('a converted film');
        } else if (cuts !== 'hangs') {
          stdout.end('ten silent seconds');
          setImmediate(() => exit(cuts === 'gives' ? 0 : 1));
        }

        return {
          stdout,
          exited: exited.then((code) => {
            over = true;
            self.running[which] -= 1;
            if (isCut && code === null) self.events.push('gone');
            return code;
          }),
          kill: () => {
            if (over) return;
            if (isCut) self.events.push('killed');
            kill();
            // A killed process is not gone at once.
            if (!isCut || !self.lingers) setTimeout(() => exit(null), 20);
          },
        };
      },
    }),
  };
  return self;
}

/**
 * A **Component slot** over the machine: _uploaded_ or not, locked while
 * anything runs, or refusing with the `outcome` a test chose.
 */
function lockedSlot(
  on: Machine,
  {
    live = null,
    uploaded = false,
    next = on.component('gives'),
    install,
    remove,
  }: {
    live?: PlaybackComponent | null;
    uploaded?: boolean;
    /** What is live after an install or a remove. */
    next?: PlaybackComponent;
    install?: InstallOutcome;
    remove?: RemoveOutcome;
  }
): ComponentSlot {
  let current = live;
  const inUse = (): boolean => on.running.cuts + on.running.films > 0;
  const lock = { ok: false, reason: 'in-use' } as const;

  return {
    current: () => current,
    info: () =>
      current && {
        source: uploaded ? 'uploaded' : 'default',
        bytes: 1,
        files: [],
      },
    receive: () => ({
      take: async (_binary, bytes) => {
        bytes.resume();
      },
      install: () => {
        on.events.push('install');
        const outcome = install ?? (inUse() ? lock : { ok: true });
        if (outcome.ok) {
          current = next;
          uploaded = true;
        }
        return outcome;
      },
      discard: () => undefined,
    }),
    remove: () => {
      on.events.push('remove');
      const outcome = remove ?? (inUse() ? lock : { ok: true });
      if (outcome.ok) {
        current = next;
        uploaded = false;
      }
      return outcome;
    },
  };
}

interface Api {
  storage: LibraryStorage;
  clipSweep: ClipSweep;
  media: string;
  baseUrl: string;
  /** Have an Import from spreadsheet running, or not. */
  importing(is: boolean): void;
  /** The same for a Fetch details, as `GET /enrichment/current` would say. */
  fetching(is: boolean): void;
  /** Whether the Fetch details held was let go. */
  detailsLetGo(): boolean;
}

/**
 * A listening API over a library with _Moving backdrop_ on, composed the way
 * `main.ts` does. The erase and what the reset writes before it are events.
 */
function listeningApi(
  on: Machine,
  slot: ComponentSlot,
  clipSweep?: ClipSweep
): Api {
  const storage = freshStorage();
  storage.setMovingBackdrop(true);
  const media = join(sandboxRoot('familyflix-making-way-'), 'media');
  mkdirSync(media);

  const mediaDomain = createMedia(media, unfittedArt());
  const playback = createPlayback(media, slot, folderPathIn(storage));
  const layoutFill = {
    ...idleLayoutFill(),
    flush: async () => {
      on.events.push('fills');
    },
  };
  const librarySheet = {
    ...idleLibrarySheet(),
    flush: async () => {
      on.events.push('sheets');
    },
  };
  const importer = createImporter({
    storage,
    media: mediaDomain,
    playback,
    librarySheet,
    layoutFill,
    frameFill: idleFrameFill(),
  });
  const enrichment = createEnrichment({
    storage,
    client: offlineTmdb(),
    media: mediaDomain,
    playback,
    layoutFill,
  });
  const sync = idleSync();
  const letGo = vi.spyOn(enrichment, 'cancel');
  const erase = storage.reset.bind(storage);
  vi.spyOn(storage, 'reset').mockImplementation(() => {
    on.events.push('erase');
    erase();
  });
  const sweep =
    clipSweep ??
    createClipSweep({
      storage,
      media: mediaDomain,
      playback,
      isShuttingDown: () => false,
    });

  const app = express();
  app.use(
    '/api',
    createApiRouter(
      storage,
      media,
      playback,
      mediaDomain,
      importer,
      enrichment,
      layoutFill,
      idleFrameFill(),
      idleRelocate(),
      sweep,
      sync
    )
  );
  const server = app.listen(0);
  servers.push(server);
  const { port } = server.address() as AddressInfo;

  return {
    storage,
    clipSweep: sweep,
    media,
    baseUrl: `http://127.0.0.1:${port}`,
    importing: (is) => {
      vi.spyOn(sync, 'live').mockReturnValue(is ? 'import' : null);
    },
    fetching: (is) => {
      const run: Pick<EnrichmentRun, 'phase'> = { phase: 'running' };
      vi.spyOn(enrichment, 'current').mockReturnValue(
        is ? (run as EnrichmentRun) : null
      );
    },
    detailsLetGo: () => letGo.mock.calls.length > 0,
  };
}

/** A copied movie, its video on disk in its own Media folder. */
function addFilm({ storage, media }: Api, title: string): Movie {
  const folder = title.toLowerCase();
  const videoPath = `${folder}/${title}.mkv`;
  mkdirSync(join(media, folder));
  writeFileSync(join(media, videoPath), 'a film');
  return storage.addMovie(
    newMovie({
      title,
      videoPath,
      videoFolderId: linkedRoot(storage, media),
      mediaFolder: folder,
    })
  );
}

/** An upload of the named files; the pair a working one carries by default. */
function upload(
  { baseUrl }: Api,
  names = ['ffmpeg.exe', 'ffprobe.exe']
): Promise<Response> {
  const body = new FormData();
  for (const name of names) {
    body.append('component', new File(['binary bytes'], name));
  }
  return fetch(`${baseUrl}/api/playback/component`, { method: 'POST', body });
}

const removeUpload = ({ baseUrl }: Api): Promise<Response> =>
  fetch(`${baseUrl}/api/playback/component`, { method: 'DELETE' });

const reset = ({ baseUrl }: Api): Promise<Response> =>
  fetch(`${baseUrl}/api/reset`, { method: 'POST' });

/** The two halves of the **Component swap** on the wire. */
const SWAPS = [
  { swap: 'an upload', act: 'install', send: upload },
  { swap: 'a remove', act: 'remove', send: removeUpload },
] as const;

/**
 * A **Clip sweep** that cuts nothing and writes down what it was asked. Its
 * stop takes a while, and its run never ends, so nothing may wait for one.
 */
function recordingSweep(on: Machine): ClipSweep {
  return {
    start: () => {
      on.events.push('start');
      return new Promise(() => undefined);
    },
    stop: async () => {
      on.events.push('stop');
      await new Promise((resolve) => setTimeout(resolve, 20));
      on.events.push('stopped');
    },
  };
}

const lastEvent = (on: Machine, event: string): Promise<void> =>
  vi.waitFor(() => expect(on.events.at(-1)).toBe(event));

/** Let whatever a sweep might still do have its chance. */
const settle = (): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, 50));

describe('a component swap and the Clip sweep: the order', () => {
  it.each<[string, InstallOutcome, number]>([
    ['installs', { ok: true }, 200],
    ['is half a pair', { ok: false, reason: 'incomplete' }, 400],
    ['will not run', { ok: false, reason: 'not-a-component' }, 422],
    ['is refused as in use', { ok: false, reason: 'in-use' }, 409],
    ['fails', { ok: false, reason: 'failed' }, 500],
  ])(
    'an upload that %s: stopped before it, started again after',
    async (_, install, status) => {
      const on = machine();
      const api = listeningApi(
        on,
        lockedSlot(on, { install }),
        recordingSweep(on)
      );

      expect((await upload(api)).status).toBe(status);

      expect(on.events).toEqual(['stop', 'stopped', 'install', 'start']);
    }
  );

  it.each<[string, RemoveOutcome, number]>([
    ['removes', { ok: true }, 200],
    ['finds no upload', { ok: false, reason: 'nothing-uploaded' }, 404],
    ['is refused as in use', { ok: false, reason: 'in-use' }, 409],
    ['fails', { ok: false, reason: 'failed' }, 500],
  ])(
    'a remove that %s: stopped before it, started again after',
    async (_, remove, status) => {
      const on = machine();
      const api = listeningApi(
        on,
        lockedSlot(on, { remove }),
        recordingSweep(on)
      );

      expect((await removeUpload(api)).status).toBe(status);

      expect(on.events).toEqual(['stop', 'stopped', 'remove', 'start']);
    }
  );

  it('an upload refused before its install leaves the sweep alone', async () => {
    const on = machine();
    const api = listeningApi(on, lockedSlot(on, {}), recordingSweep(on));

    expect((await upload(api, ['ffmpeg.exe'])).status).toBe(400);
    expect((await upload(api, ['ffmpeg.exe', 'notes.txt'])).status).toBe(400);
    expect(on.events).toEqual([]);

    expect((await upload(api)).status).toBe(200);
    expect(on.events).toEqual(['stop', 'stopped', 'install', 'start']);
  });
});

describe.each(SWAPS)('$swap that throws', ({ act, send }) => {
  it('reaches the error handler, the sweep started again', async () => {
    const on = machine();
    const slot = lockedSlot(on, {});
    const thrown = (): never => {
      on.events.push(act);
      throw new Error('the slot broke');
    };
    const api = listeningApi(
      on,
      {
        ...slot,
        receive: () => ({ ...slot.receive(), install: thrown }),
        remove: thrown,
      },
      recordingSweep(on)
    );

    expect((await send(api)).status).toBe(500);

    expect(on.events).toEqual(['stop', 'stopped', act, 'start']);
  });
});

describe.each(SWAPS)('$swap while clips are made', ({ act, send }) => {
  it('goes through with a cut in hand, and the clips go on', async () => {
    const on = machine();
    const api = listeningApi(
      on,
      lockedSlot(on, { live: on.component('hangs'), uploaded: true })
    );
    const solo = addFilm(api, 'Solo');
    void api.clipSweep.start();
    await lastEvent(on, 'cut');

    expect((await send(api)).status).toBe(200);

    await vi.waitFor(() =>
      expect(api.storage.backdropClipOf('movie', solo.id)).toBe(
        'solo/backdrop.clip.mp4'
      )
    );
    expect(on.events).toEqual(['cut', 'killed', 'gone', act, 'cut']);
  });

  it('is refused while a film is played, and goes through once it is stopped', async () => {
    const on = machine();
    const hanging = on.component('hangs');
    const api = listeningApi(
      on,
      lockedSlot(on, { live: hanging, uploaded: true, next: hanging })
    );
    const solo = addFilm(api, 'Solo');
    const player = new AbortController();
    const film = await fetch(`${api.baseUrl}/api/movies/${solo.id}/stream`, {
      signal: player.signal,
    });
    expect(film.status).toBe(200);
    void api.clipSweep.start();
    await lastEvent(on, 'cut');

    const refused = await send(api);

    expect(refused.status).toBe(409);
    expect(await refused.json()).toEqual({ error: IN_USE });
    expect(on.running.films).toBe(1);
    await vi.waitFor(() =>
      expect(on.events).toEqual(['cut', 'killed', 'gone', act, 'cut'])
    );

    player.abort();
    await vi.waitFor(() => expect(on.running.films).toBe(0));
    expect(on.running.cuts).toBe(1);

    expect((await send(api)).status).toBe(200);
  });

  it('asks every title that gave none again', async () => {
    const on = machine();
    const api = listeningApi(
      on,
      lockedSlot(on, { live: on.component('fails'), uploaded: true })
    );
    const films = ['Heat', 'Solo'].map((title) => addFilm(api, title));
    await api.clipSweep.start();
    // Asked again without a swap, they are not.
    await api.clipSweep.start();
    expect(on.events).toEqual(['cut', 'cut']);

    expect((await send(api)).status).toBe(200);

    await vi.waitFor(() => {
      for (const { id } of films) {
        expect(api.storage.backdropClipOf('movie', id)).not.toBeNull();
      }
    });
  });

  it('goes ahead of a start asked while the sweep is being stopped', async () => {
    const on = machine();
    on.lingers = true;
    const hanging = on.component('hangs');
    const api = listeningApi(
      on,
      lockedSlot(on, { live: hanging, uploaded: true, next: hanging })
    );
    addFilm(api, 'Solo');
    void api.clipSweep.start();
    await lastEvent(on, 'cut');

    const swapped = send(api);
    await lastEvent(on, 'killed');
    void api.clipSweep.start();
    await settle();
    expect(on.events).toEqual(['cut', 'killed']);
    on.exit();

    expect((await swapped).status).toBe(200);
    await lastEvent(on, 'cut');
    await settle();
    expect(on.events).toEqual(['cut', 'killed', 'gone', act, 'cut']);
  });
});

describe('an upload to a machine with no FFmpeg', () => {
  it('gives a library already swept its clips, with no restart', async () => {
    const on = machine();
    const api = listeningApi(on, lockedSlot(on, { live: null }));
    const solo = addFilm(api, 'Solo');
    await api.clipSweep.start();
    expect(api.storage.backdropClipOf('movie', solo.id)).toBeNull();

    expect((await upload(api)).status).toBe(200);

    await vi.waitFor(() =>
      expect(api.storage.backdropClipOf('movie', solo.id)).toBe(
        'solo/backdrop.clip.mp4'
      )
    );
  });
});

describe('a Factory reset and the Clip sweep', () => {
  it('stops it last before the erase, and does not start it again', async () => {
    const on = machine();
    const api = listeningApi(on, lockedSlot(on, {}), recordingSweep(on));

    expect((await reset(api)).status).toBe(204);

    await settle();
    expect(on.events).toEqual([
      'fills',
      'sheets',
      'stop',
      'stopped',
      'erase',
      // The uploaded component, taken back.
      'remove',
    ]);
  });

  it('starts it again when the erase is refused', async () => {
    const on = machine();
    const api = listeningApi(on, lockedSlot(on, {}), recordingSweep(on));
    vi.mocked(api.storage.reset).mockImplementation(() => {
      on.events.push('erase');
      throw new Error('SQLITE_BUSY');
    });

    expect((await reset(api)).status).toBe(500);

    expect(on.events).toEqual([
      'fills',
      'sheets',
      'stop',
      'stopped',
      'erase',
      'start',
    ]);
  });

  it('leaves it alone while an import is running, and stops it once that is over', async () => {
    const on = machine();
    const api = listeningApi(on, lockedSlot(on, {}), recordingSweep(on));

    api.importing(true);
    expect((await reset(api)).status).toBe(409);
    expect(on.events).toEqual([]);

    api.importing(false);
    expect((await reset(api)).status).toBe(204);
    expect(on.events).toContain('stop');
  });

  it.each([
    [
      'an Import from spreadsheet',
      'An import is running. Stop it before erasing everything.',
    ],
    [
      'a Fetch details',
      'Details are being fetched. Stop it before erasing everything.',
    ],
  ] as const)(
    'erases nothing when %s started while the sweep was being stopped',
    async (which, error) => {
      const on = machine();
      const sweep = recordingSweep(on);
      const api: Api = listeningApi(on, lockedSlot(on, {}), {
        ...sweep,
        stop: async () => {
          await sweep.stop();
          if (which === 'an Import from spreadsheet') api.importing(true);
          else api.fetching(true);
        },
      });

      const refused = await reset(api);

      expect(refused.status).toBe(409);
      expect(await refused.json()).toEqual({ error });
      expect(on.events).toEqual([
        'fills',
        'sheets',
        'stop',
        'stopped',
        'start',
      ]);
      expect(api.detailsLetGo()).toBe(false);
    }
  );

  it('leaves no clip, no row and the switch off, with a cut in hand', async () => {
    const on = machine();
    const live = on.component('hangs');
    const api = listeningApi(on, lockedSlot(on, { live, uploaded: true }));
    const heat = addFilm(api, 'Heat');
    const solo = addFilm(api, 'Solo');
    writeFileSync(join(api.media, 'heat/backdrop.clip.mp4'), 'heat, moving');
    api.storage.recordBackdropClip(
      'movie',
      heat.id,
      { videoPath: 'heat/Heat.mkv', videoFolderId: null },
      'heat/backdrop.clip.mp4'
    );
    void api.clipSweep.start();
    await lastEvent(on, 'cut');

    expect((await reset(api)).status).toBe(204);

    await settle();
    expect(on.events).toEqual([
      'cut',
      'fills',
      'sheets',
      'killed',
      'gone',
      'erase',
      'remove',
    ]);
    expect(readdirSync(api.media)).toEqual([]);
    for (const { id } of [heat, solo]) {
      expect(api.storage.backdropClipOf('movie', id)).toBeNull();
    }
    expect(api.storage.settings().movingBackdrop).toBe(false);
    // The cut never kept the uploaded component from being taken back.
    const report = await fetch(`${api.baseUrl}/api/playback/capabilities`);
    expect(await report.json()).toMatchObject({
      component: { source: 'default' },
    });
  });

  it('goes ahead of a start asked while the sweep is being stopped, which then cuts nothing', async () => {
    const on = machine();
    on.lingers = true;
    const live = on.component('hangs');
    const api = listeningApi(on, lockedSlot(on, { live, uploaded: true }));
    addFilm(api, 'Heat');
    addFilm(api, 'Solo');
    void api.clipSweep.start();
    await lastEvent(on, 'cut');

    const erased = reset(api);
    await lastEvent(on, 'killed');
    const asked = api.clipSweep.start();
    await settle();
    expect(on.events).not.toContain('erase');
    on.exit();

    expect((await erased).status).toBe(204);
    await asked;
    expect(on.events.slice(on.events.indexOf('gone'))).toEqual([
      'gone',
      'erase',
      'remove',
    ]);
    expect(readdirSync(api.media)).toEqual([]);
  });
});
