import styled from 'styled-components';

import { Header as ChromeHeader } from '../chrome.styles';

export { Root, Body } from '../chrome.styles';

/**
 * Tighter than the home's, and opening past the pinned **Back button** (the
 * strip's own inset, Back's square and the 18px gap), so Back and the genre
 * name read as one group on the strip's line.
 *
 * It wraps by content alone (issue 761, log 73's **Header fit**): when the
 * **Genre header end** no longer fits beside the heading and the search, it
 * moves whole to a second line 12px below, MainLayout's values. No media or
 * container query: a long genre name moves the wrap.
 */
export const Header = styled(ChromeHeader)`
  flex-wrap: wrap;
  gap: 18px;
  row-gap: ${({ theme }) => theme.space.s3};
  padding-left: ${({ theme }) =>
    `calc(${theme.space.s6} + ${theme.layout.backSize} + 18px)`};
`;

/**
 * Where the heading sits in the strip, not what it looks like. It gives up width
 * before the search or the trailing controls do, and `min-width: 0` is what
 * lets a name longer than the whole line truncate rather than push them off.
 */
export const HeadingSlot = styled.div`
  flex: 0 1 auto;
  min-width: 0;
`;

/**
 * The **Genre header end**: the `headerEnd` slot as one unit, never shrunk and
 * never wrapped inside, pushed to the right of whichever line it lands on.
 */
export const HeaderEnd = styled.div`
  display: flex;
  align-items: center;
  flex: 0 0 auto;
  flex-wrap: nowrap;
  gap: 18px;
  margin-left: auto;
`;
