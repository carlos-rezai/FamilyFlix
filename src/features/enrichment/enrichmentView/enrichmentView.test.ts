import { describe, expect, it } from 'vitest';

import {
  DECISION_KINDS,
  DECISION_KIND_LABELS,
  enrichmentEstimate,
  enrichmentView,
  finishLabel,
  layoutLine,
  letGoLine,
  singleScopeLabel,
  scopeDescription,
  writtenSummary,
} from './enrichmentView';
import type { Decision, EnrichmentRun, EnrichmentSummary } from '@/types';
import { kindFilter } from '@/utils';
import { makeEnrichmentRun } from '@/test-support/makeEnrichmentRun/makeEnrichmentRun';

/**
 * 23 — Enrichment, Phase 3: "the whole library" (issue #205).
 *
 * The **Running step**'s pure view, `importView`'s precedent: a snapshot and
 * the time now, in; what the running card prints, out. The snapshot carries
 * `startedAt`, `done` and `total` and nothing derived, so this is the one
 * place elapsed, percent and the ETA are worked out — the way the prototype's
 * container works them out (`FamilyFlix.dc.html`, `enrichModel`).
 *
 * Copy is the prototype's verbatim: "Fetching from TMDB…"; "N of M looked up"
 * with `toLocaleString()`'s separators; "Elapsed m:ss"; and "About m:ss left"
 * once more than two are done — the pace so far over what is left — and not
 * before, nor once nothing is left. The bar is determinate: the count is
 * known up front.
 */

const STARTED = '2026-09-26T10:00:00.000Z';

const secondsIn = (seconds: number): Date =>
  new Date(Date.parse(STARTED) + seconds * 1000);

function running(done: number, total: number): EnrichmentRun {
  return {
    id: 'run-1',
    phase: 'running',
    scope: 'all',
    startedAt: STARTED,
    total,
    done,
    enriched: done,
    currentItem: 'The Lantern Keeper',
    log: [],
    decisions: [],
    written: { sheet: false, posters: false },
  };
}

describe('enrichmentView — the headline and the stat line', () => {
  it('says it is fetching from TMDB', () => {
    expect(enrichmentView(running(3, 30), secondsIn(1)).headline).toBe(
      'Fetching from TMDB…'
    );
  });

  it('counts what has been looked up against the total', () => {
    expect(enrichmentView(running(3, 30), secondsIn(1)).statLine).toBe(
      '3 of 30 looked up'
    );
  });

  it('puts in the thousands separators', () => {
    expect(enrichmentView(running(1204, 2310), secondsIn(1)).statLine).toBe(
      '1,204 of 2,310 looked up'
    );
  });
});

describe('enrichmentView — the determinate bar', () => {
  it.each([
    [0, 30, 0],
    [3, 30, 10],
    [1, 3, 33],
    [2, 3, 67],
    [30, 30, 100],
  ])('%i of %i is %i percent', (done, total, percent) => {
    expect(enrichmentView(running(done, total), secondsIn(1)).percent).toBe(
      percent
    );
  });

  it('is nought for a run over nothing', () => {
    expect(enrichmentView(running(0, 0), secondsIn(1)).percent).toBe(0);
  });
});

describe('enrichmentView — elapsed', () => {
  it.each([
    [0, 'Elapsed 0:00'],
    [9, 'Elapsed 0:09'],
    [75, 'Elapsed 1:15'],
    [3600, 'Elapsed 60:00'],
  ])('%i seconds in reads %s', (seconds, label) => {
    expect(enrichmentView(running(1, 30), secondsIn(seconds)).elapsed).toBe(
      label
    );
  });

  it('never reads negative against a clock behind the start', () => {
    expect(enrichmentView(running(0, 30), secondsIn(-5)).elapsed).toBe(
      'Elapsed 0:00'
    );
  });
});

describe('enrichmentView — the ETA', () => {
  it('forecasts the pace so far over what is left', () => {
    // 3 done in 6s is 2s a title; 27 left is 54s.
    expect(enrichmentView(running(3, 30), secondsIn(6)).eta).toBe(
      'About 0:54 left'
    );
  });

  it('forecasts past a minute in m:ss', () => {
    // 10 done in 20s is 2s a title; 90 left is 180s.
    expect(enrichmentView(running(10, 100), secondsIn(20)).eta).toBe(
      'About 3:00 left'
    );
  });

  it.each([0, 1, 2])('has nothing to say with only %i done', (done) => {
    expect(enrichmentView(running(done, 30), secondsIn(6)).eta).toBeNull();
  });

  it('has nothing to say once nothing is left', () => {
    expect(enrichmentView(running(30, 30), secondsIn(60)).eta).toBeNull();
  });
});

