// @vitest-environment node
//
// 94, Library sync, Phase 8 (issue #919): migration 23 adds `last_sync`, the
// one row the **Last sync** is kept in. A library in use before it gets its
// date from the newest folder stamp, so Settings has a day to say; one never
// scanned gets none. A row this version can't read is dropped, and the library
// opens. Real SQLite on disk, read through `createSync` as the app reads it.

import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { openDatabase } from '.';
import { createSqliteStorage } from '../library';
import { createSync } from '../sync/createSync/createSync';
import { closeTracked, track } from '../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../test-support/sandboxRoot/sandboxRoot';
import { undoMigrationsFrom } from '../test-support/undoMigrationsFrom/undoMigrationsFrom';
import type { CurrentSync } from '@/types';

// Registered after the helpers' own hooks, so it runs first: Windows will not
// remove a sandbox holding an open database file.
afterEach(closeTracked);

const OLDER = '2026-03-01T10:00:00.000Z';
const NEWEST = '2026-04-02T11:00:00.000Z';

/** A library at version 22, a folder listed for each stamp. */
function atVersion22(stamps: (string | null)[]): string {
  const dbPath = join(sandboxRoot('familyflix-migration-23-'), 'lib.db');
  createSqliteStorage(dbPath).close();
  const db = openDatabase(dbPath);
  try {
    const insert = db.prepare(
      'INSERT INTO library_folders (id, path, added_at, scanned_at) VALUES (?, ?, ?, ?)'
    );
    stamps.forEach((stamp, index) =>
      insert.run(`f${index}`, `E:\\Folder ${index}`, OLDER, stamp)
    );
    undoMigrationsFrom(db, 23);
    db.pragma('user_version = 22');
  } finally {
    db.close();
  }
  return dbPath;
}

/** The Last sync as FamilyFlix finds it, opened over a library. */
function lastSyncAt(dbPath: string): CurrentSync | null {
  const unused = () => {
    throw new Error('no run and no press is made here');
  };
  const storage = track(createSqliteStorage(dbPath));
  return createSync({
    storage,
    importer: {
      scan: unused,
      start: unused,
      cancel: unused,
      running: () => false,
      dismiss: unused,
      takeOutMissing: unused,
      apply: unused,
      pick: unused,
      importGuessed: unused,
      problem: unused,
      resolve: unused,
      resolveSeries: unused,
    },
    enrichment: {
      probe: unused,
      withGaps: unused,
      fillGaps: unused,
      searchTitle: unused,
      pickForTitle: unused,
      cancel: unused,
    },
  }).last();
}

describe('db: migration 23, last_sync', () => {
  it('dates the Last sync of a library in use from its newest folder stamp', () => {
    const dbPath = atVersion22([OLDER, NEWEST, null]);

    expect(lastSyncAt(dbPath)).toMatchObject({
      phase: 'finished',
      finishedAt: NEWEST,
      raised: 0,
      problems: [],
    });
  });

  it('gives a library never scanned an empty table', () => {
    const dbPath = atVersion22([null]);

    expect(lastSyncAt(dbPath)).toBeNull();
    const db = track(openDatabase(dbPath));
    expect(db.prepare('SELECT * FROM last_sync').all()).toEqual([]);
  });

  it.each([
    ['no JSON', '{"id": "cut sh'],
    ['another shape', '{"from":"a later version"}'],
    ['nothing at all', 'null'],
  ])('drops a row it cannot read, and opens: %s', (_name, written) => {
    const dbPath = atVersion22([NEWEST]);
    expect(lastSyncAt(dbPath)).not.toBeNull();
    const db = track(openDatabase(dbPath));
    // Every column that holds text, whatever the row is split into.
    const columns = db.prepare('PRAGMA table_info(last_sync)').all() as {
      name: string;
      type: string;
      pk: number;
    }[];
    const texts = columns.filter(({ type, pk }) => type === 'TEXT' && pk === 0);
    expect(texts.length).toBeGreaterThan(0);
    for (const { name } of texts) {
      db.prepare(`UPDATE last_sync SET "${name}" = ?`).run(written);
    }

    expect(lastSyncAt(dbPath)).toBeNull();

    expect(db.prepare('SELECT * FROM last_sync').all()).toEqual([]);
  });
});
