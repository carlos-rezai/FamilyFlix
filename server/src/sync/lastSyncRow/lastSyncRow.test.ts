// @vitest-environment node
import { describe, expect, it } from 'vitest';

import { readLastSync, writeLastSync, type KeptSync } from './lastSyncRow';
import type { SyncProblem } from '@/types';

const problem = (id: string, kind: SyncProblem['kind']): SyncProblem => ({
  id,
  kind,
  title: 'Heat',
  reason: 'A reason.',
});

const LOOSE = problem('a', 'loose');
const NONE = problem('b', 'none');
const source = { row: null, folder: null, candidates: [] };

const KEPT: KeptSync = {
  run: {
    id: 'run',
    source: 'folders',
    phase: 'finished',
    cancelledIn: null,
    startedAt: '2026-04-02T11:00:00.000Z',
    finishedAt: '2026-04-02T11:01:00.000Z',
    done: 2,
    total: 2,
    currentItem: '',
    folderId: null,
    added: 0,
    foldersChecked: 1,
    unreachable: [],
    detailsSkipped: null,
    raised: 3,
    problems: [LOOSE, NONE],
  },
  filed: {
    mode: 'link',
    sheetRoot: null,
    problems: [LOOSE],
    sources: { a: source },
    differing: {},
  },
};

/** The row with one part of it changed. */
const changed = (change: (row: Record<string, never>) => void): string => {
  const row = JSON.parse(writeLastSync(KEPT)) as Record<string, never>;
  change(row);
  return JSON.stringify(row);
};

describe('lastSyncRow', () => {
  it('reads back what it wrote, TMDB’s Problems not the importer’s', () => {
    expect(readLastSync(writeLastSync(KEPT))).toEqual(KEPT);
  });

  // An import only links (issue #925), so a run files no mode any more. A
  // row an older version wrote still names one, and is still read.
  it.each([
    ['no Import mode', () => undefined],
    ['the mode an older version wrote', () => 'link'],
  ])('reads a review filed under %s', (_name, mode) => {
    const text = changed((row) => Object.assign(row.filed, { mode: mode() }));

    expect(readLastSync(text)).toMatchObject({
      run: KEPT.run,
      filed: { sheetRoot: null, problems: [LOOSE], sources: { a: source } },
    });
  });

  it('writes nothing of a Problem already settled', () => {
    const settled = {
      ...KEPT,
      filed: { ...KEPT.filed, sources: { a: source, gone: source } },
    };

    expect(readLastSync(writeLastSync(settled))).toEqual(KEPT);
  });

  it.each([
    ['another shape', changed((row) => Object.assign(row, { shape: 2 }))],
    ['a run cut short', changed((row) => Object.assign(row, { run: {} }))],
    [
      'a run with no date',
      changed((row) => Object.assign(row.run, { finishedAt: 'then' })),
    ],
    [
      'a Problem with no id',
      changed((row) => Object.assign(row.run, { problems: [{}] })),
    ],
    [
      'a source it can’t use',
      changed((row) => Object.assign(row.filed, { sources: { a: {} } })),
    ],
  ])('answers null for %s', (_name, text) => {
    expect(readLastSync(text)).toBeNull();
  });
});
