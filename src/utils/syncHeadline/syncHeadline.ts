import type { CurrentSync } from '@/types';

import { spellCount } from '../spellCount/spellCount';

/** _1 needs attention_, _3 need attention_: the status line's own wording. */
export function attentionLabel(problems: number): string {
  return spellCount(problems, 'needs attention', 'need attention');
}

/**
 * What a finished **Library sync** came to, in a few words: the titles it
 * added, else the **Problems** it raised, else that all is up to date, which
 * a sync that reached no folder at all cannot say.
 */
export function syncHeadline({
  added,
  raised,
  foldersChecked,
  unreachable,
}: Pick<
  CurrentSync,
  'added' | 'raised' | 'foldersChecked' | 'unreachable'
>): string {
  if (added > 0) {
    return `${spellCount(added, 'title')} added`;
  }
  if (raised > 0) {
    return attentionLabel(raised);
  }
  return foldersChecked === 0 && unreachable.length > 0
    ? 'Nothing could be checked'
    : 'Everything is up to date';
}
