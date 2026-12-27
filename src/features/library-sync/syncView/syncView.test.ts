import { describe, expect, it } from 'vitest';

import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { cardProgress, doneView, runningView } from './syncView';

const NOW = new Date('2026-09-13T10:00:14.000Z');

describe('runningView', () => {
  it('has no count and an empty bar until the videos are counted', () => {
    expect(runningView(makeCurrentSync(), NOW)).toEqual({
      statLine: null,
      percent: 0,
      elapsed: 'Elapsed 0:14',
    });
  });

  it('counts none of none as an empty bar', () => {
    expect(runningView(makeCurrentSync({ total: 0 }), NOW)).toMatchObject({
      statLine: 'Checked 0 of 0 videos',
      percent: 0,
    });
  });
});

// Phase 12 (issue #924): an Import from spreadsheet counts its own things.
describe('cardProgress', () => {
  it('counts an import’s rows, then its titles, with no word of details', () => {
    const run = makeCurrentSync({ source: 'sheet', done: 310, total: 1240 });

    expect(cardProgress(run)).toEqual({
      line: 'Read 310 of 1,240 rows',
      percent: 25,
    });
    expect(cardProgress({ ...run, phase: 'second' }).line).toBe(
      'Added 310 of 1,240 titles'
    );
  });
});

describe('doneView', () => {
  it('never says all is well when no folder could be reached', () => {
    expect(
      doneView(makeFinishedSync({ foldersChecked: 0, unreachable: ['F:\\'] }))
    ).toEqual({
      headline: 'Nothing could be checked',
      line: 'Checked 0 folders.',
      note: 'F:\\ couldn’t be reached, so it was skipped.',
      offersLibrary: false,
    });
  });
});
