import styled from 'styled-components';

export const Root = styled.div`
  padding: 28px;
`;

export const Heading = styled.h2`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 24px;
  line-height: 1.25;
  color: ${({ theme }) => theme.colors.text};
  overflow-wrap: anywhere;
`;

export const Body = styled.p`
  margin: 10px 0 24px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  line-height: 1.5;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 12px;
`;
