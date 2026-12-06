import styled from 'styled-components';

export const Root = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 14px;
`;

/** The strip of stars. Its gap scales off the star size — 5px at the 30px default. */
export const Stars = styled.span<{ $size: number }>`
  display: inline-flex;
  gap: ${({ $size }) => Math.round($size / 6)}px;
`;

/**
 * One star: its `StarIcon` filling the box, the accent reaching it as the
 * inherited `currentColor`, and the two **Half-star segments** laid on top,
 * the two halves of the star you see.
 */
export const Star = styled.span<{ $size: number }>`
  position: relative;
  flex: 0 0 auto;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  font-size: ${({ $size }) => $size}px;
  color: ${({ theme }) => theme.colors.accent};
  cursor: pointer;

  & > svg {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
  }
`;

/**
 * One **Half-star segment** — half a star's width of clickable area, sitting
 * over the star. It draws nothing of its own, so the star underneath is
 * drawn once whichever half a parent is aiming at.
 */
export const Segment = styled.button<{ $half: 'left' | 'right' }>`
  position: absolute;
  ${({ $half }) => ($half === 'left' ? 'left: 0;' : 'right: 0;')}
  top: 0;
  width: 50%;
  height: 100%;
  z-index: 2;
  padding: 0;
  border: none;
  background: none;
  cursor: pointer;
`;

export const Value = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textDim};
  white-space: nowrap;
`;

/** The small uppercase word after a placeholder's value — whose rating it is. */
export const Tag = styled.span`
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
`;
