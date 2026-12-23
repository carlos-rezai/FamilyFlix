import styled from 'styled-components';

/** The page's own scroll container, `SeasonPage`'s. */
export const Scroller = styled.div`
  position: relative;
  height: 100vh;
  overflow-y: auto;
  scrollbar-gutter: stable both-edges;
  background: ${({ theme }) => theme.colors.bg};
`;
