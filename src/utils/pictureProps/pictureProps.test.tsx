import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';

import { pictureProps } from './pictureProps';

/** 93, Motion, the refactor (issue #909): a leaving thing is only a picture. */
describe('pictureProps', () => {
  function renderWith(leaving: boolean) {
    render(<div data-testid="drawn" {...pictureProps(leaving)} />);
    return screen.getByTestId('drawn');
  }

  it('makes what is leaving inert, and hides it from assistive technology', () => {
    const drawn = renderWith(true);

    expect(drawn.hasAttribute('inert')).toBe(true);
    expect(drawn.getAttribute('aria-hidden')).toBe('true');
  });

  it('puts neither on what is not', () => {
    const drawn = renderWith(false);

    expect(drawn.hasAttribute('inert')).toBe(false);
    expect(drawn.hasAttribute('aria-hidden')).toBe(false);
  });
});
