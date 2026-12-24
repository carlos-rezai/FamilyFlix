import { describe, it, expect } from 'vitest';

import { movieEntry } from '@/test-support/makeQueueEntry/makeQueueEntry';
import { queueEntryWord } from './queueEntryWord';

/**
 * 89, Playlists, the refactor (issue #860): the word for the entry a playlist
 * is on, one rule for the **Playlist page** and the **Continue card**.
 */
describe('queueEntryWord', () => {
  it('resumes an entry with a Resume position', () => {
    const entry = movieEntry('heat', 'Heat', { resumePositionSeconds: 600 });

    expect(queueEntryWord(entry)).toBe('Resume');
  });

  it('says an entry without one is up next', () => {
    expect(queueEntryWord(movieEntry('heat', 'Heat'))).toBe('Up next');
  });
});
