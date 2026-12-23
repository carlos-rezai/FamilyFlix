import styled, { css } from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

const off = css`
  background: transparent;
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.textDim};

  &:hover {
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.accent};
  }
`;

const on = css`
  background: ${({ theme }) => theme.colors.accent};
  border: 1px solid ${({ theme }) => theme.colors.accent};
  color: #1a1109;

  &:hover {
    filter: brightness(1.08);
  }
`;

/** One `min-width` for both states, so a press never moves the pill's edge. */
export const Root = styled.button<{ $editing: boolean }>`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  box-sizing: border-box;
  min-width: 92px;
  height: 36px;
  padding: 0 16px;
  border-radius: ${({ theme }) => theme.radius.pill};
  font: 600 14px/1 ${({ theme }) => theme.fonts.sans};
  white-space: nowrap;
  cursor: pointer;

  ${({ $editing }) => ($editing ? on : off)}

  ${controlStates('scale(.96)')}
`;
