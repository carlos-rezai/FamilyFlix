import styled from 'styled-components';

/** The button and, under it, the status line and why a start was refused. */
export const Root = styled.div`
  margin-bottom: ${({ theme }) => theme.space.s4};
`;

export const Refusal = styled.p`
  margin: 8px 0 0;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;
