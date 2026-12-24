import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';

import { ListIcon } from '@/primitives';

/**
 * 91, Player list, Phase 2 (issue #883): the **Player list** button's glyph,
 * three lines each led by a dot, from `feat.PlayerControls.dc.html`.
 */
const LINES = 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01';

function renderIcon(props: { size?: number; title?: string } = {}) {
  const { container } = render(<ListIcon {...props} />);
  const svg = container.querySelector('svg');
  if (svg === null) {
    throw new Error('ListIcon drew no svg');
  }
  return svg;
}

describe('ListIcon', () => {
  it('draws the prototype’s three lines and their dots, stroked at 2', () => {
    const path = renderIcon().querySelector('path');

    expect(path?.getAttribute('d')).toBe(LINES);
    expect(path?.getAttribute('stroke')).toBe('currentColor');
    expect(path?.getAttribute('stroke-width')).toBe('2');
    expect(path?.getAttribute('stroke-linecap')).toBe('round');
  });

  it('renders at the size given, on the shared 24×24 frame', () => {
    const svg = renderIcon({ size: 22 });

    expect(svg.getAttribute('width')).toBe('22');
    expect(svg.getAttribute('height')).toBe('22');
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
  });

  it('is decorative unless titled', () => {
    expect(renderIcon().getAttribute('aria-hidden')).toBe('true');
    expect(renderIcon({ title: 'Episodes' }).getAttribute('role')).toBe('img');
  });
});
