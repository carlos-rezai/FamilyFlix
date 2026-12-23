import styled from 'styled-components';

import { Menu } from '@/components';
import { Panel } from '@/components/Menu/Menu.styles';

/**
 * The **Watched menu** as both pages hang it, flat as
 * `library-tree/titleDialog.styles.ts` is: 240px at least, 6px under what
 * opens it. Each page keeps its own trigger and items, so neither owns this;
 * both import it.
 */
export const WatchedMenu = styled(Menu)`
  flex: 0 0 auto;

  ${Panel} {
    top: calc(100% + 6px);
    min-width: 240px;
  }
`;
