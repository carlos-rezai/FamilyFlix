// @vitest-environment node
//
// 85 — Library tree, Phase 9: "Export a Pick" (issue #802).
//
// `POST /api/export`'s body may name a **Pick**: `pick`, a `TitlePick` of
// `movieIds` and `seriesIds`, split by table, together naming at least one
// title. Absent, the Export is the whole library as today. Whether the
// library holds the ids is the route's to say.

import { describe, expect, it } from 'vitest';

import type { StartExport } from '@/types';
import { exportBody } from './exportBody';

const BODY: StartExport = {
  format: 'csv',
  destination: 'E:\\Movies',
  name: 'familyflix-collection_08-10-2026',
  images: false,
  subtitles: false,
};

const PICKED: StartExport = {
  ...BODY,
  pick: { movieIds: ['m1', 'm2'], seriesIds: ['s1'] },
};

describe('exportBody: an Export of a Pick', () => {
  it('reads an export with its Pick', () => {
    expect(exportBody(PICKED)).toEqual({ ok: true, value: PICKED });
  });

  it('reads a Pick of movies alone', () => {
    const body = { ...BODY, pick: { movieIds: ['m1'], seriesIds: [] } };

    expect(exportBody(body)).toEqual({ ok: true, value: body });
  });

  it('reads a Pick of series alone', () => {
    const body = { ...BODY, pick: { movieIds: [], seriesIds: ['s1'] } };

    expect(exportBody(body)).toEqual({ ok: true, value: body });
  });

  it('carries nothing of the Pick beyond its two lists', () => {
    const read = exportBody({
      ...BODY,
      pick: { movieIds: ['m1'], seriesIds: [], extra: 1 },
    });

    expect(read).toEqual({
      ok: true,
      value: { ...BODY, pick: { movieIds: ['m1'], seriesIds: [] } },
    });
  });

  it.each([
    [
      'a Pick that is not an object',
      'm1',
      'A pick names its movies and series',
    ],
    ['a null Pick', null, 'A pick names its movies and series'],
    [
      'a Pick with no series list',
      { movieIds: ['m1'] },
      'A pick names its movies and series',
    ],
    [
      'a Pick whose movies are not a list',
      { movieIds: 'm1', seriesIds: [] },
      'A pick names its movies and series',
    ],
    [
      'a Pick with an empty id',
      { movieIds: ['m1'], seriesIds: [''] },
      'A pick names its movies and series',
    ],
    [
      'a Pick over nothing',
      { movieIds: [], seriesIds: [] },
      'A pick names a title',
    ],
  ])('refuses %s', (_name, pick, error) => {
    expect(exportBody({ ...BODY, pick })).toEqual({ ok: false, error });
  });
});
