import type { ProblemSource } from '../../import-export/createImporter/createImporter';
import type { LibraryStorage } from '../../library';
import { writeLastSync } from '../../sync/lastSyncRow/lastSyncRow';
import type { CurrentSync, ImportProblem } from '@/types';

const NO_SOURCE: ProblemSource = { row: null, folder: null, candidates: [] };

/** One **Resolve** settles one Problem, and a test may save a few titles. */
const FILED = 8;

/**
 * Keeps a **Last sync** in `storage` that ended with Problems a **Resolve**
 * settles: a film's `no-video` ones, or a show's `unplaced` ones. Called
 * before `createSync`, which reads the row as it is made. It is for a suite
 * about what the form's body stores; one about a real run's Problems syncs.
 */
export function filedToResolve(
  storage: Pick<LibraryStorage, 'keepLastSync'>,
  kind: 'no-video' | 'unplaced'
): void {
  const problems: ImportProblem[] = Array.from(
    { length: FILED },
    (_, index) => ({
      id: `${kind}-${index + 1}`,
      kind,
      title: `Unsettled ${index + 1}`,
      reason: 'Two videos in one folder.',
    })
  );
  const run: CurrentSync = {
    id: 'filed',
    source: 'folders',
    phase: 'finished',
    cancelledIn: null,
    startedAt: '2026-12-01T10:00:00.000Z',
    finishedAt: '2026-12-01T10:01:00.000Z',
    done: 0,
    total: 0,
    currentItem: '',
    folderId: null,
    added: 0,
    foldersChecked: 1,
    unreachable: [],
    detailsSkipped: null,
    raised: FILED,
    problems,
  };
  storage.keepLastSync(
    writeLastSync({
      run,
      filed: {
        sheetRoot: null,
        problems,
        sources: Object.fromEntries(problems.map(({ id }) => [id, NO_SOURCE])),
        differing: {},
      },
    })
  );
}

/** _Save & continue_ on the first Problem still listed: `body`, multipart. */
export async function postResolve(
  baseUrl: string,
  body: FormData
): Promise<Response> {
  const last = await fetch(`${baseUrl}/api/sync/last`);
  const [problem] = ((await last.json()) as CurrentSync).problems;
  return fetch(`${baseUrl}/api/sync/problems/${problem.id}/resolve`, {
    method: 'POST',
    body,
  });
}
