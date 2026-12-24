import styled from 'styled-components';

import { controlStates } from '@/styles/interactionStates/interactionStates';

/** The Poster card's column, `--card-w` in `docs/handoff/tokens.css`. */
const CARD_WIDTH = '210px';

export const HeadingRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.s4};
  margin: 0 0 ${({ theme }) => theme.space.s3};
  padding: 0 ${({ theme }) => theme.space.s6};
`;

export const Heading = styled.h2`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 24px;
  color: ${({ theme }) => theme.colors.text};
`;

/** What the edit mode does, said beside its pill while it is on. */
export const Hint = styled.span`
  font: 400 14px/1.3 ${({ theme }) => theme.fonts.sans};
  color: ${({ theme }) => theme.colors.textDim};
`;

/**
 * _New playlist_: a 40px accent pill at the right, its plus before the words.
 */
export const NewPill = styled.button`
  flex: 0 0 auto;
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 18px 0 14px;
  background: ${({ theme }) => theme.colors.accent};
  border: 1px solid ${({ theme }) => theme.colors.accent};
  border-radius: ${({ theme }) => theme.radius.pill};
  color: #1a1109;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;

  ${controlStates('scale(.97)')}

  &:hover {
    filter: brightness(1.08);
  }
`;

export const Count = styled.div`
  padding: 0 ${({ theme }) => theme.space.s6};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The same grid _All series_ is laid out on. */
export const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(${CARD_WIDTH}, 1fr));
  gap: ${({ theme }) => `${theme.space.s6} ${theme.space.s5}`};
  padding: ${({ theme }) => theme.space.s6};
`;

export const Empty = styled.div`
  margin: ${({ theme }) => theme.space.s6};
  padding: 64px 24px;
  text-align: center;
  border: 1px dashed ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.lg};
  background: ${({ theme }) => theme.colors.surface};
`;

export const EmptyTitle = styled.div`
  margin-bottom: 8px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 26px;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const EmptyBody = styled.div`
  max-width: 460px;
  margin: 0 auto 22px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
