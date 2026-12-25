import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ProgressBar } from './ProgressBar';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';

function renderBar(props: Parameters<typeof ProgressBar>[0]) {
  return render(
    <ThemeProvider theme={theme}>
      <ProgressBar {...props} />
    </ThemeProvider>
  );
}

describe('ProgressBar', () => {
  it('exposes the clamped percent on the determinate bar', () => {
    const { getByRole } = renderBar({ percent: 150 });
    expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
  });

  it('omits aria-valuenow when indeterminate', () => {
    const { getByRole } = renderBar({ indeterminate: true });
    expect(getByRole('progressbar').getAttribute('aria-valuenow')).toBeNull();
  });
});

/** 93, Motion, Phase 2 (issue #900). */
describe('ProgressBar: how it moves', () => {
  it('grows its fill at durBase on easeOut', () => {
    const { getByRole } = renderBar({ percent: 40 });

    const fill = getByRole('progressbar').firstElementChild as Element;
    expect(resolvedStyle(fill).transition).toBe(
      normCss(`width ${theme.motion.durBase} ${theme.motion.easeOut}`)
    );
  });

  it('keeps the indeterminate loop its own time', () => {
    const { getByRole } = renderBar({ indeterminate: true });

    const fill = getByRole('progressbar').firstElementChild as Element;
    expect(resolvedStyle(fill).animation).toBe(
      'ffIndeterminate 1.25s ease-in-out infinite'
    );
  });
});
