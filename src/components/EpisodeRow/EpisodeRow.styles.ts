import styled, { css } from 'styled-components';

import { IconButton } from '@/primitives';
import {
  cardFocus,
  cardLift,
} from '@/styles/interactionStates/interactionStates';
import { Menu } from '../Menu/Menu';
import { Panel } from '../Menu/Menu.styles';

/**
 * The row while its **Episode menu** is open: the lift held off, so the panel
 * stays where it was pressed. After `cardLift`, whose shadow at rest it keeps.
 */
const heldDown = css`
  &:hover,
  &:active {
    transform: none;
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
  }
`;

/**
 * The row — a **Card**: it lifts on `cardLift` and outlines on `cardFocus`,
 * never recolouring its fill (the prototype's own −2px and surface change are
 * the vocabulary the contract replaced). It stands above its neighbours while
 * its menu is open, since the panel hangs over the rows below.
 */
export const Root = styled.div<{ $menuOpen: boolean }>`
  position: relative;
  z-index: ${({ $menuOpen }) => ($menuOpen ? 20 : 0)};
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 12px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
  cursor: pointer;

  ${cardLift}
  ${({ $menuOpen }) => ($menuOpen ? heldDown : '')}
  ${cardFocus}
`;

/** The 168px 16:9 thumbnail in the series' gradient. */
export const Thumb = styled.div<{ $g1: string; $g2: string }>`
  position: relative;
  flex: 0 0 auto;
  width: 168px;
  aspect-ratio: 16 / 9;
  border-radius: 8px;
  overflow: hidden;
  background: ${({ $g1, $g2 }) =>
    `linear-gradient(150deg, ${$g1} 0%, ${$g2} 100%)`};
`;

/** The play glyph, shown while the row is hovered. */
export const PlayHover = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  opacity: 0;
  color: #fff;
  transition: opacity ${({ theme }) => theme.motion.durFast}
    ${({ theme }) => theme.motion.easeOut};

  ${Root}:hover & {
    opacity: 1;
  }
`;

export const PlayDisc = styled.div`
  width: 44px;
  height: 44px;
  border-radius: 99px;
  background: rgba(20, 17, 13, 0.6);
  display: grid;
  place-items: center;
`;

export const ProgressWrap = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
`;

export const Body = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Heading = styled.div`
  display: flex;
  align-items: baseline;
  gap: 9px;
`;

export const Code = styled.span`
  flex: 0 0 auto;
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Title = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Line = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
  margin-top: 4px;
`;

export const ResumeLine = styled(Line)`
  color: ${({ theme }) => theme.colors.accent};
`;

/** Holds the row's controls, and keeps their clicks and keys from the row. */
export const Controls = styled.div`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 4px;
`;

/** The **Episode menu**: 300px at least, 6px under its ⋯. */
export const EpisodeMenu = styled(Menu)`
  ${Panel} {
    top: calc(100% + 6px);
    min-width: 300px;
  }
`;

/** The ⋯, filled while its menu is open. */
export const MoreButton = styled(IconButton)`
  &[aria-expanded='true'] {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.textDim};
  }
`;
