import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

/** The card, its edge in the accent line once there is a folder to sync. */
export const Card = styled.section<{ $lit: boolean }>`
  padding: 20px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid
    ${({ theme, $lit }) =>
      $lit ? theme.colors.accentLine : theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Head = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
`;

export const Words = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

/** What the sync will skip, or why there is none to start. */
export const Hint = styled.div`
  margin-top: 2px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Progress = styled.div`
  margin-top: 16px;
`;

/** Under the bar: how far the run is, and _Cancel_ at the end. */
export const ProgressRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const CancelButton = styled.button`
  padding: 2px 4px;
  background: transparent;
  border: none;
  border-radius: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
  cursor: pointer;

  ${controlStates('none')}

  &:hover {
    color: ${({ theme }) => theme.colors.textDim};
  }
`;

/** Why a start or a _Cancel_ was refused. */
export const Refusal = styled.p`
  margin: 8px 0 0;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;
