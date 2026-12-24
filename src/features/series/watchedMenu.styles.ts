import styled from 'styled-components';

import { Menu } from '@/components';
import { hungMenu } from '@/components/hungMenu.styles';

/**
 * The **Watched menu** as both pages hang it, flat as
 * `library-tree/titleDialog.styles.ts` is: 240px at least, 6px under what
 * opens it. Each page keeps its own trigger and items, so neither owns this;
 * both import it.
 */
export const WatchedMenu = styled(Menu)`
  flex: 0 0 auto;

  ${hungMenu('240px')}
`;
