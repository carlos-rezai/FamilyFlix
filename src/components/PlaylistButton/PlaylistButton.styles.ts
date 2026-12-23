import styled from 'styled-components';

import { Menu } from '../Menu/Menu';
import { Panel } from '../Menu/Menu.styles';

/** 260px at least, 6px under the button. */
export const PlaylistMenu = styled(Menu)`
  flex: 0 0 auto;

  ${Panel} {
    top: calc(100% + 6px);
    min-width: 260px;
  }
`;
