import styled, { css } from 'styled-components';

import { IconButton } from '@/primitives';
import type { WatchStatus } from '@/types';

/** The check's ink on the accent disc, as on the primary Button. */
const DISC_INK = '#1a1109';

/** The in-progress fill: accent clockwise to the percent, over the border. */
const ringFill = css<{ $percent: number }>`conic-gradient(
  ${({ theme }) => theme.colors.accent} ${({ $percent }) => $percent}%,
  ${({ theme }) => theme.colors.border} 0
)`;

/** One face per **Status**, to the prototype's numbers. */
const faces = {
  unwatched: css`
    background: transparent;
    border: 2px solid ${({ theme }) => theme.colors.textFaint};

    &:hover:not(:disabled) {
      background: transparent;
      border-color: ${({ theme }) => theme.colors.accent};
      color: ${({ theme }) => theme.colors.accent};
      transform: none;
    }
  `,
  'in-progress': css<{ $percent: number }>`
    background: ${ringFill};
    border: 0;

    &:hover:not(:disabled) {
      background: ${ringFill};
      color: ${({ theme }) => theme.colors.accent};
      transform: none;
    }
  `,
  watched: css`
    background: ${({ theme }) => theme.colors.accent};
    border: 2px solid ${({ theme }) => theme.colors.accent};
    color: ${DISC_INK};

    &:hover:not(:disabled) {
      background: ${({ theme }) => theme.colors.accent};
      color: ${DISC_INK};
      filter: brightness(1.08);
      transform: none;
    }
  `,
} as const;

/**
 * The round button. `IconButton` supplies the geometry, the toggle semantics
 * and the keyboard ring; each face answers the primitive's hover on every
 * count, since this one never grows. The press is its own, `scale(.92)`, so it
 * is written at the primitive's doubled rank (`&&`).
 */
export const Root = styled(IconButton)<{
  $status: WatchStatus;
  $percent: number;
}>`
  position: relative;
  ${({ $status }) => faces[$status]}

  &&:active:not(:disabled) {
    transform: scale(0.92);
  }

  /* The prototype draws this check heavier than the icon's own 2.4. */
  svg path {
    stroke-width: 2.6;
  }
`;

/** The surface disc that opens the in-progress fill into a ring. */
export const RingCentre = styled.span`
  position: absolute;
  inset: 3px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: ${({ theme }) => theme.colors.surface};
`;
