import styled, { css } from 'styled-components';

/** The tree: its roots' groups stacked, each its own card. */
export const Tree = styled.div`
  display: flex;
  flex-direction: column;
`;

/** Around the tree: with a height above 0, it scrolls within it. */
export const Scroll = styled.div<{ $height: number }>`
  ${({ $height }) =>
    $height > 0
      ? css`
          max-height: ${$height}px;
          overflow-y: auto;
          scrollbar-gutter: stable;
          padding-bottom: 2px;
        `
      : ''}
`;
