import styled from 'styled-components';

import { busyRow, busyRowLock } from '@/styles/busyRow';
import { controlStates } from '@/styles/interactionStates/interactionStates';
import type { BusyPhase, ProblemKind } from '@/types';

/**
 * The inks a dot can take: what the kind's colour is named after, and `gold`,
 * the Decision row's `conflict` hue that no token names.
 */
export type DotTone = 'danger' | 'accent' | 'textFaint' | 'gold';

/**
 * The prototype's gold for a `differs` dot — the Decision row's `conflict`
 * gold.
 */
const GOLD = '#c9a86a';

/**
 * The dot's colour by kind: `danger` for the film that is not there and cannot
 * be got without a hand — `no-folder`, `no-video`, `failed`, and the episode
 * that is `unplaced`, and the held film gone `missing`; `accent` for
 * `ambiguous` and `several`, a choice to make; `text-faint` for `no-row` and
 * the soft `none` and `missing-meta`, which the library can live with; and that
 * gold for `differs`, a comparison to settle on the row, and `loose`, a video
 * to put in a folder of its own.
 */
export const DOT_TONE: Record<ProblemKind, DotTone> = {
  'no-folder': 'danger',
  'no-video': 'danger',
  failed: 'danger',
  unplaced: 'danger',
  ambiguous: 'accent',
  'no-row': 'textFaint',
  'off-layout': 'textFaint',
  loose: 'gold',
  several: 'accent',
  none: 'textFaint',
  'missing-meta': 'textFaint',
  differs: 'gold',
  missing: 'danger',
};

/** The row on the surface: its head, then a face when its kind has one. */
export const Card = styled.div.attrs<{ $busy: BusyPhase }>(busyRowLock)`
  ${busyRow}
  padding: 16px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

/** The head: dot, text block and the controls in a line. */
export const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
`;

/** The 10px circle before the text, filled in the kind's colour. */
export const Dot = styled.div<{ $tone: DotTone }>`
  flex: 0 0 auto;
  width: 10px;
  height: 10px;
  border-radius: 99px;
  background: ${({ $tone, theme }) =>
    $tone === 'gold' ? GOLD : theme.colors[$tone]};
`;

/**
 * The title and the reason. `min-width: 0` is what lets a long title wrap
 * inside the row rather than widen it past the list.
 */
export const Text = styled.div`
  flex: 1;
  min-width: 0px;
`;

/** The title, 16px semibold in the text ink. */
export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

/** The reason under it, 13px in the faint ink. */
export const Reason = styled.div`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** Why the row's last press was refused, under the head past the dot. */
export const Refusal = styled.p`
  margin: 10px 0 0 24px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;

/** A one-button face, under the head past the dot. */
export const FaceSlot = styled.div`
  padding: 14px 0 0 24px;
`;

/** The search box's face, past the dot: the box brings its own space above. */
export const SearchSlot = styled.div`
  padding-left: 24px;
`;

/** _Search by title_ on a `none` row: the dashed button. */
export const SearchByTitle = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 14px;
  background: transparent;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  color: ${({ theme }) => theme.colors.textDim};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  ${controlStates('none')}

  &:hover {
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.text};
  }
`;
