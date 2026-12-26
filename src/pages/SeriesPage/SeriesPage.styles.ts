import styled from 'styled-components';

/**
 * The page's own scroll container, rather than the document's, and a full
 * viewport tall: the **Detail backdrop** inside is pinned to its top and is
 * `100vh` tall itself, so it covers exactly this box while the series's synopsis
 * and cast scroll over it. The two heights are coupled — change one, change
 * the other.
 *
 * The scrollbar's gutter is held on both edges, so the **Page column** centres
 * on the same line whether or not the page is long enough to scroll.
 */
export const Scroller = styled.div`
  position: relative;
  height: 100vh;
  overflow-y: auto;
  scrollbar-gutter: stable both-edges;
  background: ${({ theme }) => theme.colors.bg};
`;
