import styled, { css } from 'styled-components';

/**
 * Around the column: the room the pinned **Back button** needs on both sides,
 * so a narrow window never slides a heading under it. A hero opens below Back
 * and needs none.
 */
export const Room = styled.div<{ $hero: boolean }>`
  ${({ $hero, theme }) =>
    !$hero &&
    css`
      padding: 0 calc(${theme.layout.backSize} + ${theme.space.s4});
    `}
`;

/** The column: the **Page measure**, centred, opening on Back's line. */
export const Column = styled.div<{
  $hero: boolean;
  $layer: boolean;
  $row: boolean;
}>`
  max-width: ${({ theme }) => theme.layout.pageMeasure};
  margin: 0 auto;
  padding: ${({ $hero, theme: { layout, space } }) =>
    `${$hero ? layout.heroTop : space.s4} ${space.s6} ${space.s8}`};

  ${({ $layer }) =>
    $layer &&
    css`
      position: relative;
      z-index: 10;
    `}

  ${({ $row, theme }) =>
    $row &&
    css`
      display: flex;
      gap: ${theme.space.s7};
      align-items: flex-start;
    `}
`;
