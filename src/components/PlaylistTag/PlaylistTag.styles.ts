import styled from 'styled-components';

export const Pill = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 26px;
  padding: 0 10px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: rgba(18, 14, 10, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.9px;
  text-transform: uppercase;
`;
