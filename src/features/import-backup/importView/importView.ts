import { PROBLEM_KINDS, type ImportProblem, type ProblemKind } from '@/types';

/** One **Review group**: the Problems sharing a title, and the kinds they hold. */
export interface ReviewGroup<P extends ImportProblem = ImportProblem> {
  title: string;
  /** In the run's order. */
  problems: P[];
  /** Each kind held, once, in the glossary's order — the header's dots. */
  kinds: ProblemKind[];
}

/**
 * The soft kinds: what the library can live with. Not `several`, soft as it
 * is: the prototype lists a match to pick before the titles with none.
 */
const SOFT_KINDS: ReadonlySet<ProblemKind> = new Set([
  'none',
  'missing-meta',
  'differs',
  'missing',
]);

/**
 * The **Review groups**: the Problems the Kind filter lets through — every one
 * under `'all'`, else that kind's alone — grouped by `title` exactly as
 * spelled. Groups holding a hard kind first, at their first row's place in the
 * run; groups of soft kinds only after them, in the same order.
 */
export function reviewGroups<P extends ImportProblem>(
  problems: readonly P[],
  filter: ProblemKind | 'all'
): ReviewGroup<P>[] {
  const byTitle = new Map<string, P[]>();
  for (const problem of problems) {
    if (filter !== 'all' && problem.kind !== filter) continue;
    const rows = byTitle.get(problem.title);
    if (rows) rows.push(problem);
    else byTitle.set(problem.title, [problem]);
  }

  const groups = Array.from(byTitle, ([title, rows]): ReviewGroup<P> => {
    const held = new Set(rows.map((p) => p.kind));
    return {
      title,
      problems: rows,
      kinds: PROBLEM_KINDS.filter((kind) => held.has(kind)),
    };
  });
  const isHard = (group: ReviewGroup<P>) =>
    group.kinds.some((kind) => !SOFT_KINDS.has(kind));

  return [
    ...groups.filter(isHard),
    ...groups.filter((group) => !isHard(group)),
  ];
}

/** Each kind's word on its **Kind filter** pill. */
export const PROBLEM_KIND_LABELS: Readonly<Record<ProblemKind, string>> = {
  'no-folder': 'No folder',
  ambiguous: 'Ambiguous',
  'no-video': 'No video',
  'no-row': 'Not in sheet',
  failed: 'Failed',
  unplaced: 'Unplaced',
  'off-layout': 'Off layout',
  loose: 'Loose video',
  several: 'Several matches',
  none: 'No match',
  'missing-meta': 'Missing details',
  differs: 'Differs',
  missing: 'Missing',
};
