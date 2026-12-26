import styled from 'styled-components';

/**
 * The **Maintainer surface**'s sheet: the viewport, once, on the deeper
 * background, and it scrolls. The scrollbar's gutter is held whether or not the
 * screen is tall enough to scroll, so a long screen like Settings centres its
 * **Page column** on the same line as a short one.
 *
 * `MainLayout` is deliberately not above any of these screens. The logo and the
 * gear are app-wide navigation for the **Family**'s screens; these are reached
 * from a screen behind them, and the Back button is the only way out.
 */
export const Sheet = styled.div`
  height: 100vh;
  overflow-y: auto;
  scrollbar-gutter: stable both-edges;
  background: ${({ theme }) => theme.colors.bg2};
`;
