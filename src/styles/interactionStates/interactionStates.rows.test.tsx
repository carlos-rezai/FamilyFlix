import { describe, it, expect } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import styled, { ThemeProvider } from 'styled-components';

import {
  normCss,
  resolvedStyle,
  type StyleState,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { shippingSourcesMatching } from '@/test-support/shippingSources/shippingSources';
import { theme } from '@/styles/theme';

import { rowCard } from './interactionStates';

/**
 * 93, Motion, Phase 4 (issue #902): the **Row card**'s fragment. A row as wide
 * as its page answers with its shadow and its edge, and never moves.
 */

const REST = normCss('0 6px 20px rgba(0,0,0,.35)');
const RAISED = normCss('0 14px 34px rgba(0,0,0,.5)');

/** A row on the fragment, read in `state`. */
function read(state: StyleState = {}): Record<string, string> {
  cleanup();
  const Row = styled.div`
    ${rowCard}
  `;
  render(
    <ThemeProvider theme={theme}>
      <Row data-testid="row" />
    </ThemeProvider>
  );
  return resolvedStyle(screen.getByTestId('row'), state);
}

describe('rowCard', () => {
  it('rests on the 0 6px 20px shadow', () => {
    expect(read()['box-shadow']).toBe(REST);
  });

  it('eases its shadow and its edge at durHover on easeOut', () => {
    const { durHover, easeOut } = theme.motion;

    for (const property of ['box-shadow', 'border-color']) {
      expect(read().transition ?? '').toContain(
        normCss(`${property} ${durHover} ${easeOut}`)
      );
    }
  });

  it('deepens its shadow and draws the accent line under the pointer, unmoved', () => {
    const hover = read({ hover: true });

    expect(hover['box-shadow']).toBe(RAISED);
    expect(hover['border-color']).toBe(normCss(theme.colors.accentLine));
    expect(hover.transform).toBeUndefined();
  });

  it('returns to the resting shadow under a press, in durInstant, unmoved', () => {
    const press = read({ hover: true, active: true });

    expect(press['box-shadow']).toBe(REST);
    expect(press['transition-duration']).toBe(theme.motion.durInstant);
    expect(press.transform).toBeUndefined();
  });

  it('draws the 2px focusRing outline 4px out under keyboard focus alone', () => {
    const focus = read({ focusVisible: true });

    expect(focus.outline).toBe(normCss(`2px solid ${theme.colors.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
    expect(read({ focus: true }).outline).toBeUndefined();
  });

  it('leaves nothing of the lift it replaces in the shipping tree', () => {
    expect(shippingSourcesMatching('src', /cardLift|heldDown/)).toEqual([]);
  });
});
