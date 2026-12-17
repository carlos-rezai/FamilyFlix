import styled from 'styled-components';
import { controlStates } from '@/styles/interactionStates/interactionStates';

/** The two rows over the tree. */
export const Root = styled.div`
  position: relative;
  z-index: 24;
  margin-bottom: 14px;
`;

/** _Search titles_, the kind pill and the Genre filter. */
export const FindRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 12px;
`;

/** The search grows to fill the row. */
export const SearchSlot = styled.div`
  flex: 1 1 260px;
  min-width: 220px;
  display: flex;
`;

/** The chips, the summary and the row's text buttons. */
export const ActionRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px 10px;
`;

export const Summary = styled.span`
  flex: 1 1 auto;
  min-width: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** A text button: _Clear filters_ in the accent, the others muted. */
export const TextButton = styled.button<{ $accent: boolean }>`
  padding: 6px 4px;
  background: transparent;
  border: none;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
  cursor: pointer;
  transition: color ${({ theme }) => theme.motion.durFast}
    ${({ theme }) => theme.motion.easeOut};

  &:hover {
    color: ${({ $accent, theme }) =>
      $accent ? theme.colors.accentHover : theme.colors.text};
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.focusRing};
  }
`;

/**
 * The **Select** toggle: a small surface-3 button, the accent's soft fill
 * and line while pressed.
 */
export const SelectButton = styled.button<{ $on: boolean }>`
  height: 34px;
  padding: 0 14px;
  background: ${({ $on, theme }) =>
    $on ? theme.colors.accentSoft : theme.colors.surface3};
  border: 1px solid
    ${({ $on, theme }) => ($on ? theme.colors.accentLine : theme.colors.border)};
  border-radius: ${({ theme }) => theme.radius.sm};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
  cursor: pointer;

  ${controlStates('scale(.97)')}

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accentLine};
  }
`;
