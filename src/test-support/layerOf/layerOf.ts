/**
 * The layer `element` is drawn on: the `z-index` of its outermost ancestor
 * under the body that sets one, itself included. Of two things over the same
 * picture, the one on the higher layer is on top.
 *
 * Outermost, because a layer holds everything inside it: a menu's own
 * `z-index` counts only against what shares its bar.
 */
export function layerOf(element: Element): number {
  let layer = 0;
  for (
    let at: Element | null = element;
    at !== null && at !== document.body;
    at = at.parentElement
  ) {
    const own = Number.parseInt(getComputedStyle(at).zIndex, 10);
    if (!Number.isNaN(own)) {
      layer = own;
    }
  }
  return layer;
}
