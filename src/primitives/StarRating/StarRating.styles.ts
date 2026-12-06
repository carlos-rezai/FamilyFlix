import styled from 'styled-components';

export const Root = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
`;

/**
 * The strip of five stars, spaced by the gap, never letter-spacing. Its
 * accent reaches each `StarIcon` as the inherited `currentColor`.
 */
export const Stars = styled.span<{ $size: number }>`
  display: inline-flex;
  align-items: center;
  gap: ${({ $size }) => Math.round($size * 0.14)}px;
  color: ${({ theme }) => theme.colors.accent};

  & > svg {
    flex: 0 0 auto;
  }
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
