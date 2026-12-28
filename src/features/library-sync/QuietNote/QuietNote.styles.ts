import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

export const Note = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** _Add a key_, at the end of the line. */
export const NoteAction = styled.button`
  padding: 0 2px;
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
