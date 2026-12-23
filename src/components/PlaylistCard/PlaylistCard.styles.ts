import styled from 'styled-components';

import {
  cardFocus,
  cardLift,
} from '@/styles/interactionStates/interactionStates';

export const Root = styled.div`
  width: 100%;
  cursor: pointer;
  border-radius: ${({ theme }) => theme.radius.md};

  ${cardFocus}
`;

/** The Poster card's 2:3 frame. */
export const Frame = styled.div`
  position: relative;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: ${({ theme }) => theme.radius.md};
  overflow: hidden;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};

  ${cardLift}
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
