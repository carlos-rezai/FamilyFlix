/**
 * Motion tokens — translated 1:1 from `docs/handoff/tokens.css`
 * (`--dur-*`, `--ease-*`). No React, no logic — pure values.
 */
export const motion = {
  /** A **Card**'s press; a Control's stays its own 60ms. */
  durInstant: '80ms',
  /** A colour, a small control, a menu; every **Exit**. */
  durFast: '140ms',
  /** A scrim, a fade. */
  durBase: '200ms',
  /** A card's hover. */
  durHover: '260ms',
  /** A dialog, a snackbar, the player's chrome. */
  durSlow: '320ms',
  /** A screen arriving. */
  durScreen: '240ms',
  /** The Backdrop clip over its still. */
  durReveal: '900ms',
  /** To arrive, to leave, and to move on screen and back. */
  easeOut: 'cubic-bezier(0.22, 1, 0.36, 1)',
  easeIn: 'cubic-bezier(0.5, 0, 0.75, 0)',
  easeInOut: 'cubic-bezier(0.65, 0, 0.35, 1)',
  /** The **Welcome splash**'s curves: the Fs' drop, the sweep, the glide. */
  easeDrop: 'cubic-bezier(0.3, 0.6, 0.4, 1)',
  easeSweep: 'cubic-bezier(0.4, 0, 0.2, 1)',
  easeGlide: 'cubic-bezier(0.3, 0.7, 0.2, 1)',
} as const;
