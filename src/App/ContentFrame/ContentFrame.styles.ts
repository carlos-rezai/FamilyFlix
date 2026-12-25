import styled, { css } from 'styled-components';

/**
 * The **Content frame**'s box. On, it is capped at the **Content measure** and
 * centred, the page's `bg` showing through the margins with no border or
 * shade; off — or `null`, before the read lands — it is a full-width box that
 * changes nothing. No media query: below the measure the cap is already inert.
 * The cap has no transition.
 *
 * Either way it is the containing block for what a screen pins with
 * `position: fixed` — layout containment does that — so the **Back button**
 * and the ⋯ menu sit in the frame's corners, beside the content, rather than
 * out in the margins at the window's edge.
 *
 * The **Screen fade** is on whatever screen the frame holds, so a new screen
 * plays it as it mounts. Opacity only, and nothing held past its end: a
 * transform, or a stacking context left behind, would move or cover what a
 * screen pins. `$fadeless`, the screen is there at once.
 */
export const Frame = styled.div<{ $capped: boolean; $fadeless: boolean }>`
  contain: layout;
  ${({ $capped, theme }) =>
    $capped &&
    css`
      max-width: ${theme.layout.contentMeasure};
      margin-left: auto;
      margin-right: auto;
    `}

  & > * {
    animation: ffScreen ${({ theme }) => theme.motion.durScreen}
      ${({ theme }) => theme.motion.easeOut} backwards;
    ${({ $fadeless }) =>
      $fadeless &&
      css`
        animation-duration: 0s;
      `}
  }
`;
