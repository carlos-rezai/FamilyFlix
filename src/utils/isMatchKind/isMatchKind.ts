import type { ProblemKind } from '@/types';

/**
 * Whether a **Problem** of this kind is settled by a TMDB match, not in the
 * folders: `several` to pick from, or `none` found.
 */
export const isMatchKind = (kind: ProblemKind): kind is 'several' | 'none' =>
  kind === 'several' || kind === 'none';
