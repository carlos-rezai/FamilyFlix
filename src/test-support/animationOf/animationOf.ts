import { resolvedStyle } from '../resolvedStyle/resolvedStyle';

/**
 * The animation an element runs, its fill mode after it however it was written:
 * in the shorthand, or as `animation-fill-mode`. Empty when it runs none.
 */
export function animationOf(element: Element): string {
  const style = resolvedStyle(element);
  return `${style['animation'] ?? ''} ${style['animation-fill-mode'] ?? ''}`.trim();
}
