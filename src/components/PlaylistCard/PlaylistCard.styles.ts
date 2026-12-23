import styled, { css } from 'styled-components';

import { IconButton } from '@/primitives';
import {
  cardFocus,
  cardLift,
} from '@/styles/interactionStates/interactionStates';

export const Root = styled.div<{ $editing: boolean }>`
  width: 100%;
  cursor: ${({ $editing }) => ($editing ? 'default' : 'pointer')};
  border-radius: ${({ theme }) => theme.radius.md};

  ${cardFocus}
`;

/** The frame in the edit mode: the Card's rest, and no lift. */
const inert = css`
  pointer-events: none;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
`;

/** The Poster card's 2:3 frame. */
export const Frame = styled.div<{ $editing: boolean }>`
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: ${({ theme }) => theme.radius.md};
  overflow: hidden;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};

  ${({ $editing }) => ($editing ? inert : cardLift)}
`;

export const Glyph = styled.div`
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Scrim = styled.div`
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0) 45%,
    rgba(0, 0, 0, 0.82) 100%
  );
`;

/** Where the **Playlist tag** stands. */
export const TagCorner = styled.div`
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
`;

/** _Delete_: the Continue card's _Remove_, in this card's corner. */
export const DeleteButton = styled(IconButton)`
  position: absolute;
  top: 12px;
  right: 12px;
  pointer-events: auto;
  background: rgba(18, 14, 10, 0.72);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: #fff;

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.danger};
    border-color: ${({ theme }) => theme.colors.danger};
    color: #1a1109;
    transform: none;
  }
`;

export const Words = styled.div`
  position: absolute;
  left: 14px;
  right: 14px;
  bottom: 14px;
`;

/** Two lines at most. */
export const Name = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 18px;
  line-height: 1.2;
  color: #fff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  overflow-wrap: anywhere;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
`;

export const Meta = styled.div`
  margin-top: 3px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: rgba(255, 255, 255, 0.82);
`;
