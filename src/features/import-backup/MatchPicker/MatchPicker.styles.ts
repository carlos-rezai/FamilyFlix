import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

/** One match: a 200px button on the raised surface. */
export const MatchCard = styled.button`
  flex: 0 0 auto;
  width: 200px;
  padding: 12px 14px;
  text-align: left;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
  cursor: pointer;

  ${controlStates('none')}

  &:hover {
    border-color: ${({ theme }) => theme.colors.accentLine};
    background: ${({ theme }) => theme.colors.surface3};
  }
`;

export const MatchTitle = styled.span`
  display: block;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
  color: ${({ theme }) => theme.colors.text};
`;

export const MatchMeta = styled.span`
  display: block;
  margin-top: 3px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12.5px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
