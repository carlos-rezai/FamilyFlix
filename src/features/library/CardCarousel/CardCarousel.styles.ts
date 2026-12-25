import styled from 'styled-components';

import { IconButton } from '@/primitives';

/** The poster column width — `--card-w` in `docs/handoff/tokens.css`. */
export const CARD_WIDTH = 210;

/** `flow-root`, so the scroller's negative margins stay inside the row. */
export const Root = styled.div`
  position: relative;
  display: flow-root;
`;

/**
 * The scroller clips what it holds, so it takes room above and below for a
 * grown card and its shadow, and gives back all but the 4px and 24px the row
 * keeps. That room lies over the heading above and the row below, so the
 * scroller lets the pointer through and its items take it back, and no
 * scrollbar is drawn at its foot; the scrollbar's 10px stay in a row that
 * overflows.
 */
export const Scroller = styled.div<{ $overflows: boolean }>`
  display: flex;
  gap: ${({ theme }) => theme.space.s5};
  overflow-x: auto;
  scrollbar-width: none;
  padding: ${({ theme }) => `24px ${theme.space.s6} 72px`};
  margin: ${({ $overflows }) => `-20px 0 ${$overflows ? '-38px' : '-48px'}`};
  pointer-events: none;
  scroll-padding-left: ${({ theme }) => theme.space.s6};
  scroll-behavior: smooth;
`;

export const Item = styled.div<{ $width: number }>`
  flex: 0 0 auto;
  width: ${({ $width }) => `${$width}px`};
  pointer-events: auto;
`;

/**
 * A paging arrow, floated over the row's edge. `IconButton` supplies the square
 * and the pill corner; this adds the chrome that lets it read over whatever
 * card it happens to be sitting on — a near-opaque fill, a blur, and a shadow
 * to lift it off the artwork.
 *
 * The transform is its centring, so the hover restates it over the face's
 * scale and the press composes the primitive's shrink onto it, at the
 * primitive's doubled rank (`&&`) — the arrow never jumps off its line
 * (IconButton's rule 3).
 *
 * `$top` is passed rather than fixed, because a poster row and a Continue row
 * are different heights and the arrow reads as centred on the tile in both.
 */
const Arrow = styled(IconButton)<{ $top: number }>`
  position: absolute;
  top: ${({ $top }) => `${$top}px`};
  transform: translateY(-50%);
  z-index: 6;
  background: rgba(20, 17, 13, 0.9);
  backdrop-filter: blur(6px);
  border: 1px solid ${({ theme }) => theme.colors.border};
  color: ${({ theme }) => theme.colors.text};
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);

  &:hover:not(:disabled) {
    background: ${({ theme }) => theme.colors.surface3};
    border-color: ${({ theme }) => theme.colors.accentLine};
    color: ${({ theme }) => theme.colors.accent};
    transform: translateY(-50%);
  }

  &&:active:not(:disabled) {
    transform: translateY(-50%) scale(0.94);
  }
`;

/** The two arrows differ in one property, so that is all each one adds. */
export const LeftArrow = styled(Arrow)`
  left: 10px;
`;

export const RightArrow = styled(Arrow)`
  right: 10px;
`;
