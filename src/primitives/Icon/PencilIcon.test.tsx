import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { PencilIcon } from '@/primitives';

/**
 * 87, Continue edit, the refactor (issue #820): the pencil on the **Row edit
 * button**, from `prim.Icon.dc.html`: the body and the line across its tip,
 * both at 1.8 with round caps, in `currentColor`, so the ink is the button's
 * to choose.
 */
const BODY = 'M4 20h4L19 9a2.1 2.1 0 00-3-3L5 17v3z';
const TIP = 'M14.5 7.5l3 3';

function renderIcon(props: { size?: number; title?: string } = {}) {
  const { container } = render(<PencilIcon {...props} />);
  const svg = container.querySelector('svg');
  if (svg === null) {
    throw new Error('PencilIcon drew no svg');
  }
  return svg;
}

describe('PencilIcon', () => {
  it('draws the prototype’s pencil: its body, then its tip', () => {
    const paths = renderIcon().querySelectorAll('path');

    expect(Array.from(paths, (path) => path.getAttribute('d'))).toEqual([
      BODY,
      TIP,
    ]);
  });

  it('strokes both in currentColor at the prototype’s 1.8, with round caps', () => {
    const paths = Array.from(renderIcon().querySelectorAll('path'));

    for (const path of paths) {
      expect(path.getAttribute('stroke')).toBe('currentColor');
      expect(path.getAttribute('stroke-width')).toBe('1.8');
      expect(path.getAttribute('stroke-linecap')).toBe('round');
    }
    expect(paths[0].getAttribute('stroke-linejoin')).toBe('round');
  });

  it('renders at the size given, on the shared 24×24 frame', () => {
    const svg = renderIcon({ size: 16 });

    expect(svg.getAttribute('width')).toBe('16');
    expect(svg.getAttribute('height')).toBe('16');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it('is decorative unless titled', () => {
    expect(renderIcon().getAttribute('aria-hidden')).toBe('true');

    const titled = renderIcon({ title: 'Edit' });
    expect(titled.getAttribute('role')).toBe('img');
    expect(titled.querySelector('title')?.textContent).toBe('Edit');
  });
});
