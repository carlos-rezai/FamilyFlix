import styled from 'styled-components';

export const Root = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

/** The strip of five stars, spaced by the gap, never letter-spacing. */
export const Stars = styled.span<{ $size: number }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $size }) => Math.round($size * 0.14)}px;
`;

/** One star: a size-square box, its dim glyph centred. */
export const Star = styled.span<{ $size: number }>`
  position: relative;
  display: inline-block;
  flex: 0 0 auto;
  width: ${({ $size }) => $size}px;
  height: ${({ $size }) => $size}px;
  font-size: ${({ $size }) => $size}px;
  line-height: ${({ $size }) => $size}px;
  text-align: center;
  color: rgba(255, 255, 255, 0.22);
`;

/** The accent overlay, clipped to this star's own fill. */
export const StarFill = styled.span<{ $fill: number }>`
  position: absolute;
  left: 0;
  top: 0;
  height: 100%;
  width: ${({ $fill }) => $fill}%;
  overflow: hidden;
  color: ${({ theme }) => theme.colors.accent};
`;

/**
 * The accent glyph inside the overlay: a full star-wide box, centred like the
 * dim one, so the two glyphs sit exactly on each other.
 */
export const StarGlyph = styled.span<{ $size: number }>`
  display: block;
  width: ${({ $size }) => $size}px;
  text-align: center;
`;

export const Value = styled.span<{ $size: number }>`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: ${({ $size }) => Math.round($size * 0.86)}px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The small uppercase word after the value — whose rating it is. */
export const Tag = styled.span<{ $size: number }>`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: ${({ $size }) => Math.round($size * 0.7)}px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
`;
