import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';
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

/**
 * The _Playlists ▾_ pill, in the shape of the **Watched ▾** it stands beside.
 * `$on` is the round button's accent: any playlist holds the title.
 */
export const Pill = styled.button<{ $on: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 16px;
  background: ${({ theme, $on }) =>
    $on ? theme.colors.accentSoft : 'transparent'};
  border: 1px solid
    ${({ theme, $on }) => ($on ? theme.colors.accentLine : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: ${({ theme, $on }) =>
    $on ? theme.colors.accent : theme.colors.textDim};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;

  ${controlStates('scale(.98)')}

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.accent};
  }
`;

/** The pill's ▾. */
export const Caret = styled.span`
  color: ${({ theme }) => theme.colors.textFaint};
`;
