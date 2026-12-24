import { describe, it, expect } from 'vitest';

import { playlistContinueView } from './playlistContinueView';
import { movieEntry } from '@/test-support/makeQueueEntry/makeQueueEntry';

/**
 * 89, Playlists, Phase 12 (issue #852): a started playlist as its Continue
 * card. Its words and its bar over a known runtime are checked in the row, by
 * `LibraryBody.continuePlaylists.test.tsx`.
 */
describe('playlistContinueView', () => {
  it.each([null, 0])(
    'adds nothing to the bar for a title in progress whose runtime is %s',
    (runtimeMinutes) => {
      const card = playlistContinueView({
        id: 'fri',
        name: 'Friday family night',
        collage: [],
        current: movieEntry('comet', 'Comet Season', {
          resumePositionSeconds: 3000,
          runtimeMinutes,
        }),
        position: 2,
        total: 4,
      });

      expect(card.progress).toBe(25);
      expect(card.resumeLabel).toBe('2 of 4 · Resume Comet Season');
    }
  );
});
