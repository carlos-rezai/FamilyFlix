// @vitest-environment node
//
// Issue #217 — the ordered shutdown. `orderedShutdown(world)` is the one
// function both the **Shell handshake**'s `shutdown` command and the
// standalone server's `SIGINT`/`SIGTERM` run. In order:
//
//   0. cancel the **Current sync** (issue #914), awaited as the import's is;
//   1. cancel the **Current run** — the importer's `cancel()` rolls back the
//      Movie folder in flight, so its promise is awaited;
//   2. cancel the **Current enrichment run**;
//   2b. stop the **Quality sweep** (issue #668), awaited, so no quality is
//      written after the database closes;
//   2c. stop the **Art sweep** with it (issue #688), awaited, so no picture is
//      fitted after the shutdown has begun;
//   3. `closeAllConnections()`, **before** `close()`, so a playing film's
//      streaming response cannot hold the exit past the shell's 5 s;
//   3a. stop the **Clip sweep** (issue #891), awaited, once no request can
//      start it again and before the database closes;
//   3b. flush the **Layout fill** (issue #738), awaited, so a pending
//      Touched fill writes its Title folder and touches its sheet;
//   4. flush the **Library sheet writer** (issue #540), awaited, while the
//      library it rewrites from is still open, after the fill so the sheet
//      names the files the fill just wrote;
//   5. close the database (the WAL checkpoint);
//   6. exit `0`.
//
// `shutdownOnSignals(target, shutdown)` is the standalone half: it hands both
// signals to the same function.
//
// The listener is real — a streaming response is only a streaming response
// on a real socket — and everything else is recorded.

import { EventEmitter } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, get, type Server } from 'node:http';
import { type AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLayoutFill } from '../../import-backup/createLayoutFill/createLayoutFill';
import {
  createLibrarySheet,
  LIBRARY_SHEET,
} from '../../import-backup/createLibrarySheet/createLibrarySheet';
import { readSheet } from '../../import-backup/readSheet/readSheet';
import { createMedia } from '../../media/createMedia/createMedia';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { newMovie } from '../../test-support/newMovie/newMovie';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';

import {
  orderedShutdown,
  shutdownOnSignals,
  type ShutdownWorld,
} from './orderedShutdown';

const open: Server[] = [];

afterEach(() => {
  vi.useRealTimers();
  for (const server of open.splice(0)) {
    server.closeAllConnections();
    server.close();
  }
});

