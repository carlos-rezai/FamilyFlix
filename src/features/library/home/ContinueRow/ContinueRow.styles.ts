import styled from 'styled-components';

/** What the **Continue edit** does, said beside the pill while it is on. */
export const Hint = styled.span`
  font: 400 14px/1.3 ${({ theme }) => theme.fonts.sans};
  color: ${({ theme }) => theme.colors.textDim};
`;
