import type { TitlePick } from '@/types';
import { parseTitlePick } from '@/utils/titlePick/titlePick';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';

/**
 * A request's **Pick** → its two id lists, or the sentence a `400` says: an
 * object of `movieIds` and `seriesIds`, each a list of non-empty ids (read by
 * `parseTitlePick`, the client's own reader), together naming one title at
 * least. Nothing beyond the two lists is carried. Whether the library holds
 * the ids is the domain's to say.
 */
export function pickBody(value: unknown): BodyRead<TitlePick> {
  const pick = parseTitlePick(value);
  if (pick === null) {
    return { ok: false, error: 'A pick names its movies and series' };
  }
  if (pick.movieIds.length + pick.seriesIds.length === 0) {
    return { ok: false, error: 'A pick names a title' };
  }
  return { ok: true, value: pick };
}
