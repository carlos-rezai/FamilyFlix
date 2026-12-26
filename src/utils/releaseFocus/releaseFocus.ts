/**
 * Lets go of the focus something inside `element` has: it falls to the page, as
 * it does when the element is removed. For what is still drawn on its **Exit**.
 * Focus anywhere else is left alone.
 */
export function releaseFocus(element: Element | null) {
  const active = document.activeElement;
  if (active instanceof HTMLElement && element?.contains(active)) {
    active.blur();
  }
}
