/**
 * The nearest vertical scroller `element` sits in, itself included: the box
 * whose content moves when the wheel turns over it. Throws when there is none.
 */
export function scrollerAround(element: HTMLElement): HTMLElement {
  for (
    let node: HTMLElement | null = element;
    node !== null;
    node = node.parentElement
  ) {
    if (['auto', 'scroll'].includes(getComputedStyle(node).overflowY)) {
      return node;
    }
  }
  throw new Error('No vertical scroller around the element');
}

/** What that scroller holds for its scrollbar, `''` when it holds nothing. */
export function gutterAround(element: HTMLElement): string {
  return getComputedStyle(scrollerAround(element)).getPropertyValue(
    'scrollbar-gutter'
  );
}
