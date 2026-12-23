import styled from 'styled-components';

import { Menu } from '@/components';
import { Panel } from '@/components/Menu/Menu.styles';
import { IconButton } from '@/primitives';
import { controlStates } from '@/styles/interactionStates/interactionStates';

/**
 * One centred column at the **Page measure**, the Season page's: it holds
 * itself off the sides by the room the pinned Back button needs.
 */
export const Column = styled.div`
  position: relative;
  z-index: 10;
  max-width: min(
    ${({ theme }) => theme.layout.pageMeasure},
    calc(
      100% - 2 *
        (${({ theme }) => `${theme.layout.backSize} + ${theme.space.s4}`})
    )
  );
  margin: 0 auto;
  padding: ${({ theme }) =>
    `${theme.space.s4} ${theme.space.s6} ${theme.space.s8}`};
  overflow-wrap: anywhere;
`;

/** The page's ⋯ menu: 220px at least, 6px under it. */
export const PageMenu = styled(Menu)`
  flex: 0 0 auto;

  ${Panel} {
    top: calc(100% + 6px);
    min-width: 220px;
  }
`;

/** The ⋯, filled while its menu is open. */
export const MoreButton = styled(IconButton)`
  &[aria-expanded='true'] {
    background: ${({ theme }) => theme.colors.surface};
    color: ${({ theme }) => theme.colors.textDim};
  }
`;

/** The meta line, and the playlist's controls at its end. */
export const MetaRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 0 0 22px;
`;

export const Meta = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** **Loop** and _Add titles_, together at the row's end. */
export const Controls = styled.div`
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin-left: auto;
`;

/** The **Loop** switch. `$on` is its accent. */
export const LoopPill = styled.button<{ $on: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 44px;
  padding: 0 18px;
  background: ${({ theme, $on }) =>
    $on ? theme.colors.accentSoft : 'transparent'};
  border: 1px solid
    ${({ theme, $on }) => ($on ? theme.colors.accentLine : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: ${({ theme, $on }) =>
    $on ? theme.colors.accent : theme.colors.textDim};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  font-weight: 500;
  cursor: pointer;

  ${controlStates('scale(.98)')}

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.accent};
  }
`;

/** The items in playing order. */
export const Items = styled.ol`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space.s3};
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** What happens after the last title. */
export const Footnote = styled.div`
  margin-top: 14px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Empty = styled.div`
  padding: 56px 24px;
  text-align: center;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
`;

export const EmptyTitle = styled.div`
  margin-bottom: 8px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 24px;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const EmptyBody = styled.div`
  max-width: 440px;
  margin: 0 auto 20px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
