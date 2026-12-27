import { describe, expect, it } from 'vitest';

import { PROBLEM_KIND_LABELS, reviewGroups } from './importView';
import { PROBLEM_KINDS, type ImportProblem, type ProblemKind } from '@/types';
import { kindFilter } from '@/utils';

/**
 * 42 — Review at scale (issue #358): the **Review groups**.
 *
 * `reviewGroups(problems, filter)`: the Problems the **Kind filter** lets
 * through — every one under `'all'`, else that kind's alone — grouped by
 * `title`. Groups holding a hard kind come first, in the run's order (a
 * group's place is its first row's); groups of only the soft kinds,
 * `missing-meta` and `differs`, after them. A group's rows keep the run's
 * order, and its `kinds` are the kinds it holds once each, in the glossary's
 * order — what its header's dots draw. Grouping is the client's: the snapshot
 * is untouched.
 */

const problem = (
  id: string,
  title: string,
  kind: ProblemKind
): ImportProblem => ({ id, title, kind, reason: `${kind} reason` });

const shape = (groups: ReturnType<typeof reviewGroups>) =>
  groups.map((group) => ({
    title: group.title,
    ids: group.problems.map((p) => p.id),
    kinds: group.kinds,
  }));

describe('reviewGroups — grouping', () => {
  it('draws nothing for no Problems', () => {
    expect(reviewGroups([], 'all')).toEqual([]);
  });

  it('gives a title with one Problem a group of one', () => {
    expect(
      shape(reviewGroups([problem('p1', 'Heat', 'no-folder')], 'all'))
    ).toEqual([{ title: 'Heat', ids: ['p1'], kinds: ['no-folder'] }]);
  });

  it('gathers the Problems sharing a title into one group, in the run’s order', () => {
    const problems = [
      problem('p1', 'The Night Ferry', 'failed'),
      problem('p2', 'Heat', 'no-folder'),
      problem('p3', 'The Night Ferry', 'unplaced'),
      problem('p4', 'The Night Ferry', 'failed'),
    ];

    expect(shape(reviewGroups(problems, 'all'))).toEqual([
      {
        title: 'The Night Ferry',
        ids: ['p1', 'p3', 'p4'],
        kinds: ['failed', 'unplaced'],
      },
      { title: 'Heat', ids: ['p2'], kinds: ['no-folder'] },
    ]);
  });

  it('lists a group’s kinds once each, in the glossary’s order', () => {
    const problems = [
      problem('p1', 'Heat', 'differs'),
      problem('p2', 'Heat', 'no-row'),
      problem('p3', 'Heat', 'missing-meta'),
      problem('p4', 'Heat', 'no-folder'),
      problem('p5', 'Heat', 'no-row'),
    ];

    expect(reviewGroups(problems, 'all')[0].kinds).toEqual([
      'no-folder',
      'no-row',
      'missing-meta',
      'differs',
    ]);
  });

  it('tells titles apart exactly as spelled', () => {
    const problems = [
      problem('p1', 'Heat', 'no-folder'),
      problem('p2', 'Heat (1995)', 'no-folder'),
    ];

    expect(reviewGroups(problems, 'all').map((g) => g.title)).toEqual([
      'Heat',
      'Heat (1995)',
    ]);
  });

  it('leaves the Problems it is handed as they were', () => {
    const problems = [
      problem('p1', 'Amélie', 'differs'),
      problem('p2', 'Heat', 'no-folder'),
    ];
    const before = structuredClone(problems);

    reviewGroups(problems, 'all');

    expect(problems).toEqual(before);
  });
});

describe('reviewGroups — hard before soft', () => {
  it('puts the groups holding a hard kind first, in the run’s order, and soft-only groups after', () => {
    const problems = [
      problem('s1', 'Amélie', 'differs'),
      problem('h1', 'Heat', 'no-folder'),
      problem('s2', 'Ronin', 'missing-meta'),
      problem('h2', 'Sundial', 'failed'),
      problem('s3', 'Amélie', 'missing-meta'),
    ];

    expect(reviewGroups(problems, 'all').map((g) => g.title)).toEqual([
      'Heat',
      'Sundial',
      'Amélie',
      'Ronin',
    ]);
  });

  it('counts a group with one hard row among soft ones as hard, at its first row’s place', () => {
    const problems = [
      problem('p1', 'Ironwood', 'missing-meta'),
      problem('p2', 'Heat', 'no-row'),
      problem('p3', 'Ironwood', 'no-video'),
    ];

    expect(shape(reviewGroups(problems, 'all'))).toEqual([
      {
        title: 'Ironwood',
        ids: ['p1', 'p3'],
        kinds: ['no-video', 'missing-meta'],
      },
      { title: 'Heat', ids: ['p2'], kinds: ['no-row'] },
    ]);
  });

  it('reads every kind but missing-meta and differs as hard', () => {
    const hard: ProblemKind[] = [
      'no-folder',
      'ambiguous',
      'no-video',
      'no-row',
      'failed',
      'unplaced',
    ];
    for (const kind of hard) {
      const problems = [
        problem('s', 'Soft', 'differs'),
        problem('h', 'Hard', kind),
      ];
      expect(reviewGroups(problems, 'all').map((g) => g.title)).toEqual([
        'Hard',
        'Soft',
      ]);
    }
  });
});

