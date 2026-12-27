import type { ImportProblemDetail } from '@/types';

/**
 * A **Problem** a sync found nothing to fill the **Movie form** from: no row,
 * no folder and no files, so a **Resolve** of it opens on an empty form. A
 * film's by default; `unplaced` opens the **Series Resolve**.
 */
export function bareProblem(
  kind: 'no-video' | 'unplaced' = 'no-video'
): ImportProblemDetail {
  return {
    id: 'bare',
    kind,
    title: '',
    reason: 'Nothing was found to fill the form from.',
    row: { title: '', genres: [] },
    candidates: [],
    files: {
      videos: [],
      subtitles: [],
    },
  };
}
