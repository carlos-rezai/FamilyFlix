import { describe, expect, it } from 'vitest';

import { startSyncBody } from './startSyncBody';

/** 94, Library sync, Phase 12 (issue #924): what `POST /api/sync` takes. */
describe('startSyncBody', () => {
  it('reads a sync of the folders, and a spreadsheet by its path, trimmed', () => {
    expect(startSyncBody({ source: 'folders' })).toEqual({
      ok: true,
      value: { source: 'folders' },
    });
    expect(
      startSyncBody({ source: 'sheet', sheetPath: ' D:\\library.csv ' })
    ).toEqual({
      ok: true,
      value: { source: 'sheet', sheetPath: 'D:\\library.csv' },
    });
  });

  it.each([undefined, null, 'sheet', {}, { source: 'tmdb' }])(
    'refuses %j, naming nothing to read',
    (body) => {
      expect(startSyncBody(body)).toEqual({
        ok: false,
        error: 'Nothing to sync from was given.',
      });
    }
  );

  it.each([undefined, 7, '', '  '])('asks for a file over %j', (sheetPath) => {
    expect(startSyncBody({ source: 'sheet', sheetPath })).toEqual({
      ok: false,
      error: 'Choose a spreadsheet first.',
    });
  });
});
