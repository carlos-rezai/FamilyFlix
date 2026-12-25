import styled, { css } from 'styled-components';

import { Artwork } from '@/primitives';
import {
  cardArt,
  cardFrame,
  cardFrameRest,
  cardRoot,
} from '@/styles/interactionStates/interactionStates';
import { PosterCollage } from '../PosterCollage/PosterCollage';

/** _Remove_ stands in the play badge's place, at its size. */
export { CornerButton as RemoveButton, TagCorner } from '../cardCorner.styles';

/**
 * The focusable root carries the Card's keyboard outline, rounded to the
 * tile's radius. The tile and its art answer the whole root.
 */
export const Root = styled.div<{ $editing: boolean }>`
  width: 100%;
  cursor: ${({ $editing }) => ($editing ? 'default' : 'pointer')};
  border-radius: ${({ theme }) => theme.radius.md};

  ${cardRoot}
`;

/**
 * The tile while its row is edited: the Card's rest and nothing more. The hover
 * is left out rather than only starved of the pointer, because hovering
 * _Remove_, which takes one, is also a hover on the tile around it.
 */
const inert = css`
  pointer-events: none;
  ${cardFrameRest}
`;

export const Tile = styled.div<{ $editing: boolean }>`
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10;
  border-radius: ${({ theme }) => theme.radius.md};
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};

  ${({ $editing }) => ($editing ? inert : cardFrame(Root))}
`;

export const Scrim = styled.div`
  position: absolute;
  inset: 0;
  background: linear-gradient(
    180deg,
    rgba(0, 0, 0, 0) 35%,
    rgba(0, 0, 0, 0.78) 100%
  );
`;

export const TextWrap = styled.div`
  position: absolute;
  left: 16px;
  right: 16px;
  bottom: 14px;
`;

export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 18px;
  color: #fff;
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.6);
`;

export const ResumeLabel = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: rgba(255, 255, 255, 0.82);
  margin-top: 2px;
`;

/**
 * Holds the accent fill against the tile's own lighter track. The `ProgressBar`
 * primitive's darkened track would disappear into the scrim here, so the tile
 * draws the track and the primitive renders fill-only (`track={false}`).
 */
export const TrackWrap = styled.div`
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(255, 255, 255, 0.18);
`;

export const PlayBadge = styled.div`
  position: absolute;
  top: 12px;
  right: 12px;
  width: 40px;
  height: 40px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: rgba(18, 14, 10, 0.55);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: #fff;
`;

/**
 * The poster cropped to the key art: a 2:3 poster in a 16:10 tile keeps its
 * upper-middle band, where a title's faces and lettering usually sit. Only the
 * anchor moves — the cover is `Artwork`'s, for every caller.
 */
export const Art = styled(Artwork)<{ $editing: boolean }>`
  ${({ $editing }) => !$editing && cardArt(Root)}

  & > img {
    object-position: center 25%;
  }
`;

/** A started playlist's collage, zoomed whole as the poster is. */
export const Collage = styled(PosterCollage)<{ $editing: boolean }>`
  ${({ $editing }) => !$editing && cardArt(Root)}
`;
