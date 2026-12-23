import styled, { css } from 'styled-components';

import { IconButton } from '@/primitives';
import {
  cardFocus,
  cardLift,
} from '@/styles/interactionStates/interactionStates';
import { Menu } from '../Menu/Menu';
import { Panel } from '../Menu/Menu.styles';

/**
 * The row while its menu is open, as the Episode row's: the lift held off, so
 * the panel stays where it was pressed.
 */
const heldDown = css`
  &:hover,
  &:active {
    transform: none;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  }
`;

/**
 * The row: a **Card**, as the Episode row is, edged when it is the current one.
 * It stands above its neighbours while its menu is open.
 */
export const Root = styled.div<{ $current: boolean; $menuOpen: boolean }>`
  position: relative;
  z-index: ${({ $menuOpen }) => ($menuOpen ? 20 : 0)};
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px 12px 12px 16px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid
    ${({ theme, $current }) =>
      $current ? theme.colors.accentLine : theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
  cursor: pointer;

  ${cardLift}
  ${({ $menuOpen }) => ($menuOpen ? heldDown : '')}
  ${cardFocus}
`;

export const Position = styled.span<{ $current: boolean }>`
  flex: 0 0 auto;
  width: 24px;
  text-align: center;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  font-weight: 600;
  color: ${({ theme, $current }) =>
    $current ? theme.colors.accent : theme.colors.textFaint};
`;

/** The 120px 16:9 thumbnail. */
export const Thumb = styled.div`
  position: relative;
  flex: 0 0 auto;
  width: 120px;
  aspect-ratio: 16 / 9;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: 8px;
  overflow: hidden;
`;

export const Body = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 18px;
  color: ${({ theme }) => theme.colors.text};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Sub = styled.div`
  margin-top: 3px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

/** The line of the row the playlist is on. */
export const Current = styled.div`
  margin-top: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
`;

export const Tag = styled.span`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 10px;
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.pill};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.4px;
  color: ${({ theme }) => theme.colors.textDim};
`;

/** Holds the ⋯, and keeps its clicks and keys from the row. */
export const Controls = styled.div`
  flex: 0 0 auto;
`;

/** The ⋯'s menu: 240px at least, 6px under it. */
export const RowMenu = styled(Menu)`
  ${Panel} {
    top: calc(100% + 6px);
    min-width: 240px;
  }
`;

/** The ⋯, filled while its menu is open. */
export const MoreButton = styled(IconButton)`
  &[aria-expanded='true'] {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.textDim};
  }
`;
