import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import styled, { ThemeProvider } from 'styled-components';

import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';

import { exitAnimation } from './exitAnimation';

/** 93, Motion, the refactor (issue #909): how everything on an Exit goes. */

const { durFast, durSlow, easeIn, easeOut } = theme.motion;

describe('exitAnimation', () => {
  it.each(['ffFadeOut', 'ffPopOut', 'ffMenuOut', 'ffSnackOut'] as const)(
    'runs %s over durFast on easeIn in the arrival’s place, holding the last frame',
    (keyframes) => {
      const Leaving = styled.div`
        animation: ffPop ${durSlow} ${easeOut};

        ${exitAnimation(keyframes)}
      `;
      render(
        <ThemeProvider theme={theme}>
          <Leaving data-testid="leaving" />
        </ThemeProvider>
      );

      expect(resolvedStyle(screen.getByTestId('leaving')).animation).toBe(
        normCss(`${keyframes} ${durFast} ${easeIn} forwards`)
      );
    }
  );
});
