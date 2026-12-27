import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { EnrichCheckCard, type EnrichCheckCardProps } from '@/components';
import { theme } from '@/styles/theme';

/**
 * 30 — Library folders, Phase 4: "the Sync over folders" (issue #271).
 *
 * _Also fetch metadata and posters from TMDB_, extracted from `ImportSetup` on
 * its second caller — the Library folders page's group **Scan** — and drawn as
 * `feat.ImportFlow.dc.html` draws it: a `<label>` card over the one native
 * checkbox, clipped by `visuallyHidden` so it keeps its place in the tab
 * order, the 22px box first in it, the 15px label and the 13px hint under it.
 * The hint is chosen by whether a TMDB key is stored. Controlled: `checked`,
 * `keySet` and `onToggle` are handed in.
 *
 * 45 — Add and sync (issue #394): graduated to `components/` on `FieldDiff`'s
 * precedent, now that the Movie form draws it too, and re-exported from the
 * barrel. It gains `keyedHint`, the hint drawn while a key is stored — each
 * caller's own sentence. The key-less hint stays the card's own.
 */

const LABEL = 'Also fetch metadata and posters from TMDB';
const HINT_WITH_KEY =
  'Runs straight after the import, over everything it brings in. Needs the internet.';
const FORM_HINT =
  'Runs straight after the save, over this title. Needs the internet.';
const HINT_WITHOUT_KEY =
  'Needs a TMDB key. Add one under Settings → Network first.';

function renderCard(props: Partial<EnrichCheckCardProps> = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <EnrichCheckCard
        checked={false}
        keySet={true}
        keyedHint={HINT_WITH_KEY}
        onToggle={() => undefined}
        {...props}
      />
    </ThemeProvider>
  );
}

const checkbox = () =>
  screen.getByRole('checkbox', { name: new RegExp(LABEL) }) as HTMLInputElement;
const card = () => {
  const label = checkbox().closest('label');
  if (label === null) throw new Error('no card around the checkbox');
  return label;
};
const box = () => card().firstElementChild as HTMLElement;

describe('EnrichCheckCard — the box', () => {
  it('draws one checkbox named by its label', () => {
    renderCard();

    expect(screen.getAllByRole('checkbox')).toHaveLength(1);
    expect(screen.getByText(LABEL)).toBeDefined();
  });

  it('is unticked when unchecked and ticked when checked', () => {
    const { unmount } = renderCard({ checked: false });
    expect(checkbox().checked).toBe(false);
    expect(box().textContent).toBe('');
    unmount();

    renderCard({ checked: true });
    expect(checkbox().checked).toBe(true);
    expect(box().textContent).toBe('✓');
  });

  it('reports a press on the card', () => {
    const onToggle = vi.fn();
    renderCard({ onToggle });

    fireEvent.click(card());

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('toggles on Space, as a checkbox does', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    renderCard({ onToggle });
    checkbox().focus();

    await user.keyboard(' ');

    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  it('keeps the native checkbox clipped rather than out of the tree', () => {
    renderCard();

    const style = getComputedStyle(checkbox());
    expect(style.display).not.toBe('none');
    expect(style.position).toBe('absolute');
    expect(style.width).toBe('1px');
  });
});

describe('EnrichCheckCard — the hint', () => {
  it('reads the with-key hint when a key is stored', () => {
    renderCard({ keySet: true });

    expect(screen.getByText(HINT_WITH_KEY)).toBeDefined();
    expect(screen.queryByText(HINT_WITHOUT_KEY)).toBeNull();
  });

  it('reads whichever keyed hint its caller hands it', () => {
    renderCard({ keySet: true, keyedHint: FORM_HINT });

    expect(screen.getByText(FORM_HINT)).toBeDefined();
    expect(screen.queryByText(HINT_WITH_KEY)).toBeNull();
    expect(screen.queryByText(HINT_WITHOUT_KEY)).toBeNull();
  });

  it('keeps its own without-key hint whatever keyed hint it is handed', () => {
    renderCard({ keySet: false, keyedHint: FORM_HINT });

    expect(screen.getByText(HINT_WITHOUT_KEY)).toBeDefined();
    expect(screen.queryByText(FORM_HINT)).toBeNull();
  });

  it('reads the without-key hint when none is', () => {
    renderCard({ keySet: false });

    expect(screen.getByText(HINT_WITHOUT_KEY)).toBeDefined();
    expect(screen.queryByText(HINT_WITH_KEY)).toBeNull();
  });
});

describe('EnrichCheckCard — drawn as the prototype draws it', () => {
  it('is the surface card: 14px 16px padding, a soft border, 10px corners', () => {
    renderCard();
    const style = getComputedStyle(card());

    expect(style.display).toBe('flex');
    expect(style.paddingTop).toBe('14px');
    expect(style.paddingLeft).toBe('16px');
    expect(style.backgroundColor).toBe('rgb(33, 27, 21)');
    expect(style.borderTopColor).toBe('rgb(44, 36, 27)');
    expect(style.borderRadius).toBe('10px');
    expect(style.cursor).toBe('pointer');
  });

  it('draws the label at 15px 600 in the text colour, and the hint at 13px in the faint one', () => {
    renderCard();
    const label = getComputedStyle(screen.getByText(LABEL));
    const hint = getComputedStyle(screen.getByText(HINT_WITH_KEY));

    expect(label.fontSize).toBe('15px');
    expect(label.fontWeight).toBe('600');
    expect(label.color).toBe('rgb(243, 236, 224)');
    expect(hint.fontSize).toBe('13px');
    expect(hint.color).toBe('rgb(133, 122, 104)');
  });

  it('draws the unticked box 22px, 6px corners, a 2px faint border and no fill', () => {
    renderCard({ checked: false });
    const style = getComputedStyle(box());

    expect(style.width).toBe('22px');
    expect(style.height).toBe('22px');
    expect(style.borderRadius).toBe('6px');
    expect(style.borderTopWidth).toBe('2px');
    expect(style.borderTopColor).toBe('rgb(133, 122, 104)');
    expect(style.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });

  it('fills the ticked box with the accent', () => {
    renderCard({ checked: true });

    expect(getComputedStyle(box()).backgroundColor).toBe('rgb(217, 122, 78)');
  });
});
