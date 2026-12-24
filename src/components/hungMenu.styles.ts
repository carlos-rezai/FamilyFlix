import styled, { css } from 'styled-components';

import { IconButton } from '@/primitives';
import { Panel } from './Menu/Menu.styles';

/**
 * A **Menu** hung 6px under the button that opens it, at a minimum width: the
 * **Playlist button**'s, a playlist row's, the **Playlist page**'s, the
 * **Episode menu** and the **Watched menu**. The molecule rung's furniture, as
 * `fileRow.styles.ts` is: each menu keeps its width and its place, and none of
 * them owns this.
 */
export const hungMenu = (minWidth: string) => css`
  ${Panel} {
    top: calc(100% + 6px);
    min-width: ${minWidth};
  }
`;

/** The ⋯ that opens one, filled while its menu is open. */
export const MoreButton = styled(IconButton)`
  &[aria-expanded='true'] {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.textDim};
  }
`;
