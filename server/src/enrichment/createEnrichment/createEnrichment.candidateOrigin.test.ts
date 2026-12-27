// @vitest-environment node
//
// 84, End-to-end tests, Phase 2 (issue #786): a **Decision**'s **Candidate**
// thumbnails follow the client's **TMDB origin**: `<origin>/t/p/w185`, in a
// Fetch details and in a search typed in the review. On TMDB's own origin,
// which the fake answers, they stay on its image host, as
// `createEnrichment.decisions.test.ts` already proves. Composed as that suite
// is: a real in-memory library, a real `Media` over a sandbox, and the fake
// TMDB client, here carrying the origin a real one is built with.

import { Readable } from 'node:stream';
import { describe, expect, it } from 'vitest';

import { ENRICH_FIELDS, type Decision, type EnrichmentRun } from '@/types';
import { createLayoutFill } from '../../import-export/createLayoutFill/createLayoutFill';
import { createMedia } from '../../media/createMedia/createMedia';
import { everyTitle } from '../../test-support/everyTitle/everyTitle';
import {
  fakeTmdb,
  reviewed,
  TMDB_KEY as KEY,
  tmdbMovieResult,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { framelessPlayback } from '../../test-support/framelessPlayback/framelessPlayback';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import { tmdbOrigin } from '../tmdbOrigin/tmdbOrigin';
import { createEnrichment } from './createEnrichment';

const LOOPBACK = 'http://127.0.0.1:4567';

function world() {
  const storage = freshStorage();
  storage.setTmdbKey(KEY);
  const media = createMedia(
    sandboxRoot('familyflix-enrich-candidate-origin-'),
    unfittedArt()
  );
  const client = {
    ...fakeTmdb({
      searches: {
        // Two releases share the title: an ambiguous Decision.
        'Harbor Lights': [
          tmdbMovieResult(101, 'Harbor Lights', 1963),
          tmdbMovieResult(102, 'Harbor Lights', 2019),
        ],
        Sundial: [],
        'Sundial 2004': [
          tmdbMovieResult(601, 'Sundial', 2004),
          tmdbMovieResult(602, 'Sundials', 2006),
        ],
      },
    }),
    origin: tmdbOrigin(LOOPBACK),
  };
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

  async function addFilm(title: string, year: number | null) {
    const folder = media.reserveFolder(title, year);
    const videoPath = await media.storeUpload(
      folder,
      'video.mp4',
      Readable.from([Buffer.from('video bytes')])
    );
    return storage.addMovie({ title, year, videoPath }).id;
  }

  return { storage, enrichment, addFilm };
}

type Enrichment = ReturnType<typeof world>['enrichment'];

async function fetchEverything(
  storage: Parameters<typeof everyTitle>[0],
  enrichment: Enrichment
): Promise<EnrichmentRun> {
  await enrichment.start({
    scope: 'picked',
    ...everyTitle(storage),
    fields: [...ENRICH_FIELDS],
  });
  return reviewed(enrichment);
}

function decisionFor(run: EnrichmentRun | null, title: string): Decision {
  const found = run?.decisions.find((each) => each.title === title);
  if (found === undefined) throw new Error(`no Decision for ${title}`);
  return found;
}

function posterUrls(decision: Decision): (string | null)[] {
  if (decision.kind !== 'ambiguous') throw new Error('not ambiguous');
  return decision.candidates.map((each) => each.posterUrl);
}

describe("createEnrichment: a Decision's candidates follow the client's origin", () => {
  it('carries thumbnails on the origin, under /t/p/w185, after a Fetch details', async () => {
    const { enrichment, storage, addFilm } = world();
    await addFilm('Harbor Lights', 1963);

    const run = await fetchEverything(storage, enrichment);

    expect(posterUrls(decisionFor(run, 'Harbor Lights'))).toEqual([
      `${LOOPBACK}/t/p/w185/poster-101.jpg`,
      `${LOOPBACK}/t/p/w185/poster-102.jpg`,
    ]);
  });

  it('carries thumbnails on the origin after a search typed in the review', async () => {
    const { enrichment, storage, addFilm } = world();
    await addFilm('Sundial', null);
    const { id } = decisionFor(
      await fetchEverything(storage, enrichment),
      'Sundial'
    );

    await enrichment.search(id, 'Sundial 2004');

    expect(posterUrls(decisionFor(enrichment.current(), 'Sundial'))).toEqual([
      `${LOOPBACK}/t/p/w185/poster-601.jpg`,
      `${LOOPBACK}/t/p/w185/poster-602.jpg`,
    ]);
  });
});
