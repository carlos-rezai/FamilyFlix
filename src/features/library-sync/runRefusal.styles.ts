import styled from 'styled-components';

/**
 * Why a press on the run's screen was refused, one 13px `danger` line under its
 * button: `SyncProgress`' _Cancel_ and `SyncCancelled`'s start both draw it.
 */
export const Refusal = styled.p`
  margin: 8px 0 0;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;
