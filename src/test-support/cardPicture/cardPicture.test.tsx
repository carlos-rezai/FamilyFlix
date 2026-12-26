import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import styled, { ThemeProvider } from 'styled-components';

import {
  cardArt,
  cardFrame,
  cardRoot,
} from '@/styles/interactionStates/interactionStates';
import { theme } from '@/styles/theme';
import { resolvedStyle } from '../resolvedStyle/resolvedStyle';
import { RAISED_SHADOW, zoomedIn } from './cardPicture';

/** 93, Motion, the refactor (issue #909): what the card suites read. */

const Root = styled.div`
  ${cardRoot}
`;
const Frame = styled.div`
  ${cardFrame(Root)}
`;
const Art = styled.div`
  ${cardArt(Root)}
`;

function renderCard() {
  render(
    <ThemeProvider theme={theme}>
      <Root data-testid="root">
        <Frame data-testid="frame">
          <Art data-testid="art">
            <img alt="" />
          </Art>
          <span>Badge</span>
        </Frame>
      </Root>
    </ThemeProvider>
  );
  return {
    root: screen.getByTestId('root'),
    frame: screen.getByTestId('frame'),
    art: screen.getByTestId('art'),
  };
}

describe('RAISED_SHADOW', () => {
  it('is a raised card’s shadow, and not a resting one’s', () => {
    const { root, frame } = renderCard();
    const shadow = (hover: boolean) =>
      resolvedStyle(frame, { within: { element: root, hover } })['box-shadow'];

    expect(shadow(true)).toBe(RAISED_SHADOW);
    expect(shadow(false)).not.toBe(RAISED_SHADOW);
  });
});

describe('zoomedIn', () => {
  it('finds the art alone while the card is raised', () => {
    const { root, frame, art } = renderCard();

    expect(zoomedIn(frame, { element: root, hover: true })).toEqual([art]);
    expect(zoomedIn(frame, { element: root, focusVisible: true })).toEqual([
      art,
    ]);
  });

  it('finds nothing at rest', () => {
    const { root, frame } = renderCard();

    expect(zoomedIn(frame, { element: root })).toEqual([]);
  });
});
