import styled from 'styled-components';

import { Menu } from '@/components';

/**
 * The slot, and what the **Player list** changes about `Menu`'s panel: upward,
 * over the bottom bar, as the pickers' are, but at a width of its own and
 * taller before it scrolls, as `feat.PlayerControls.dc.html` draws it. Reached
 * by its role rather than by `Menu`'s own styled panel, which the category
 * barrel does not export.
 */
export const Root = styled(Menu)`
  [role='menu'] {
    top: auto;
    bottom: 54px;
    box-sizing: border-box;
    width: 420px;
    max-height: min(60vh, 480px);
    z-index: 50;
  }
`;

/**
 * A row's words, on one line. A box of their own because the row is a flex
 * line, which `text-overflow` does nothing to.
 */
export const RowLabel = styled.span`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
`;
