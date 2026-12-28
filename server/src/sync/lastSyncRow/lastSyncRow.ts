import type {
  FiledProblems,
  ProblemSource,
} from '../../import-backup/createImporter/createImporter';
import type { CurrentSync, SyncProblem } from '@/types';
import { isMatchKind } from '@/utils/isMatchKind/isMatchKind';

/** The **Last sync**: the run, and what the importer needs to settle it. */
export interface KeptSync {
  run: CurrentSync;
  filed: FiledProblems;
}

/**
 * The shape written now. Raise it when what is kept changes so that an older
 * row would be misread: it is then dropped, as any unreadable one is.
 */
const SHAPE = 1;

type Fields = Record<string, unknown>;

const isFields = (value: unknown): value is Fields =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isText = (value: unknown): value is string => typeof value === 'string';

const isTexts = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every(isText);

const isCount = (value: unknown): value is number => typeof value === 'number';

const isProblem = (value: unknown): value is SyncProblem =>
  isFields(value) &&
  [value.id, value.kind, value.title, value.reason].every(isText);

/** An import's file; a sync has none, nor has a row written before it. */
const isSheet = (value: unknown): boolean =>
  isFields(value) && isText(value.path) && isCount(value.rows);

const isRun = (value: unknown): value is CurrentSync =>
  isFields(value) &&
  value.phase === 'finished' &&
  [value.id, value.source, value.startedAt, value.currentItem].every(isText) &&
  isText(value.finishedAt) &&
  !Number.isNaN(Date.parse(value.finishedAt)) &&
  [value.done, value.added, value.foldersChecked, value.raised].every(
    isCount
  ) &&
  (value.sheet === undefined || isSheet(value.sheet)) &&
  isTexts(value.unreachable) &&
  Array.isArray(value.problems) &&
  value.problems.every(isProblem);

/** A **Source folder** as filed: where it is and the videos it holds. */
const isScan = (value: unknown): boolean =>
  isFields(value) && isText(value.dir) && isTexts(value.videos);

const isSource = (value: unknown): value is ProblemSource =>
  isFields(value) &&
  (value.row === null || isFields(value.row)) &&
  (value.folder === null || isScan(value.folder)) &&
  Array.isArray(value.candidates) &&
  value.candidates.every(isScan);

/** An older version's row also names an **Import mode**, which nothing reads. */
const isFiled = (value: unknown): value is Omit<FiledProblems, 'problems'> =>
  isFields(value) &&
  (value.sheetRoot === null || isText(value.sheetRoot)) &&
  isFields(value.sources) &&
  Object.values(value.sources).every(isSource) &&
  isFields(value.differing) &&
  Object.values(value.differing).every(
    (held) => isFields(held) && isText(held.id) && isFields(held.proposed)
  );

/** What a record holds of the Problems still listed. */
const listedIn = <Held>(
  record: Record<string, Held>,
  { problems }: CurrentSync
): Record<string, Held> =>
  Object.fromEntries(
    problems.flatMap(({ id }): [string, Held][] =>
      id in record ? [[id, record[id]]] : []
    )
  );

/** The **Last sync** as its row's text, with nothing of a settled Problem. */
export function writeLastSync({ run, filed }: KeptSync): string {
  const { sheetRoot, sources, differing } = filed;
  return JSON.stringify({
    shape: SHAPE,
    run,
    filed: {
      sheetRoot,
      sources: listedIn(sources, run),
      differing: listedIn(differing, run),
    },
  });
}

/** The **Last sync** a row's text holds, or `null` for one not readable now. */
export function readLastSync(text: string): KeptSync | null {
  let kept: unknown;
  try {
    kept = JSON.parse(text);
  } catch {
    return null;
  }
  if (
    !isFields(kept) ||
    kept.shape !== SHAPE ||
    !isRun(kept.run) ||
    !isFiled(kept.filed)
  ) {
    return null;
  }
  const { run } = kept;
  const { sheetRoot, sources, differing } = kept.filed;
  return {
    run,
    filed: {
      sheetRoot,
      sources,
      differing,
      // TMDB's are the sync's own: the importer never filed them.
      problems: run.problems.filter(({ kind }) => !isMatchKind(kind)),
    },
  };
}