/**
 * 66 — Missing videos, Phase 1 (issue #634): `missing` is the last soft kind,
 * labelled _Missing_, and groups with its title's other Problems.
 */
describe('reviewGroups — a missing row', () => {
  it('groups it with its title’s other Problems, its kind last', () => {
    const problems = [
      problem('p1', 'Die Hard', 'no-video'),
      problem('p2', 'Heat', 'no-row'),
      problem('p3', 'Die Hard', 'missing'),
    ];

    expect(shape(reviewGroups(problems, 'all'))).toEqual([
      { title: 'Die Hard', ids: ['p1', 'p3'], kinds: ['no-video', 'missing'] },
      { title: 'Heat', ids: ['p2'], kinds: ['no-row'] },
    ]);
  });

  it('reads missing as soft: a missing-only group comes after the hard ones', () => {
    const problems = [
      problem('s', 'Die Hard', 'missing'),
      problem('h', 'Heat', 'no-folder'),
    ];

    expect(shape(reviewGroups(problems, 'all'))).toEqual([
      { title: 'Heat', ids: ['h'], kinds: ['no-folder'] },
      { title: 'Die Hard', ids: ['s'], kinds: ['missing'] },
    ]);
  });

  it('labels the kind Missing', () => {
    expect(PROBLEM_KIND_LABELS.missing).toBe('Missing');
  });
});

/**
 * 66 — Missing videos, Phase 4 (issue #638): `off-layout` is a hard kind,
 * placed with the hard kinds, labelled _Off layout_: an **Off-layout folder**
 * groups before every soft group.
 */
describe('reviewGroups — an off-layout row', () => {
  it('reads off-layout as hard: its group comes before the soft ones', () => {
    const problems = [
      problem('s', 'Die Hard', 'missing'),
      problem('d', 'Amélie', 'differs'),
      problem('h', 'Heat', 'off-layout'),
    ];

    expect(shape(reviewGroups(problems, 'all'))).toEqual([
      { title: 'Heat', ids: ['h'], kinds: ['off-layout'] },
      { title: 'Die Hard', ids: ['s'], kinds: ['missing'] },
      { title: 'Amélie', ids: ['d'], kinds: ['differs'] },
    ]);
  });

  it('places off-layout among the hard kinds, before every soft kind', () => {
    const at = PROBLEM_KINDS.indexOf('off-layout');

    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(PROBLEM_KINDS.indexOf('missing-meta'));
  });

  it('labels the kind Off layout', () => {
    expect(PROBLEM_KIND_LABELS['off-layout']).toBe('Off layout');
  });
});

describe('reviewGroups — the filter', () => {
  const problems = [
    problem('p1', 'The Night Ferry', 'failed'),
    problem('p2', 'Heat', 'no-row'),
    problem('p3', 'The Night Ferry', 'no-row'),
    problem('p4', 'Amélie', 'differs'),
    problem('p5', 'The Night Ferry', 'no-row'),
  ];

  it('lets every Problem through under all', () => {
    expect(
      reviewGroups(problems, 'all').flatMap((g) => g.problems.map((p) => p.id))
    ).toEqual(['p1', 'p3', 'p5', 'p2', 'p4']);
  });

  it('keeps only the chosen kind, and groups what is left', () => {
    expect(shape(reviewGroups(problems, 'no-row'))).toEqual([
      { title: 'Heat', ids: ['p2'], kinds: ['no-row'] },
      { title: 'The Night Ferry', ids: ['p3', 'p5'], kinds: ['no-row'] },
    ]);
  });

  it('draws a title holding none of the chosen kind not at all', () => {
    expect(reviewGroups(problems, 'differs').map((g) => g.title)).toEqual([
      'Amélie',
    ]);
  });

  it('draws nothing for a kind no Problem holds', () => {
    expect(reviewGroups(problems, 'ambiguous')).toEqual([]);
  });
});

// 42 — Review at scale refactor (issue #366): the Kind filter graduated to
// `utils/kindFilter`; the Import review keeps its own words and order.
describe('the Import review’s Kind filter — its words and order', () => {
  it('words each kind as the prototype does, in the glossary’s order', () => {
    const problems = [...PROBLEM_KINDS].reverse().map((kind) => ({ kind }));

    expect(
      kindFilter(problems, PROBLEM_KINDS, PROBLEM_KIND_LABELS, 'all').options
    ).toEqual([
      { value: 'all', label: 'All 13' },
      { value: 'no-folder', label: 'No folder 1' },
      { value: 'ambiguous', label: 'Ambiguous 1' },
      { value: 'no-video', label: 'No video 1' },
      { value: 'no-row', label: 'Not in sheet 1' },
      { value: 'failed', label: 'Failed 1' },
      { value: 'unplaced', label: 'Unplaced 1' },
      { value: 'off-layout', label: 'Off layout 1' },
      { value: 'loose', label: 'Loose video 1' },
      { value: 'several', label: 'Several matches 1' },
      { value: 'none', label: 'No match 1' },
      { value: 'missing-meta', label: 'Missing details 1' },
      { value: 'differs', label: 'Differs 1' },
      { value: 'missing', label: 'Missing 1' },
    ]);
  });
});
