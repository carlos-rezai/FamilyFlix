import styled from 'styled-components';

import { ChromeMenu } from '../PlayerControls/PlayerControls.styles';

/**
 * The **Player list**'s menu: at a width of its own, and taller than the
 * pickers' before it scrolls, as `feat.PlayerControls.dc.html` draws it.
 */
export const Root = styled(ChromeMenu)`
  [role='menu'] {
    box-sizing: border-box;
    width: 420px;
    max-height: min(60vh, 480px);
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
