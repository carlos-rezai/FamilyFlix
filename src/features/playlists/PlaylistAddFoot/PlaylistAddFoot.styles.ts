import styled from 'styled-components';

export const Foot = styled.div`
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 14px 28px 20px;
  border-top: 1px solid ${({ theme }) => theme.colors.borderSoft};
`;

export const FootNote = styled.span`
  flex: 1;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
