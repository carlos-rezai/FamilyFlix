import { describe, expect, it } from 'vitest';

import { makeFinishedSync } from '@/test-support/makeCurrentSync/makeCurrentSync';
import { attentionLabel, syncHeadline } from './syncHeadline';

describe('syncHeadline', () => {
  it.each([
    [{ added: 1204, raised: 2 }, '1,204 titles added'],
    [{ added: 1 }, '1 title added'],
    [{ added: 0, raised: 3 }, '3 need attention'],
    [{ added: 0, raised: 1 }, '1 needs attention'],
    [{ added: 0 }, 'Everything is up to date'],
    [
      { foldersChecked: 0, unreachable: ['F:\\Kids'] },
      'Nothing could be checked',
    ],
    [{ unreachable: ['F:\\Kids'] }, 'Everything is up to date'],
  ])('says what %j came to', (run, headline) => {
    expect(syncHeadline(makeFinishedSync(run))).toBe(headline);
  });
});

describe('attentionLabel', () => {
  it('spells one and many', () => {
    expect(attentionLabel(1)).toBe('1 needs attention');
    expect(attentionLabel(3)).toBe('3 need attention');
  });
});
