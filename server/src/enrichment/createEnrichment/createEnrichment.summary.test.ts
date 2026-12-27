// @vitest-environment node
//
// 23 — Enrichment, Phase 3: "setup's readiness" (issue #206).
//
// `summary()` — the `EnrichmentSummary` the setup and the **Sync card**
// both read: whether a key is stored, whether TMDB answered the client's
// reachability probe — asked by the server, so a Wi-Fi with no internet behind
// it is offline — and the reachable **Library folders** (none on a fresh
// library).
//
// A real in-memory SQLite library and a fake TMDB client, the
// `createEnrichment` suites' precedent. Nothing here goes online.

import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { createMedia } from '../../media/createMedia/createMedia';
import { unfittedArt } from '../../test-support/unfittedArt/unfittedArt';
import {
  fakeTmdb,
  TMDB_KEY as KEY,
} from '../../test-support/fakeTmdb/fakeTmdb';
import { freshStorage } from '../../test-support/freshStorage/freshStorage';
import { sandboxRoot } from '../../test-support/sandboxRoot/sandboxRoot';
import { createEnrichment } from './createEnrichment';
import { createLayoutFill } from '../../import-backup/createLayoutFill/createLayoutFill';
import { idleLibrarySheet } from '../../test-support/idleLibrarySheet/idleLibrarySheet';
import { framelessPlayback } from '../../test-support/framelessPlayback/framelessPlayback';

function world({ reachable = true } = {}) {
  const storage = freshStorage();
  const client = fakeTmdb({ reachable });
  const media = createMedia(
    sandboxRoot('familyflix-enrich-summary-'),
    unfittedArt()
  );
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
  return { storage, client, enrichment };
}

describe('createEnrichment: summary — the key and the folders', () => {
  it('says no key is set on a fresh library', async () => {
    const { enrichment } = world();

    const summary = await enrichment.summary();

    expect(summary).toMatchObject({
      keySet: false,
      libraryFolders: [],
    });
  });

  it('says a key is set once one is stored', async () => {
    const { storage, enrichment } = world();
    storage.setTmdbKey(KEY);

    expect((await enrichment.summary()).keySet).toBe(true);
  });

  // Issue #271: the summary answers the reachable Library folders, in the
  // order added — the folders a Fetch details can write back into.
  it('answers the reachable Library folders in the order added', async () => {
    const { storage, enrichment } = world();
    const first = sandboxRoot('familyflix-enrich-folder-a-');
    const second = sandboxRoot('familyflix-enrich-folder-b-');
    storage.addLibraryFolder(first);
    storage.addLibraryFolder(second);

    expect((await enrichment.summary()).libraryFolders).toEqual([
      first,
      second,
    ]);
  });

  it('leaves out a Library folder that cannot be reached', async () => {
    const { storage, enrichment } = world();
    const here = sandboxRoot('familyflix-enrich-folder-a-');
    storage.addLibraryFolder(join(here, 'not-there'));
    storage.addLibraryFolder(here);

    expect((await enrichment.summary()).libraryFolders).toEqual([here]);
  });
});

describe('createEnrichment: summary — online', () => {
  it('is online when TMDB answered the probe', async () => {
    const { client, enrichment } = world({ reachable: true });

    const summary = await enrichment.summary();

    expect(client.reachable).toHaveBeenCalled();
    expect(summary.online).toBe(true);
  });

  it('is offline when the probe did not answer', async () => {
    const { enrichment } = world({ reachable: false });

    expect((await enrichment.summary()).online).toBe(false);
  });

  it('asks the probe even with no key stored', async () => {
    const { client, enrichment } = world({ reachable: false });

    const summary = await enrichment.summary();

    expect(client.reachable).toHaveBeenCalled();
    expect(summary).toMatchObject({ keySet: false, online: false });
  });
});
