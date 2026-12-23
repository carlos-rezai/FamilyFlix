import styled, { css } from 'styled-components';

const LINE = '1px solid rgba(0, 0, 0, 0.4)';

/**
 * Fills the frame it is dropped into: one tile takes it whole, two stand side
 * by side, three and four take two rows.
 */
export const Root = styled.div<{ $count: number }>`
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: ${({ $count }) => ($count <= 1 ? '1fr' : '1fr 1fr')};
  grid-template-rows: ${({ $count }) => ($count <= 2 ? '1fr' : '1fr 1fr')};
`;

/**
 * One tile. A third of three spans the foot. The lines between tiles lie over
 * the art, on the right of a left tile and under a top one, so none is drawn
 * at the frame's edge.
 */
export const Tile = styled.div<{ $index: number; $count: number }>`
  position: relative;
  overflow: hidden;

  ${({ $index, $count }) => {
    const spansFoot = $count === 3 && $index === 2;
    const besideNext = $count > 1 && $index % 2 === 0 && !spansFoot;
    const aboveNext = $count > 2 && $index < 2;
    return css`
      grid-column: ${spansFoot ? '1 / span 2' : 'auto'};

      &::after {
        content: '';
        position: absolute;
        inset: 0;
        border-right: ${besideNext ? LINE : 'none'};
        border-bottom: ${aboveNext ? LINE : 'none'};
      }
    `;
  }}
`;
