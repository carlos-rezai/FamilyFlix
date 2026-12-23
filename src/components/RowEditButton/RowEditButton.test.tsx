import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { RowEditButton, type RowEditButtonProps } from './RowEditButton';
import { theme } from '@/styles/theme';

/**
 * 87, Continue edit, Phase 2 (issue #816): the **Row edit button**, the pill
 * after a row's heading. Presentational: the caller owns the mode.
 */
function renderPill(props: Partial<RowEditButtonProps> = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <RowEditButton
        editing={false}
        rowName="Continue Watching"
        onClick={() => undefined}
        {...props}
      />
    </ThemeProvider>
  );
}

const pill = () => screen.getByRole('button');

describe('RowEditButton', () => {
  it('draws a pencil and Edit while off, named for what a press does', () => {
    renderPill();

    expect(pill().textContent).toBe('Edit');
    expect(pill().querySelector('svg')).not.toBeNull();
    expect(pill().getAttribute('aria-label')).toBe('Edit Continue Watching');
    expect(pill().getAttribute('aria-pressed')).toBe('false');
  });

  it('draws Done alone while editing, named for what a press does', () => {
    renderPill({ editing: true });

    expect(pill().textContent).toBe('Done');
    expect(pill().querySelector('svg')).toBeNull();
    expect(pill().getAttribute('aria-label')).toBe(
      'Done editing Continue Watching'
    );
    expect(pill().getAttribute('aria-pressed')).toBe('true');
  });

  it('names the row it is given', () => {
    renderPill({ rowName: 'Favorites' });

    expect(screen.getByRole('button', { name: 'Edit Favorites' })).toBeTruthy();
  });

  it.each([false, true])('is as wide while editing is %s', (editing) => {
    renderPill({ editing });

    expect(getComputedStyle(pill()).minWidth).toBe('92px');
  });

  it.each([false, true])('raises its press while editing is %s', (editing) => {
    const onClick = vi.fn();
    renderPill({ editing, onClick });

    fireEvent.click(pill());

    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
