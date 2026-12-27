import type { Decision, TitleReference } from '@/types';
import type { Enrichment } from '../../enrichment/createEnrichment/createEnrichment';
import type { LibraryStorage } from '../../library';
import { everyTitle } from '../everyTitle/everyTitle';

/**
 * Fill every **Sync gap** `storage` has, as a **Library sync** does over the
 * titles it added: which titles had one, and what TMDB could not settle.
 */
export async function fillEveryGap(
  storage: Pick<LibraryStorage, 'libraryTitles'>,
  enrichment: Pick<Enrichment, 'withGaps' | 'fillGaps'>
): Promise<{ filled: TitleReference[]; unsettled: Decision[] }> {
  const { movieIds, seriesIds } = everyTitle(storage);
  const filled = enrichment.withGaps([
    ...movieIds.map((id): TitleReference => ({ kind: 'movie', id })),
    ...seriesIds.map((id): TitleReference => ({ kind: 'series', id })),
  ]);
  const unsettled: Decision[] = [];
  await enrichment.fillGaps(
    filled,
    () => undefined,
    (_title, decision) => unsettled.push(decision)
  );
  return { filled, unsettled };
}
