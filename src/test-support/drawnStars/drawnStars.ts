/**
 * The `StarIcon`'s star (COMPONENT-SPEC §3a, log 83): traced from the `★`
 * glyph on the 24×24 box, its left and right points on the box's edges, so a
 * share of the box is that share of the star you see.
 */
export const STAR_PATH =
  'M12 0.59L14.83 9.31L24 9.31L16.58 14.69L19.42 23.41L12 18.02L4.58 23.41L7.42 14.69L0 9.31L9.17 9.31Z';

/** Every drawn star under `root`, left to right: each SVG that draws the star. */
export function drawnStars(root: ParentNode): SVGSVGElement[] {
  return Array.from(root.querySelectorAll('svg')).filter((svg) =>
    Array.from(svg.querySelectorAll('path')).some(
      (path) => path.getAttribute('d') === STAR_PATH
    )
  );
}

/** A gradient stop's offset in percent, written as `70%` or as `0.7`. */
function offsetPercent(stop: Element): number {
  const offset = stop.getAttribute('offset') ?? '';
  return offset.endsWith('%') ? parseFloat(offset) : parseFloat(offset) * 100;
}

/**
 * The gradient one star is painted by: the one its path's `fill` points at,
 * looked up inside the star itself.
 */
export function starGradient(star: SVGSVGElement): Element {
  const path = Array.from(star.querySelectorAll('path')).find(
    (candidate) => candidate.getAttribute('d') === STAR_PATH
  );
  const reference = /^url\(#(.+)\)$/.exec(path?.getAttribute('fill') ?? '');
  if (reference === null) throw new Error('the star is painted by no url()');

  const gradient = Array.from(star.querySelectorAll('linearGradient')).find(
    (candidate) => candidate.getAttribute('id') === reference[1]
  );
  if (gradient === undefined) {
    throw new Error(`the star holds no gradient #${reference[1]}`);
  }
  return gradient;
}

/**
 * How full one star is drawn, 0–100: the offset its gradient's two stops share,
 * the hard left-to-right split between the filled share and the rest.
 */
export function starFilled(star: SVGSVGElement): number {
  const stops = Array.from(starGradient(star).querySelectorAll('stop'));
  if (stops.length !== 2) {
    throw new Error(`the star's gradient has ${stops.length} stops, not two`);
  }
  const [filled, rest] = stops.map(offsetPercent);
  if (filled !== rest) {
    throw new Error(
      `the stops sit apart (${filled}%, ${rest}%): no hard split`
    );
  }
  return filled;
}

/** How full each drawn star under `root` is, left to right. */
export function starFills(root: ParentNode): number[] {
  return drawnStars(root).map(starFilled);
}
