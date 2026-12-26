import styled from 'styled-components';

/** The one part of the dialog that scrolls, the tree's toolbar with it. */
export const Scroller = styled.div`
  flex: 1 1 auto;
  min-height: 0;
  padding: 0 28px 12px;
  overflow-y: auto;
  scrollbar-gutter: stable;
  outline: none;
`;
