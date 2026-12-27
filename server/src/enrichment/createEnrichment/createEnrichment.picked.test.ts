// @vitest-environment node
//
// 85, Library tree, Phase 8 (issue #801): the `picked` **Enrichment scope**: a
// **Fetch details** over exactly the movies and series a **Pick** names, by
// their own ids, the films then the series, and nothing else in the library. A
// Pick naming a title the library does not hold is refused `no-title`, starting
// nothing, as a single-title Fetch details' is today. Composed over a real
// in-memory SQLite library, a real `Media` over a sandbox media root, and a
// fake TMDB client that knows no title, so every search answers empty: no test
// here goes online.

import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS, type EnrichField, type TitlePick } from '@/types';
import { createMedia } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import {
  fakeTmdb,
  reviewed,
  TMDB_KEY as KEY,
  type FakeTmdb,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { createEnrichment } from './createEnrichment';
import { framelessPlayback } from '../../test-support/framelessPlayback/framelessPlayback';
import { createLayoutFill } from '../../import-export/createLayoutFill/createLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';

const ALL_FIELDS: EnrichField[] = [...ENRICH_FIELDS];

/**
 * A library with a key and three films and two series, none of them known to
 * TMDB, and the domain over it.
 */
function world() {
  const storage = freshStorage();
  storage.setTmdbKey(KEY);
  const root = sandboxRoot('familyflix-enrich-picked-');
  const media = createMedia(root, unfittedArt());
  const client: FakeTmdb = fakeTmdb();
  const enrichment = createEnrichment({
    storage,
    client,
    media,
    playback: framelessPlayback(),
    layoutFill: createLayoutFill({
      storage,
      media,
      librarySheet: idleLibrarySheet(),
    }),
  });

  const film = (title: string, year: number) =>
    storage.addMovie({ title, year, videoPath: `${title}/film.mp4` }).id;
  const show = (title: string, year: number) =>
    storage.addSeries({ title, year, rating: 8 }).id;

  const ids = {
    heat: film('Heat', 1995),
    coco: film('Coco', 2017),
    heathers: film('Heathers', 1989),
    bluey: show('Bluey', 2018),
    dark: show('Dark', 2017),
  };

  return { storage, client, enrichment, ids };
}

type Enrichment = ReturnType<typeof world>['enrichment'];

function startPicked(enrichment: Enrichment, pick: TitlePick) {
  return enrichment.start({ scope: 'picked', ...pick, fields: ALL_FIELDS });
}

/** The titles searched, once each: an unmatched title climbs the Search ladder's two rungs. */
const filmsSearched = (client: FakeTmdb) =>
  [...new Set(client.searchMovie.mock.calls.map(([, title]) => title))].sort();

/** The titles searched, once each: an unmatched title climbs the Search ladder's two rungs. */
const showsSearched = (client: FakeTmdb) =>
  [...new Set(client.searchTv.mock.calls.map(([, title]) => title))].sort();

describe('createEnrichment: a picked Fetch details', () => {
  it('starts a run over the picked titles, its total their count', async () => {
    const { enrichment, ids } = world();

    const outcome = await startPicked(enrichment, {
      movieIds: [ids.heat, ids.heathers],
      seriesIds: [ids.bluey],
    });

    expect(outcome.kind).toBe('started');
    if (outcome.kind !== 'started') return;
    expect(outcome.run.scope).toBe('picked');
    expect(outcome.run.total).toBe(3);
  });

  it('searches exactly the picked films and series, nothing else', async () => {
    const { enrichment, client, ids } = world();

    await startPicked(enrichment, {
      movieIds: [ids.heat, ids.heathers],
      seriesIds: [ids.bluey],
    });
    const run = await reviewed(enrichment);

    expect(run.done).toBe(3);
    expect(filmsSearched(client)).toEqual(['Heat', 'Heathers']);
    expect(showsSearched(client)).toEqual(['Bluey']);
  });

  it('raises Decisions only for the picked titles', async () => {
    const { enrichment, ids } = world();

    await startPicked(enrichment, {
      movieIds: [ids.coco],
      seriesIds: [ids.dark],
    });
    const run = await reviewed(enrichment);

    expect(run.decisions.map((decision) => decision.title).sort()).toEqual([
      'Coco',
      'Dark',
    ]);
  });

  it('fetches a Pick of series alone, searching no film', async () => {
    const { enrichment, client, ids } = world();

    await startPicked(enrichment, {
      movieIds: [],
      seriesIds: [ids.bluey, ids.dark],
    });
    await reviewed(enrichment);

    expect(client.searchMovie).not.toHaveBeenCalled();
    expect(showsSearched(client)).toEqual(['Bluey', 'Dark']);
  });

  it('answers no-title for a picked film the library does not hold, starting nothing', async () => {
    const { enrichment, client, ids } = world();

    const outcome = await startPicked(enrichment, {
      movieIds: [ids.heat, 'no-such-movie'],
      seriesIds: [],
    });

    expect(outcome.kind).toBe('no-title');
    expect(enrichment.current()).toBeNull();
    expect(client.searchMovie).not.toHaveBeenCalled();
  });

  it('answers no-title for a picked series the library does not hold, too', async () => {
    const { enrichment, ids } = world();

    const outcome = await startPicked(enrichment, {
      movieIds: [ids.heat],
      seriesIds: ['no-such-series'],
    });

    expect(outcome.kind).toBe('no-title');
    expect(enrichment.current()).toBeNull();
  });
});
