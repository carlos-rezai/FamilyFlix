import { WATCH_MARKS, type WatchMark } from '@/types';
import type { BodyRead } from '../enrichmentBody/enrichmentBody';
import { idListBody } from '../idListBody/idListBody';

const MARKS_SENTENCE = `Body must be { ids: string[], as: ${WATCH_MARKS.join(' | ')} }`;

/** What a press asks: one **Watch mark** over the episodes named. */
export interface WatchMarksBody {
  ids: string[];
  as: WatchMark;
}

/**
 * A press's body → the episodes it names and the **Watch mark** it asks of
 * them: a non-empty id list and a known mark, refused otherwise. Whether the
 * series holds each id is the library's to say.
 */
export function watchMarksBody(body: unknown): BodyRead<WatchMarksBody> {
  const ids = idListBody(body, MARKS_SENTENCE);
  if (!ids.ok) {
    return ids;
  }
  const { as } = body as { as?: unknown };
  const mark = WATCH_MARKS.find((known) => known === as);
  return mark === undefined
    ? { ok: false, error: MARKS_SENTENCE }
    : { ok: true, value: { ids: ids.value, as: mark } };
}
