import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import styled from 'styled-components';

import { animationOf } from './animationOf';

/** 93, Motion, the refactor (issue #909). */

const Shorthand = styled.div`
  animation: ffPopOut 140ms linear forwards;
`;
const Longhand = styled.div`
  animation: ffPopOut 140ms linear;
  animation-fill-mode: forwards;
`;

describe('animationOf', () => {
  it.each([
    ['in the shorthand', <Shorthand data-testid="drawn" />],
    ['on its own', <Longhand data-testid="drawn" />],
  ])('reads the fill mode written %s', (_where, element) => {
    render(element);

    expect(animationOf(screen.getByTestId('drawn'))).toBe(
      'ffPopOut 140ms linear forwards'
    );
  });

  it('is empty for an element that runs none', () => {
    render(<div data-testid="drawn" />);

    expect(animationOf(screen.getByTestId('drawn'))).toBe('');
  });
});
