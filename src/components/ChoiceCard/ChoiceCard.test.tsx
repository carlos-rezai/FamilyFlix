import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { ChoiceCard, type ChoiceCardProps } from './ChoiceCard';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 14 — Export, Phase 1: "the tracer bullet" (issue #137).
 *
 * One selectable **Backup format** in the **Backup dialog**, from
 * `feat.ExportModal.dc.html`, on the `StatTile` pattern: a label, a line under
 * it and an 18px radio dot, on the accent-soft fill when selected. A
 * `role="radio"` button — the two sit in a `role="radiogroup"` named _Format_
 * that the dialog draws around them. The card knows nothing of the backup: it
 * draws a label, a line and whether it is the chosen one, and says when it is
 * pressed.
 *
 * 41 — Link or copy, Slice 3 (issue #343): renamed from `FormatCard` on its
 * second caller, the **Import mode**, its pixels and this suite unchanged; its
 * props read `label`, `line`, `checked`, `onSelect` (COMPONENT-SPEC).
 */
function renderCard(props: Partial<ChoiceCardProps> = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <div role="radiogroup" aria-label="Format">
        <ChoiceCard
          label="CSV"
          line="Plain comma-separated. Opens anywhere."
          checked={false}
          onSelect={() => undefined}
          {...props}
        />
      </div>
    </ThemeProvider>
  );
}

const radio = () => screen.getByRole('radio', { name: /CSV/ });

const ACCENT_SOFT_FILL = 'rgba(217, 122, 78, 0.14)';

describe('ChoiceCard', () => {
  it('renders the label and the line', () => {
    renderCard();

    expect(screen.getByText('CSV')).toBeDefined();
    expect(
      screen.getByText('Plain comma-separated. Opens anywhere.')
    ).toBeDefined();
  });

  it('is a radio, inside the group named Format', () => {
    renderCard();

    const group = screen.getByRole('radiogroup', { name: 'Format' });
    expect(within(group).getByRole('radio', { name: /CSV/ })).toBeDefined();
  });

  it('is a button, so a press does not submit anything', () => {
    renderCard();

    expect(radio().tagName).toBe('BUTTON');
    expect(radio().getAttribute('type')).toBe('button');
  });

  it('is unchecked when not selected', () => {
    renderCard({ checked: false });

    expect(radio().getAttribute('aria-checked')).toBe('false');
  });

  it('is checked when selected', () => {
    renderCard({ checked: true });

    expect(radio().getAttribute('aria-checked')).toBe('true');
  });

  it('calls onSelect on press', () => {
    const onSelect = vi.fn();
    renderCard({ onSelect });

    fireEvent.click(radio());

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('calls onSelect on press even when already selected — the choice is idempotent', () => {
    const onSelect = vi.fn();
    renderCard({ checked: true, onSelect });

    fireEvent.click(radio());

    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it('sits on the accent-soft fill when selected', () => {
    renderCard({ checked: true });

    expect(getComputedStyle(radio()).backgroundColor).toBe(ACCENT_SOFT_FILL);
  });

  it('does not sit on the accent-soft fill when not selected', () => {
    renderCard({ checked: false });

    expect(getComputedStyle(radio()).backgroundColor).not.toBe(
      ACCENT_SOFT_FILL
    );
  });

  it('draws whichever label and line it is given', () => {
    renderCard({
      label: 'Excel',
      line: '.xlsx workbook with a header row.',
    });

    expect(screen.getByRole('radio', { name: /Excel/ })).toBeDefined();
    expect(screen.getByText('.xlsx workbook with a header row.')).toBeDefined();
  });
});

/**
 * 48 — Add a show folder, Phase 2 (issue #418): graduated to `components/`
 * on its third caller, the **Movie form**'s add, and gains `disabled` — a
 * card that can't be chosen, its line still drawn, a press handed back to no
 * one.
 */
describe('ChoiceCard — disabled', () => {
  const isDisabled = (element: HTMLElement) =>
    element.hasAttribute('disabled') ||
    element.getAttribute('aria-disabled') === 'true';

  it('is marked disabled and still draws its line', () => {
    renderCard({
      label: 'Link',
      line: 'Only for files inside one of your library folders.',
      disabled: true,
    });

    const card = screen.getByRole('radio', { name: /Link/ });
    expect(isDisabled(card)).toBe(true);
    expect(
      within(card).getByText(
        'Only for files inside one of your library folders.'
      )
    ).toBeDefined();
  });

  it('cannot be selected: a press calls nothing', () => {
    const onSelect = vi.fn();
    renderCard({ disabled: true, onSelect });

    fireEvent.click(radio());

    expect(onSelect).not.toHaveBeenCalled();
  });

  it('is not marked disabled by default', () => {
    renderCard();

    expect(isDisabled(radio())).toBe(false);
  });
});

/**
 * 94, Library sync, Phase 19 (issue #931): by keyboard the card wears the
 * **Focus ring** every **Control** does (COMPONENT-SPEC §2a), chosen or not.
 */
describe('ChoiceCard: reached by keyboard', () => {
  it.each([true, false])('wears the Focus ring, chosen %s', (checked) => {
    renderCard({ checked });

    const focus = resolvedStyle(radio(), { focusVisible: true });
    expect(focus['box-shadow'] ?? 'none').toContain(
      normCss(`0 0 0 3px ${theme.colors.focusRing}`)
    );
    expect(focus.outline).toBe('none');
  });

  it('wears no ring under a click', () => {
    renderCard();

    expect(
      resolvedStyle(radio(), { focus: true })['box-shadow'] ?? 'none'
    ).not.toContain(normCss(theme.colors.focusRing));
  });
});
