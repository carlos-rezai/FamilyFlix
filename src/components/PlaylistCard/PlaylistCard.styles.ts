import styled, { css } from 'styled-components';

import {
  cardArt,
  cardFrame,
  cardFrameRest,
  cardRoot,
} from '@/styles/interactionStates/interactionStates';
import { PosterCollage } from '../PosterCollage/PosterCollage';

export { CornerButton as DeleteButton, TagCorner } from '../cardCorner.styles';

export const Root = styled.div<{ $editing: boolean }>`
  width: 100%;
  cursor: ${({ $editing }) => ($editing ? 'default' : 'pointer')};
  border-radius: ${({ theme }) => theme.radius.md};

  ${cardRoot}
`;

/** The frame in the edit mode: the Card's rest, and it stands still. */
const inert = css`
  pointer-events: none;
  ${cardFrameRest}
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

  ${({ $editing }) => ($editing ? inert : cardFrame(Root))}
`;

/** The collage, zoomed whole as the card's art. */
export const Collage = styled(PosterCollage)<{ $editing: boolean }>`
  ${({ $editing }) => !$editing && cardArt(Root)}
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
