// @vitest-environment node
//
// 78, Reset round trip, Phase 5 (issue #740): In progress comes back.
//
// The **Sheet reader** reads a Status cell of `In progress` (case folded) as
// `inProgress: true` beside `watched`, which it leaves false: the importer
// carries it as the **Sheet resume point**. `Watched` and `Unwatched` read
// as they always did, neither In progress.

import { describe, expect, it } from 'vitest';

import { readSheet } from './readSheet';

/** One row under a header, read as a CSV file would be. */
const oneRow = (header: string, row: string) =>
  readSheet(Buffer.from(`${header}\n${row}\n`, 'utf8'), 'library.csv');

describe('readSheet — the Sheet resume point', () => {
  it.each(['In progress', 'in progress', 'IN PROGRESS'])(
    'reads “%s” as In progress and not watched',
    async (cell) => {
      const rows = await oneRow('Title,Status', `Die Hard,${cell}`);

      expect(rows[0]).toMatchObject({ inProgress: true, watched: false });
    }
  );

  it('reads Watched as watched and not In progress', async () => {
    const rows = await oneRow('Title,Status', 'Die Hard,Watched');

    expect(rows[0]).toMatchObject({ inProgress: false, watched: true });
  });

  it('reads Unwatched as neither watched nor In progress', async () => {
    const rows = await oneRow('Title,Status', 'Die Hard,Unwatched');

    expect(rows[0]).toMatchObject({ inProgress: false, watched: false });
  });

  it('reads an Episode row’s In progress the same', async () => {
    const rows = await readSheet(
      Buffer.from(
        'Type,Title,Season,Episode,Status\nEpisode,Tidewater,1,1,In progress\n',
        'utf8'
      ),
      'library.csv'
    );

    expect(rows[0]).toMatchObject({
      type: 'Episode',
      inProgress: true,
      watched: false,
    });
  });
});
