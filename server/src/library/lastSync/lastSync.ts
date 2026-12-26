import type { SqliteDatabase } from '../../db';

/** The slice that keeps the **Last sync**: one row of text, the sync's own. */
export interface LastSyncRepository {
  lastSync(): string | null;
  keepLastSync(kept: string): void;
  dropLastSync(): void;
}

export function createLastSync(db: SqliteDatabase): LastSyncRepository {
  const select = db.prepare<[], { kept: string }>('SELECT kept FROM last_sync');
  const replace = db.prepare(
    `INSERT INTO last_sync (id, kept) VALUES (1, ?)
     ON CONFLICT (id) DO UPDATE SET kept = excluded.kept`
  );
  const remove = db.prepare('DELETE FROM last_sync');

  return {
    lastSync: () => select.get()?.kept ?? null,
    keepLastSync(kept) {
      replace.run(kept);
    },
    dropLastSync() {
      remove.run();
    },
  };
}
