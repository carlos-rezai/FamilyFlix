import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

export const Card = styled.section`
  padding: 20px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Lede = styled.div`
  max-width: 540px;
  margin: 3px 0 6px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textFaint};
  text-wrap: pretty;
`;

/** _How to arrange your folders_, its padding hung outside the text edge. */
export const ArrangeButton = styled.button`
  display: block;
  margin: 0 0 14px -2px;
  padding: 2px;
  background: transparent;
  border: none;
  border-radius: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textDim};
  cursor: pointer;

  ${controlStates('none')}

  &:hover {
    color: ${({ theme }) => theme.colors.accent};
  }
`;

export const Empty = styled.div`
  padding: 22px 18px;
  background: ${({ theme }) => theme.colors.bg2};
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.md};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  text-align: center;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Rows = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

export const FieldLabel = styled.label`
  display: block;
  margin: 20px 0 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const AddRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
`;

/** What an add does, or why the last one was refused. */
export const AddNote = styled.div<{ $refused: boolean }>`
  min-height: 18px;
  margin-top: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme, $refused }) =>
    $refused ? theme.colors.danger : theme.colors.textFaint};
`;
