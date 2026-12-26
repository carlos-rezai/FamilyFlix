import type { Server } from 'node:http';

/** Everything the **Ordered shutdown** stops, in the order it stops them. */
export interface ShutdownWorld {
  /** The **Current sync**; its `cancel()` resolves once it has stopped. */
  sync: { cancel(): Promise<void> };
  /** The **Current run**; its `cancel()` rolls back the folder in flight. */
  importer: { cancel(): Promise<void> };
  /** The **Current enrichment run**. */
  enrichment: { cancel(): void };
  /** The **Quality sweep**; its `stop()` resolves once it writes no more. */
  qualitySweep: { stop(): Promise<void> };
  /** The **Art sweep**; its `stop()` resolves once it fits no more. */
  artSweep: { stop(): Promise<void> };
  /** The **Clip sweep**; its `stop()` resolves once its process is gone. */
  clipSweep: { stop(): Promise<void> };
  /**
   * The **Layout fill**; its `flush()` fills every pending **Touched fill**.
   */
  layoutFill: { flush(): Promise<void> };
  /** The **Library sheet writer**; its `flush()` writes every pending sheet. */
  librarySheet: { flush(): Promise<void> };
  server: Pick<Server, 'closeAllConnections' | 'close'>;
  /** Close the database, checkpointing the WAL. */
  closeDatabase: () => void;
  exit: (code: number) => void;
}

/**
 * The **Ordered shutdown**: cancel the **Library sync** and the import (each
 * awaited, its rollback with it) and the enrichment, stop the Quality sweep and the Art sweep (each awaited), drop every
 * connection before closing the listener (so an open streaming response
 * cannot hold the exit), stop the Clip sweep (once no request can start it
 * again), flush the Layout fill, then the Library sheet (so it names the files
 * the fill just wrote) while the library is still open, close the database,
 * exit `0`. The one function both main's `shutdown` command and
 * the standalone server's signals run.
 */
export async function orderedShutdown(world: ShutdownWorld): Promise<void> {
  await world.sync.cancel();
  await world.importer.cancel();
  world.enrichment.cancel();
  await world.qualitySweep.stop();
  await world.artSweep.stop();
  world.server.closeAllConnections();
  await new Promise<void>((resolve) => {
    world.server.close(() => resolve());
  });
  await world.clipSweep.stop();
  await world.layoutFill.flush();
  await world.librarySheet.flush();
  world.closeDatabase();
  world.exit(0);
}

/** The part of `process` a signal handler registers on. */
export interface SignalTarget {
  on(event: 'SIGINT' | 'SIGTERM', listener: () => void): unknown;
}

/** The standalone server's half: both signals run the same shutdown. */
export function shutdownOnSignals(
  target: SignalTarget,
  shutdown: () => Promise<void>
): void {
  const run = () => {
    void shutdown();
  };
  target.on('SIGINT', run);
  target.on('SIGTERM', run);
}