/**
 * 23 — Enrichment, Phase 3: "setup's readiness" (issue #206).
 *
 * The estimate beside Start, from the summary and the scope chosen — the
 * prototype's `estimateLabel`, three faces: offline first, _Waiting for a
 * connection_; then with no key, _A key is needed before this can run_; and
 * otherwise `About {⌈n × 0.4⌉}s for N titles`, where N is the scope's count —
 * the titles with a **Sync gap** for _Only what's missing_ (issue #356; once
 * the titles without **Full details**), every title for _Everything_, one for
 * _Just this movie_.
 */

const READY: EnrichmentSummary = {
  total: 30,
  complete: 18,
  gaps: 15,
  lastSyncedAt: null,
  keySet: true,
  online: true,
  libraryFolders: [],
};

describe('enrichmentEstimate — ready to run', () => {
  it('estimates Everything over every title', () => {
    expect(enrichmentEstimate(READY, 'all')).toBe('About 12s for 30 titles');
  });

  it('estimates Only what’s missing over the titles with a Sync gap', () => {
    expect(enrichmentEstimate(READY, 'missing')).toBe('About 6s for 15 titles');
  });

  it('estimates Just this movie as one title, in the singular', () => {
    expect(enrichmentEstimate(READY, 'single')).toBe('About 1s for 1 title');
  });
});

describe('enrichmentEstimate — not ready', () => {
  it('waits for a connection when TMDB did not answer', () => {
    expect(enrichmentEstimate({ ...READY, online: false }, 'all')).toBe(
      'Waiting for a connection'
    );
  });

  it('asks for a key when none is set', () => {
    expect(enrichmentEstimate({ ...READY, keySet: false }, 'all')).toBe(
      'A key is needed before this can run'
    );
  });

  it('waits for a connection first when there is neither', () => {
    expect(
      enrichmentEstimate({ ...READY, online: false, keySet: false }, 'missing')
    ).toBe('Waiting for a connection');
  });
});

describe('scopeDescription — the library scope cards’ lines', () => {
  it('counts the titles with a Sync gap for Only what’s missing — the titles the run will sync', () => {
    expect(scopeDescription(READY, 'missing')).toBe(
      '15 titles have no synopsis or artwork'
    );
  });

  it('counts every title for Everything', () => {
    expect(scopeDescription(READY, 'all')).toBe(
      '30 titles, re-checking ones already filled in'
    );
  });

  it('reads an empty library as none of either', () => {
    const empty = { ...READY, total: 0, complete: 0, gaps: 0 };

    expect(scopeDescription(empty, 'missing')).toBe(
      '0 titles have no synopsis or artwork'
    );
    expect(scopeDescription(empty, 'all')).toBe(
      '0 titles, re-checking ones already filled in'
    );
  });
});

describe('layoutLine: Your library folders’ line', () => {
  it('stands in the prototype’s path for no Library folder', () => {
    expect(layoutLine([])).toBe('E:\\Movies\\<title folder>\\Images');
  });

  it('names the one Library folder’s own Images path', () => {
    expect(layoutLine(['D:\\Films'])).toBe('D:\\Films\\<title folder>\\Images');
  });

  it('words the line for several Library folders', () => {
    expect(layoutLine(['D:\\Films', 'E:\\Series'])).toBe(
      '<title folder>\\Images in each library folder'
    );
  });
});

describe('writtenSummary — All done’s line', () => {
  it('names your library alone when neither target was written', () => {
    expect(writtenSummary({ sheet: false, posters: false })).toBe(
      'Saved to your library.'
    );
  });

  it('adds the sheet when it landed', () => {
    expect(writtenSummary({ sheet: true, posters: false })).toBe(
      'Saved to your library, the sheet in your collection root.'
    );
  });

  it('adds the posters when they landed', () => {
    expect(writtenSummary({ sheet: false, posters: true })).toBe(
      'Saved to your library, a poster.jpg in each movie folder.'
    );
  });

  it('names all three when both landed, the sheet first', () => {
    expect(writtenSummary({ sheet: true, posters: true })).toBe(
      'Saved to your library, the sheet in your collection root, a poster.jpg in each movie folder.'
    );
  });
});

/**
 * 33 — Single-title Sync (issue #286): the **let-go line**. The **Waiting
 * run** a film's setup would let go of on Start, worded by whose it is — the
 * library's (`missing` / `all`) or another film's (`single`) — and nothing at
 * all while there is no Waiting run or it has no Decisions left.
 */