/** A real loopback listener; `stream` makes every response one that never ends. */
function listening(stream = false): Promise<Server> {
  const server = createServer((_req, res) => {
    res.writeHead(200, { 'Content-Type': 'video/mp4' });
    res.write('the first bytes of a film');
    if (!stream) res.end();
  });
  open.push(server);
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

/** Open a request and wait until its headers are in: a film is playing. */
function playing(server: Server): Promise<void> {
  const { port } = server.address() as AddressInfo;
  return new Promise((resolve, reject) => {
    const req = get({ host: '127.0.0.1', port, path: '/video' }, (res) => {
      res.on('error', () => undefined);
      res.resume();
      resolve();
    });
    req.on('error', (error) => {
      // The socket dropped by the shutdown is the point, not a failure.
      if ((error as NodeJS.ErrnoException).code !== 'ECONNRESET') {
        reject(error);
      }
    });
  });
}

/** A world over a real server whose every step writes to `log`. */
function worldOver(server: Server, log: string[]): ShutdownWorld {
  const closeAll = server.closeAllConnections.bind(server);
  const close = server.close.bind(server);
  vi.spyOn(server, 'closeAllConnections').mockImplementation(() => {
    log.push('closeAllConnections');
    closeAll();
  });
  vi.spyOn(server, 'close').mockImplementation((callback) => {
    log.push('close');
    return close(callback);
  });

  return {
    sync: {
      cancel: vi.fn(async () => {
        log.push('cancel library sync');
      }),
    },
    importer: {
      cancel: vi.fn(async () => {
        log.push('cancel import');
      }),
    },
    enrichment: {
      cancel: vi.fn(() => {
        log.push('cancel enrichment');
      }),
    },
    qualitySweep: {
      stop: vi.fn(async () => {
        log.push('stop quality sweep');
      }),
    },
    artSweep: {
      stop: vi.fn(async () => {
        log.push('stop art sweep');
      }),
    },
    clipSweep: {
      stop: vi.fn(async () => {
        log.push('stop clip sweep');
      }),
    },
    layoutFill: {
      flush: vi.fn(async () => {
        log.push('flush layout fill');
      }),
    },
    librarySheet: {
      flush: vi.fn(async () => {
        log.push('flush library sheet');
      }),
    },
    server,
    closeDatabase: vi.fn(() => {
      log.push('close database');
    }),
    exit: vi.fn((code: number) => {
      log.push(`exit ${code}`);
    }),
  };
}

describe('orderedShutdown', () => {
  it('cancels the library sync, the import and the enrichment, stops both sweeps, drops connections before closing, stops the Clip sweep, flushes the Layout fill then the Library sheet, closes the database, and exits 0, in that order', async () => {
    const log: string[] = [];
    const server = await listening();

    await orderedShutdown(worldOver(server, log));

    expect(log).toEqual([
      'cancel library sync',
      'cancel import',
      'cancel enrichment',
      'stop quality sweep',
      'stop art sweep',
      'closeAllConnections',
      'close',
      'stop clip sweep',
      'flush layout fill',
      'flush library sheet',
      'close database',
      'exit 0',
    ]);
  });

  it('waits for the library sync to stop before the next step', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let stopped!: () => void;
    world.sync.cancel = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          stopped = () => {
            log.push('library sync stopped');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await vi.waitFor(() => expect(world.sync.cancel).toHaveBeenCalled());
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(log).toEqual([]);
    stopped();
    await done;

    expect(log[0]).toBe('library sync stopped');
    expect(log[log.length - 1]).toBe('exit 0');
  });

  it('waits for the Layout fill’s flush before flushing the Library sheet', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let filled!: () => void;
    world.layoutFill.flush = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          filled = () => {
            log.push('layout fill written');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(world.layoutFill.flush).toHaveBeenCalledTimes(1);
    expect(log).toContain('close');
    expect(world.librarySheet.flush).not.toHaveBeenCalled();
    expect(world.closeDatabase).not.toHaveBeenCalled();

    filled();
    await done;

    expect(log.indexOf('layout fill written')).toBeLessThan(
      log.indexOf('flush library sheet')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('waits for the import’s rollback before closing the database', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let rolledBack!: () => void;
    world.importer.cancel = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          rolledBack = () => {
            log.push('import rolled back');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(world.closeDatabase).not.toHaveBeenCalled();
    expect(world.exit).not.toHaveBeenCalled();

    rolledBack();
    await done;

    expect(log.indexOf('import rolled back')).toBeLessThan(
      log.indexOf('close database')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('waits for the Quality sweep’s stop before closing the database', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let swept!: () => void;
    world.qualitySweep.stop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          swept = () => {
            log.push('quality sweep stopped');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(world.qualitySweep.stop).toHaveBeenCalledTimes(1);
    expect(world.closeDatabase).not.toHaveBeenCalled();
    expect(world.exit).not.toHaveBeenCalled();

    swept();
    await done;

    expect(log.indexOf('quality sweep stopped')).toBeLessThan(
      log.indexOf('close database')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('waits for the Art sweep’s stop before closing the database', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let swept!: () => void;
    world.artSweep.stop = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          swept = () => {
            log.push('art sweep stopped');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(world.artSweep.stop).toHaveBeenCalledTimes(1);
    expect(world.closeDatabase).not.toHaveBeenCalled();
    expect(world.exit).not.toHaveBeenCalled();

    swept();
    await done;

    expect(log.indexOf('art sweep stopped')).toBeLessThan(
      log.indexOf('close database')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('stops the Clip sweep after the listener closes, and waits for it before closing the database', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let listeningAtStop: boolean | undefined;
    let swept!: () => void;
    world.clipSweep.stop = vi.fn(() => {
      listeningAtStop = server.listening;
      return new Promise<void>((resolve) => {
        swept = () => {
          log.push('clip sweep stopped');
          resolve();
        };
      });
    });

    const done = orderedShutdown(world);
    await vi.waitFor(() =>
      expect(world.clipSweep.stop).toHaveBeenCalledTimes(1)
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(listeningAtStop).toBe(false);
    expect(world.closeDatabase).not.toHaveBeenCalled();
    expect(world.exit).not.toHaveBeenCalled();

    swept();
    await done;

    expect(log.indexOf('clip sweep stopped')).toBeLessThan(
      log.indexOf('close database')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('waits for the Library sheet’s flush before closing the database', async () => {
    const log: string[] = [];
    const server = await listening();
    const world = worldOver(server, log);
    let flushed!: () => void;
    world.librarySheet.flush = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          flushed = () => {
            log.push('library sheet written');
            resolve();
          };
        })
    );

    const done = orderedShutdown(world);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(world.librarySheet.flush).toHaveBeenCalledTimes(1);
    expect(world.closeDatabase).not.toHaveBeenCalled();
    expect(world.exit).not.toHaveBeenCalled();

    flushed();
    await done;

    expect(log.indexOf('library sheet written')).toBeLessThan(
      log.indexOf('close database')
    );
    expect(world.exit).toHaveBeenCalledWith(0);
  });

  it('closes the listener so nothing new is accepted', async () => {
    const server = await listening();

    await orderedShutdown(worldOver(server, []));

    expect(server.listening).toBe(false);
  });

  it('is not delayed by an open streaming response', async () => {
    const log: string[] = [];
    const server = await listening(true);
    await playing(server);
    const world = worldOver(server, log);

    const started = Date.now();
    await orderedShutdown(world);

    expect(Date.now() - started).toBeLessThan(1_000);
    expect(world.closeDatabase).toHaveBeenCalledTimes(1);
    expect(world.exit).toHaveBeenCalledWith(0);
  });
});

// 78, Reset round trip, Phase 3 (issue #738): quitting within the fill's
// delay of a pick. A real Touched fill and a real Library sheet writer over
// a real Library folder; only
// `setTimeout` and `clearTimeout` are faked and never advanced, so neither
// debounce fires: whatever is written, the shutdown wrote.
describe('orderedShutdown: a quit right after a touch', () => {
  it('fills the touched title and writes its sheet with the filled Path cells, with no timer advanced', async () => {
    const sandbox = sandboxRoot('familyflix-ordered-shutdown-');
    const library = join(sandbox, 'Library');
    const mediaRoot = join(sandbox, 'media');
    const storedPoster = join(mediaRoot, 'heat-1995', 'poster.jpg');
    mkdirSync(dirname(storedPoster), { recursive: true });
    writeFileSync(storedPoster, 'heat poster');
    mkdirSync(join(library, 'Heat (1995)'), { recursive: true });
    writeFileSync(join(library, 'Heat (1995)', 'Heat.mkv'), 'a film');

    const storage = freshStorage();
    const folder = storage.addLibraryFolder(library);
    storage.markScanned([folder.id], '2026-12-01T00:00:00.000Z');
    const heat = storage.addMovie(
      newMovie({
        title: 'Heat',
        year: 1995,
        videoPath: 'Heat (1995)/Heat.mkv',
        videoFolderId: folder.id,
        posterPath: 'heat-1995/poster.jpg',
      })
    );
    storage.setSourceFolder(heat.id, folder.id, 'Heat (1995)');
    const librarySheet = createLibrarySheet({ storage });
    const layoutFill = createLayoutFill({
      storage,
      media: createMedia(mediaRoot, unfittedArt()),
      librarySheet,
    });
    const server = await listening();
    const world = worldOver(server, []);

    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    layoutFill.touch([heat.id]);
    await orderedShutdown({ ...world, layoutFill, librarySheet });

    expect(
      existsSync(join(library, 'Heat (1995)', 'Images', 'poster.jpg'))
    ).toBe(true);
    const sheetFile = join(library, ...LIBRARY_SHEET.split('/'));
    expect(existsSync(sheetFile)).toBe(true);
    const rows = await readSheet(
      readFileSync(sheetFile),
      'familyflix-library.csv'
    );
    expect(rows.find((row) => row.title === 'Heat')).toMatchObject({
      poster: 'Heat (1995)/Images/poster.jpg',
    });
    expect(world.exit).toHaveBeenCalledWith(0);
  });
});

describe('shutdownOnSignals', () => {
  it.each(['SIGINT', 'SIGTERM'] as const)(
    'runs the same shutdown on %s',
    (signal) => {
      const target = new EventEmitter();
      const shutdown = vi.fn(async () => undefined);

      shutdownOnSignals(target, shutdown);
      target.emit(signal);

      expect(shutdown).toHaveBeenCalledTimes(1);
    }
  );

  it('runs nothing until a signal arrives', () => {
    const target = new EventEmitter();
    const shutdown = vi.fn(async () => undefined);

    shutdownOnSignals(target, shutdown);

    expect(shutdown).not.toHaveBeenCalled();
  });
});
