import styled from 'styled-components';

import { IconButton } from '@/primitives';

/**
 * The two top corners the **Continue card** and the **Playlist card** share,
 * the molecule rung's furniture as `fileRow.styles.ts` is.
 */

/** Where the **Playlist tag** stands, at the top left. */
export const TagCorner = styled.div`
  position: absolute;
  top: 12px;
  left: 12px;
  display: flex;
`;

/**
 * The round button at the top right, in the edit mode: _Remove_ or _Delete_.
 * It takes the pointer on a card that is otherwise inert, and turns danger
 * under it.
 */
export const CornerButton = styled(IconButton)`
  position: absolute;
  top: 12px;
  right: 12px;
  pointer-events: auto;
  background: rgba(18, 14, 10, 0.72);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: #fff;

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.danger};
    border-color: ${({ theme }) => theme.colors.danger};
    color: #1a1109;
    transform: none;
  }
`;
