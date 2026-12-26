import type { CurrentSync } from '@/types';

/**
 * Build a complete **Current sync** snapshot for a test, overriding only what
 * it cares about: by default a sync of the folders that has just started, its
 * videos not counted yet.
 */
export function makeCurrentSync(
  overrides: Partial<CurrentSync> = {}
): CurrentSync {
  return {
    id: 'sync-1',
    source: 'folders',
    phase: 'first',
    cancelledIn: null,
    startedAt: '2026-09-13T10:00:00.000Z',
    finishedAt: null,
    done: 0,
    total: null,
    currentItem: '',
    folderId: null,
    added: 0,
    foldersChecked: 0,
    unreachable: [],
    detailsSkipped: null,
    raised: 0,
    problems: [],
    ...overrides,
  };
}

/** The same sync finished, over two folders, with nothing found by default. */
export function makeFinishedSync(
  overrides: Partial<CurrentSync> = {}
): CurrentSync {
  return makeCurrentSync({
    phase: 'finished',
    finishedAt: '2026-09-13T10:01:00.000Z',
    done: 12,
    total: 12,
    foldersChecked: 2,
    ...overrides,
  });
}
