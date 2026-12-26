import styled from 'styled-components';

import type { ClipPlayback } from '@/hooks/useClipPlayback/useClipPlayback';

/**
 * The art layer, pinned to the top of the page's scroller and a full viewport
 * tall; the negative margin gives its height back, so the content scrolls up
 * over it from the top of the page.
 *
 * Coupled: the `100vh` here is the height of the scroller of each of the four
 * pages that draw it, the movie, series, season and playlist pages (`Scroller`
 * in each one's styles). Change one, change them all.
 */
export const ArtArea = styled.div`
  position: sticky;
  top: 0;
  height: 100vh;
  margin-bottom: -100vh;
  overflow: hidden;
`;

/**
 * The page's first screenful, as tall as the art layer but scrolling away with
 * the page, which the pinned layer never does: what says whether a **Backdrop
 * clip** can be seen. It paints nothing.
 */
export const Marker = styled.div`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 100vh;
  pointer-events: none;
`;

/** How long a **Settled clip** takes to fade out; no other motion is as slow. */
const SETTLE = '1600ms';

/**
 * The **Backdrop clip**, covering the still: unseen until it plays, faded in
 * over it by the **Clip reveal**, and out again once it has settled.
 */
export const Clip = styled.video<{ $phase: ClipPlayback['phase'] }>`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: ${({ $phase }) => ($phase === 'shown' ? 1 : 0)};
  transition: opacity
    ${({ $phase, theme: { motion } }) =>
      $phase === 'settled'
        ? `${SETTLE} ${motion.easeInOut}`
        : `${motion.durReveal} ${motion.easeOut}`};
`;

/**
 * The **Backdrop veil**: a darkening gradient that lands on the page
 * background, over a faint wash of the theme's own `accentSoft`.
 */
export const Veil = styled.div`
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      180deg,
      rgba(20, 17, 13, 0.65) 0%,
      rgba(20, 17, 13, 0.85) 50%,
      ${({ theme }) => theme.colors.bg} 100%
    ),
    ${({ theme }) => theme.colors.accentSoft};
`;
