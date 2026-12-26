import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '../resolvedStyle/resolvedStyle';

/**
 * A raised **Card**'s shadow and accent ring, as `resolvedStyle` answers it.
 * Written out, not read from `cardFrame`: a card on another shadow is a miss.
 */
export const RAISED_SHADOW = normCss(
  `0 24px 48px -12px rgba(0,0,0,.75), 0 0 0 1px ${theme.colors.accentLine}`
);

/** What inside a card's `frame` zooms while the card is as `within` says. */
export function zoomedIn(
  frame: Element,
  within: StyleState['within']
): Element[] {
  return Array.from(frame.querySelectorAll('*')).filter(
    (element) => resolvedStyle(element, { within }).transform === 'scale(1.07)'
  );
}
