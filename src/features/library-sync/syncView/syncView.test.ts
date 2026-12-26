import { describe, expect, it } from 'vitest';

import {
  makeCurrentSync,
  makeFinishedSync,
} from '@/test-support/makeCurrentSync/makeCurrentSync';
import { doneView, runningView } from './syncView';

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

describe('doneView', () => {
  it.each([
    [3, '3 need attention'],
    [1, '1 needs attention'],
  ])(
    'never says all is well over %i Problems and nothing added',
    (raised, headline) => {
      expect(doneView(makeFinishedSync({ raised }))).toMatchObject({
        headline,
        line: 'Checked 2 folders.',
      });
    }
  );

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