describe('letGoLine', () => {
  const DECISION: Decision = {
    id: 'd1',
    kind: 'missing',
    title: 'Sundial',
    reason: 'Nothing on TMDB matched this title.',
    path: null,
    query: 'Sundial',
  };

  it.each(['missing', 'all'] as const)(
    'names the library sync for a %s run with Decisions',
    (scope) => {
      const waiting = makeEnrichmentRun({
        phase: 'review',
        scope,
        decisions: [DECISION],
      });

      expect(letGoLine(waiting)).toBe(
        'Starting lets go of the library sync waiting for review.'
      );
    }
  );

  it("names another movie's sync for a single run with Decisions", () => {
    const waiting = makeEnrichmentRun({
      phase: 'review',
      scope: 'single',
      movieId: 'movie-9',
      decisions: [DECISION],
    });

    expect(letGoLine(waiting)).toBe(
      "Starting lets go of another movie's sync waiting for review."
    );
  });

  it('is null for a Waiting run with no Decisions', () => {
    const waiting = makeEnrichmentRun({ phase: 'review', decisions: [] });

    expect(letGoLine(waiting)).toBeNull();
  });

  it('is null with no Waiting run', () => {
    expect(letGoLine(null)).toBeNull();
  });
});

/**
 * 38 — Title editing (issue #305): the Let-go line worded for another title's
 * sync — a film's reads _movie's_, a series' reads _series'_.
 */
describe('letGoLine — another title’s sync', () => {
  const DECISION: Decision = {
    id: 'd1',
    kind: 'missing',
    title: 'Sundial',
    reason: 'Nothing on TMDB matched this title.',
    path: null,
    query: 'Sundial',
  };

  it('names another series’ sync for a single series run with Decisions', () => {
    const waiting = makeEnrichmentRun({
      phase: 'review',
      scope: 'single',
      seriesId: 's9',
      decisions: [DECISION],
    });

    expect(letGoLine(waiting)).toBe(
      "Starting lets go of another series' sync waiting for review."
    );
  });

  it('still names another movie’s sync for a single film run', () => {
    const waiting = makeEnrichmentRun({
      phase: 'review',
      scope: 'single',
      movieId: 'm9',
      decisions: [DECISION],
    });

    expect(letGoLine(waiting)).toBe(
      "Starting lets go of another movie's sync waiting for review."
    );
  });
});

describe('singleScopeLabel — the one title’s scope card', () => {
  it('names a film', () => {
    expect(singleScopeLabel('movie')).toBe('Just this movie');
  });

  it('names a series', () => {
    expect(singleScopeLabel('series')).toBe('Just this series');
  });
});

describe('finishLabel — review’s Finish', () => {
  it('goes back to the movie the flow was opened for', () => {
    expect(finishLabel({ kind: 'movie', id: 'm1' })).toBe('Back to the movie');
  });

  it('goes back to the series the flow was opened for', () => {
    expect(finishLabel({ kind: 'series', id: 's1' })).toBe(
      'Back to the series'
    );
  });

  it('is Done for a library Sync', () => {
    expect(finishLabel(null)).toBe('Done');
  });
});

// 85 — Library tree, Phase 5 (issue #798): a one-title Sync opened from
// Manage library (`from: 'manage'`) returns to the tree, not to the title.
describe('finishLabel — a Sync opened from Manage library', () => {
  it('reads Back to Manage library for a movie', () => {
    expect(finishLabel({ kind: 'movie', id: 'm1' }, 'manage')).toBe(
      'Back to Manage library'
    );
  });

  it('reads Back to Manage library for a series', () => {
    expect(finishLabel({ kind: 'series', id: 's1' }, 'manage')).toBe(
      'Back to Manage library'
    );
  });

  it('still goes back to the title with no from', () => {
    expect(finishLabel({ kind: 'movie', id: 'm1' }, undefined)).toBe(
      'Back to the movie'
    );
  });
});

// 42 — Review at scale refactor (issue #366): the Kind filter graduated to
// `utils/kindFilter`; the Sync review keeps its own words and order.
describe('the Sync review’s Kind filter — its words and order', () => {
  it('words each kind as the prototype does, in the glossary’s order', () => {
    const decisions = [...DECISION_KINDS].reverse().map((kind) => ({ kind }));

    expect(
      kindFilter(decisions, DECISION_KINDS, DECISION_KIND_LABELS, 'all').options
    ).toEqual([
      { value: 'all', label: 'All 3' },
      { value: 'ambiguous', label: 'Ambiguous 1' },
      { value: 'missing', label: 'Missing 1' },
      { value: 'conflict', label: 'Conflict 1' },
    ]);
  });
});
