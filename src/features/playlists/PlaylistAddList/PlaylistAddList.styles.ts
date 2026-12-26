import styled from 'styled-components';

/** The one part of the dialog that scrolls. */
export const Scroller = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 16px 8px;
  overflow-y: auto;
  scrollbar-gutter: stable;
`;

export const Rows = styled.ul`
  margin: 0;
  padding: 0;
  list-style: none;
`;

/** _Show 50 more_, a row of its own under the titles. */
export const More = styled.button`
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 46px;
  padding: 0 12px;
  background: transparent;
  border: none;
  border-radius: ${({ theme }) => theme.radius.md};
  text-align: left;
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => theme.colors.surface3};
  }

  &:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px ${({ theme }) => theme.colors.focusRing};
  }
`;

export const MoreLabel = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
`;

/** _55 left_. */
export const Left = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const NoMatch = styled.div`
  padding: 48px 12px;
  text-align: center;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textFaint};
  overflow-wrap: anywhere;
`;
