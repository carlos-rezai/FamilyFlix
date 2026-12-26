import styled from 'styled-components';

import { busyRow, busyRowLock } from '@/styles/busyRow';
import { controlStates } from '@/styles/interactionStates/interactionStates';
import type { BusyPhase } from '@/types';

/** The row: tile, words and ✕ in a line, its border in danger once refused. */
export const Row = styled.div.attrs<{ $busy: BusyPhase; $refused: boolean }>(
  busyRowLock
)`
  ${busyRow}
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 14px;
  background: ${({ theme }) => theme.colors.bg2};
  border: 1px solid
    ${({ theme, $refused }) =>
      $refused ? theme.colors.danger : theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Tile = styled.div`
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 9px;
  background: ${({ theme }) => theme.colors.accentSoft};
  color: ${({ theme }) => theme.colors.accent};
`;

export const Words = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Path = styled.div`
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.text};
  overflow-wrap: anywhere;
`;

export type LineTone = 'faint' | 'dim' | 'danger';

/** The status line under the path, in its state's ink. */
export const Line = styled.div<{ $tone: LineTone }>`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme, $tone }) =>
    ({
      faint: theme.colors.textFaint,
      dim: theme.colors.textDim,
      danger: theme.colors.danger,
    })[$tone]};
`;

/** Beside _Checking…_; under reduced motion it stands still. */
export const Spinner = styled.span`
  flex: 0 0 auto;
  width: 12px;
  height: 12px;
  border: 2px solid ${({ theme }) => theme.colors.accentLine};
  border-top-color: ${({ theme }) => theme.colors.accent};
  border-radius: 50%;
  animation: ffSpin 0.8s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

export const LeftOutLine = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 2px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const BringBack = styled.button`
  padding: 2px;
  background: transparent;
  border: none;
  border-radius: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textDim};
  white-space: nowrap;
  cursor: pointer;

  ${controlStates('none')}

  &:hover {
    color: ${({ theme }) => theme.colors.accent};
  }

  &:disabled {
    opacity: 0.45;
    pointer-events: none;
  }
`;

/** Why a press on the row was refused, under it and in line with its words. */
export const Refusal = styled.div`
  margin: 6px 4px 0 56px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;
