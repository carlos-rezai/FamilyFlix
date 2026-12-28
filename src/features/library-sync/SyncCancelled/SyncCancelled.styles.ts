import styled from 'styled-components';

export const Card = styled.div`
  padding: ${({ theme }) => theme.layout.cardPadResult};
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

export const Headline = styled.div`
  margin-bottom: 6px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 26px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Line = styled.div`
  max-width: 520px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const Actions = styled.div`
  display: flex;
  gap: 12px;
  margin-top: 20px;
`;
