import styled from 'styled-components';

/** The section's blocks, with the group's own gap under them before the next. */
export const Blocks = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-bottom: ${({ theme }) => theme.space.s6};
`;

/** The rows, stacked. */
export const Rows = styled.div`
  display: flex;
  flex-direction: column;
  gap: ${({ theme }) => theme.space.s2};
`;
