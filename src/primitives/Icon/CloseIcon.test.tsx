import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { CloseIcon } from '@/primitives';

/**
 * 87, Continue edit, the refactor (issue #820): the ✕ on the Continue card's
 * _Remove_, from `mol.ContinueCard.dc.html`: one path of two strokes, at 2.4
 * with round caps, in `currentColor`, so the ink is the button's to choose.
 */
const CROSS = 'M6 6l12 12M18 6L6 18';

function renderIcon(props: { size?: number; title?: string } = {}) {
  const { container } = render(<CloseIcon {...props} />);
  const svg = container.querySelector('svg');
  if (svg === null) {
    throw new Error('CloseIcon drew no svg');
  }
  return svg;
}

describe('CloseIcon', () => {
  it('draws the prototype’s ✕', () => {
    const paths = renderIcon().querySelectorAll('path');

    expect(Array.from(paths, (path) => path.getAttribute('d'))).toEqual([
      CROSS,
    ]);
  });

  it('strokes in currentColor at the prototype’s 2.4, with round caps', () => {
    const path = renderIcon().querySelector('path');

    expect(path?.getAttribute('stroke')).toBe('currentColor');
    expect(path?.getAttribute('stroke-width')).toBe('2.4');
    expect(path?.getAttribute('stroke-linecap')).toBe('round');
  });

  it('renders at the size given, on the shared 24×24 frame', () => {
    const svg = renderIcon({ size: 18 });

    expect(svg.getAttribute('width')).toBe('18');
    expect(svg.getAttribute('height')).toBe('18');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it('is decorative unless titled', () => {
    expect(renderIcon().getAttribute('aria-hidden')).toBe('true');

    const titled = renderIcon({ title: 'Remove' });
    expect(titled.getAttribute('role')).toBe('img');
    expect(titled.querySelector('title')?.textContent).toBe('Remove');
  });
});
