import styled from 'styled-components';

/**
 * The **Bulk bar**: sticky 12px above the bottom under the tree, the second
 * surface in the accent's line, its buttons wrapping as the width runs out.
 */
export const Bar = styled.div`
  position: sticky;
  bottom: 12px;
  z-index: 23;
  margin-top: 14px;
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px 12px;
  padding: 10px 14px;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.accentLine};
  border-radius: ${({ theme }) => theme.radius.md};
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.4);
`;

/** _37 titles picked_. */
export const Count = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

/** _31 movies · 6 series_, taking the row's slack. */
export const Detail = styled.span`
  flex: 1 1 auto;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;
