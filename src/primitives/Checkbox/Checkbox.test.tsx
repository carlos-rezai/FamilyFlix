import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

// Imported through the category barrel, the way the Library tree imports it:
// there is no per-unit barrel, so this is the whole public surface.
import { Checkbox, type CheckboxProps } from '@/primitives';
import { theme } from '@/styles/theme';

/**
 * 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
 *
 * The tri-state tick from `prim.Checkbox.dc.html`, per COMPONENT-SPEC: a
 * real `<button role="checkbox">` whose `aria-checked` reads `true`, `false`
 * or `mixed`. `{ checked: boolean | 'mixed', label, onChange, disabled? }`:
 * `label` is its accessible name and draws no visible text; a press reaches
 * `onChange`, never while disabled.
 */

function renderCheckbox(props: Partial<CheckboxProps> = {}) {
  const onChange = props.onChange ?? vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <Checkbox
        checked={props.checked ?? false}
        label={props.label ?? 'Pick “Heat”'}
        {...props}
        onChange={onChange}
      />
    </ThemeProvider>
  );
  return { onChange };
}

const box = () => screen.getByRole('checkbox');

describe('Checkbox — the three states', () => {
  it('reads aria-checked false, unticked', () => {
    renderCheckbox({ checked: false });

    expect(box().getAttribute('aria-checked')).toBe('false');
  });

  it('reads aria-checked true, ticked', () => {
    renderCheckbox({ checked: true });

    expect(box().getAttribute('aria-checked')).toBe('true');
  });

  it('reads aria-checked mixed, some of its titles ticked', () => {
    renderCheckbox({ checked: 'mixed' });

    expect(box().getAttribute('aria-checked')).toBe('mixed');
  });

  it('is a real button', () => {
    renderCheckbox();

    expect(box().tagName).toBe('BUTTON');
    expect(box().getAttribute('type')).toBe('button');
  });
});

describe('Checkbox — the label', () => {
  it('names the tick by its label', () => {
    renderCheckbox({ label: 'Pick all 3 titles in D:\\Movies' });

    expect(
      screen.getByRole('checkbox', { name: 'Pick all 3 titles in D:\\Movies' })
    ).toBeDefined();
  });

  it('draws no visible text', () => {
    renderCheckbox({ label: 'Pick “Heat”' });

    expect(box().textContent).toBe('');
  });
});

describe('Checkbox — a press', () => {
  it('reaches onChange once', () => {
    const { onChange } = renderCheckbox({ checked: false });

    fireEvent.click(box());

    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('reaches onChange from mixed too', () => {
    const { onChange } = renderCheckbox({ checked: 'mixed' });

    fireEvent.click(box());

    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('Checkbox — disabled', () => {
  it('is disabled', () => {
    renderCheckbox({ disabled: true });

    expect(box()).toHaveProperty('disabled', true);
  });

  it('never reaches onChange', () => {
    const { onChange } = renderCheckbox({ disabled: true });

    fireEvent.click(box());

    expect(onChange).not.toHaveBeenCalled();
  });

  it('still reads its state', () => {
    renderCheckbox({ disabled: true, checked: 'mixed' });

    expect(box().getAttribute('aria-checked')).toBe('mixed');
  });
});
