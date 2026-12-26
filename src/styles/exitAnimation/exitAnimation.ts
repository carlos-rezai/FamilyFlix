import { css } from 'styled-components';

/** The four ways out `GlobalStyle` defines, each its arrival's way back. */
type ExitKeyframes = 'ffFadeOut' | 'ffPopOut' | 'ffMenuOut' | 'ffSnackOut';

/**
 * An **Exit**'s animation: the arrival's way back, its last frame held until
 * what it is drawn on is removed. Written after the arrival's own animation,
 * which it replaces.
 */
export const exitAnimation = (keyframes: ExitKeyframes) => css`
  animation: ${keyframes} ${({ theme }) => theme.motion.durFast}
    ${({ theme }) => theme.motion.easeIn} forwards;
`;
