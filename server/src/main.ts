import express from 'express';

import { createEnrichment } from './enrichment/createEnrichment/createEnrichment';
import { createFrameFill } from './enrichment/createFrameFill/createFrameFill';
import { createTmdbClient } from './enrichment/tmdbClient/tmdbClient';
import { tmdbOrigin } from './enrichment/tmdbOrigin/tmdbOrigin';
import { createImporter } from './import-export/createImporter/createImporter';
import { createLayoutFill } from './import-export/createLayoutFill/createLayoutFill';
import { createLibrarySheet } from './import-export/createLibrarySheet/createLibrarySheet';
import { createRelocate } from './import-export/createRelocate/createRelocate';
import { drivePaths } from './import-export/drivePaths/drivePaths';
import { createSqliteStorage } from './library';
import { createArtSweep } from './media/createArtSweep/createArtSweep';
import { createMedia } from './media/createMedia/createMedia';
import { createComponentSlot } from './playback/componentSlot/componentSlot';
import { createClipSweep } from './playback/createClipSweep/createClipSweep';
import { createPlayback } from './playback/createPlayback/createPlayback';
import { createQualitySweep } from './playback/createQualitySweep/createQualitySweep';
import { createApiRouter } from './routes';
import { createSync } from './sync/createSync/createSync';
import { loopbackGuard } from './routes/loopbackGuard/loopbackGuard';
import { mountRenderer } from './routes/rendererRouter/rendererRouter';
import { boundPort, listen } from './shell/listen/listen';
import {
  orderedShutdown,
  shutdownOnSignals,
} from './shell/orderedShutdown/orderedShutdown';
import {
  parentPortOf,
  shellHandshake,
  type Started,
} from './shell/shellHandshake/shellHandshake';

/**
 * The backend composition root: read the environment, open the library, mount
 * the API, listen on the loopback — and, under the **Desktop shell**, say
 * so. Every path is configurable because the packaged app runs against the
 * Electron user-data directory, while `npm run dev:server` runs against the
 * repo-local defaults.
 */
const PORT = Number(process.env.PORT ?? 3001);
const DB_PATH = process.env.FAMILYFLIX_DB_PATH ?? './familyflix.db';
const MEDIA_PATH = process.env.FAMILYFLIX_MEDIA_PATH ?? './media';
const COMPONENT_PATH =
  process.env.FAMILYFLIX_COMPONENT_PATH ?? './playback-component';
/** The built renderer, served on the API's own origin; unset under Vite. */
const RENDERER_PATH = process.env.FAMILYFLIX_RENDERER_PATH;
/** Under the **Desktop shell**, the parent port main forked this process with. */
const parentPort = parentPortOf(process);

/**
 * Open the library, mount the API and listen on the loopback. Run inside the
 * **Shell handshake**, so a failure here is what the **Desktop shell** is told.
 */
