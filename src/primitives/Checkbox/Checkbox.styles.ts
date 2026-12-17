import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

/**
 * `prim.Checkbox.dc.html`: a 20px square on a 6px radius. On and mixed fill
 * with the accent under a dark glyph; off is a transparent 1.5px `textFaint`
 * ring that turns accent on hover. The press (`scale(.9)` in 60ms) and the
 * Focus ring are the Control's.
 */
export const Box = styled.button<{ $filled: boolean }>`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border-radius: 6px;
  color: #1a1109;
  cursor: pointer;
  background: ${({ theme, $filled }) =>
    $filled ? theme.colors.accent : 'transparent'};
  border: 1.5px solid
    ${({ theme, $filled }) =>
      $filled ? theme.colors.accent : theme.colors.textFaint};

  ${controlStates('scale(.9)')}

  &:hover:not(:disabled) {
    border-color: ${({ theme }) => theme.colors.accent};
  }

  &:disabled {
    cursor: not-allowed;
    opacity: 0.45;
  }
`;
