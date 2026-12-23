import styled from 'styled-components';

export const Form = styled.form`
  padding: 28px;
`;

export const Heading = styled.h2`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 24px;
  color: ${({ theme }) => theme.colors.text};
`;

export const Hint = styled.p`
  margin: 6px 0 18px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** One line's height held, so a sentence arriving moves nothing. */
export const ErrorLine = styled.div`
  min-height: 20px;
  margin-top: 8px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;

export const Actions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  margin-top: 14px;
`;
