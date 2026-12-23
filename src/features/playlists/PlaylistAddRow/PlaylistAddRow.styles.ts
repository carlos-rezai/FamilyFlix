import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

export const Root = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 8px 12px;
  border-radius: ${({ theme }) => theme.radius.md};

  &:hover {
    background: ${({ theme }) => theme.colors.surface3};
  }
`;

/** The 72px 16:9 thumbnail. */
export const Thumb = styled.div`
  position: relative;
  flex: 0 0 auto;
  width: 72px;
  aspect-ratio: 16 / 9;
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: 6px;
  overflow: hidden;
`;

export const Body = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 17px;
  color: ${({ theme }) => theme.colors.text};
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

export const Sub = styled.div`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** _Add_, or _✓ Added_ in accent. */
export const Toggle = styled.button<{ $added: boolean }>`
  flex: 0 0 auto;
  min-width: 92px;
  height: 36px;
  padding: 0 14px;
  background: ${({ theme, $added }) =>
    $added ? theme.colors.accentSoft : 'transparent'};
  border: 1px solid
    ${({ theme, $added }) =>
      $added ? theme.colors.accentLine : theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: ${({ theme, $added }) =>
    $added ? theme.colors.accent : theme.colors.textDim};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;

  ${controlStates('scale(.98)')}

  &:hover {
    border-color: ${({ theme }) => theme.colors.accentLine};
  }
`;