async function start(): Promise<Started> {
  const storage = createSqliteStorage(DB_PATH);
  // The **Library sheet writer**, told of every write that changes a sheet
  // cell, and flushed by the **Ordered shutdown**.
  const librarySheet = createLibrarySheet({ storage });

  /**
   * The **Component slot**: the writable directory an **Uploaded component**
   * lives in, read ahead of `FAMILYFLIX_FFMPEG_PATH` and ahead of `PATH`. It
   * resolves the live **Playback component** — `ffmpegBinary` and
   * `ffmpegComponent` are called by the slot rather than here — and clears
   * what a crashed upload left behind.
   *
   * Absent is a state rather than an error: a machine with no FFmpeg on it at
   * all still starts, still browses the library, and still direct-plays its
   * MP4s.
   */
  const slot = createComponentSlot(COMPONENT_PATH, process.env);

  // A **Linked video** is read under its **Library folder**, named by id off
  // the library's own list.
  const playback = createPlayback(
    MEDIA_PATH,
    slot,
    (id) =>
      storage.libraryFolders().find((folder) => folder.id === id)?.path ?? null
  );
  // Every picture stored is fitted through the same component.
  const media = createMedia(MEDIA_PATH, playback);
  // The one **Layout fill**: run by an add, an edit and a Sync, and as the
  // **Touched fill** after every Library change. A fill that writes touches
  // its folder's sheet, so the sheet is created first.
  const layoutFill = createLayoutFill({ storage, media, librarySheet });
  // The **Clip sweep**, started below, by the _Moving backdrop_ switch
  // and by every Library change, so it is created before their listener.
  // The flag is set before the **Ordered shutdown**'s first step, so nothing
  // that lands during it starts a cut.
  let shuttingDown = false;
  const clipSweep = createClipSweep({
    storage,
    media,
    playback,
    isShuttingDown: () => shuttingDown,
  });
  // One listener for every **Library change**: the sheet hears the folders,
  // the **Touched fill** the titles, the Clip sweep that there was one.
  storage.onChange((folderIds, titleIds) => {
    librarySheet.touch(folderIds);
    layoutFill.touch(titleIds);
    void clipSweep.start();
  });
  // The one **Frame fill**, started after a series add and edit, a Folder
  // scan's shows and a Series Resolve.
  const frameFill = createFrameFill({ storage, media, playback });

  // The import domain over the same library and managed directory the routes
  // write through, so an imported film is a hand-added one to every read in
  // the app.
  const importer = createImporter({
    storage,
    media,
    playback,
    librarySheet,
    layoutFill,
    frameFill,
  });
  // The one domain that goes online, over the global `fetch`, at the **TMDB
  // origin** read once here: TMDB's own, or a loopback one. A refused value
  // throws, failing the server's start.
  const tmdb = createTmdbClient(fetch, {
    origin: tmdbOrigin(process.env.FAMILYFLIX_TMDB_ORIGIN),
  });
  const enrichmentOf = () =>
    createEnrichment({ storage, client: tmdb, media, playback, layoutFill });
  const enrichment = enrichmentOf();

  // The **Library sync**, over the one importer: a sync, a Folder scan and an
  // import are never two at once. Its enrichment is its own, so a Fetch
  // details can run beside it.
  const sync = createSync({ storage, importer, enrichment: enrichmentOf() });

  // The look for a Library folder whose drive came back under another letter.
  const relocate = createRelocate({
    storage,
    mediaPath: MEDIA_PATH,
    candidatePaths: (path) => drivePaths(path),
  });

  // The **Loopback guard**, in front of everything: only this machine, and
  // only through FamilyFlix's own origin. It learns the bound port after
  // `listen`, since under the shell that may be an ephemeral one.
  const guard = loopbackGuard(process.env.FAMILYFLIX_TRUSTED_HOSTS);

  const app = express();
  app.use(guard);
  app.use(
    '/api',
    createApiRouter(
      storage,
      MEDIA_PATH,
      playback,
      media,
      importer,
      enrichment,
      layoutFill,
      frameFill,
      relocate,
      clipSweep,
      sync
    )
  );
  mountRenderer(app, RENDERER_PATH);

  let server: Started['server'];
  try {
    server = await listen(app, PORT, {
      underShell: parentPort !== undefined,
    });
  } catch (error) {
    storage.close();
    throw error;
  }
  guard.bind(boundPort(server));

  // The **Quality sweep**, on every start once the server listens: it
  // measures what has no quality yet, in the background.
  const qualitySweep = createQualitySweep({ storage, playback });
  void qualitySweep.start();
  // The **Art sweep**, its twin: it fits held art over its box, in place.
  const artSweep = createArtSweep({ storage, media });
  void artSweep.start();
  // And a **Backdrop clip** for each title with none, while the switch is on.
  void clipSweep.start();

  let stopping: Promise<void> | undefined;
  const shutdown = () => {
    shuttingDown = true;
    stopping ??= orderedShutdown({
      sync,
      importer,
      enrichment,
      qualitySweep,
      artSweep,
      clipSweep,
      layoutFill,
      librarySheet,
      server,
      closeDatabase: () => storage.close(),
      exit: (code) => process.exit(code),
    });
    return stopping;
  };
  return { server, shutdown };
}

/**
 * The **Ordered shutdown**, once the server is up: main's `shutdown` command
 * under the **Desktop shell**, `SIGINT`/`SIGTERM` standalone — one function,
 * the one the startup built. A startup failure is left to reject unhandled,
 * which ends the process the way a throw here always did.
 */
shellHandshake(parentPort, start).then(({ shutdown }) =>
  shutdownOnSignals(process, shutdown)
);
