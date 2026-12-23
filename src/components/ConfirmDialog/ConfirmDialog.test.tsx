import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { ConfirmDialog } from './ConfirmDialog';
import { theme } from '@/styles/theme';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';

/**
 * 89, Playlists, Phase 9 (issue #849): `mol.ConfirmDialog`, an "are you sure"
 * for one press, its words from the caller. An `alertdialog` whose focus is on
 * the card, so a stray Enter does nothing.
 */

const HEADING = 'Delete “Friday”?';
const BODY = 'The titles in it stay in your library.';

function renderDialog(open = true) {
  const onConfirm = vi.fn();
  const onCancel = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <ConfirmDialog
        open={open}
        heading={HEADING}
        body={BODY}
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </ThemeProvider>
  );
  return { onConfirm, onCancel };
}

const card = () => screen.getByRole('alertdialog', { name: HEADING });
const button = (name: string) => within(card()).getByRole('button', { name });

describe('ConfirmDialog', () => {
  it('draws nothing while closed', () => {
    renderDialog(false);

    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByText(BODY)).toBeNull();
  });

  it('is a narrow alertdialog of its caller’s words, Cancel before the confirm', () => {
    renderDialog();

    expect(
      within(card()).getByRole('heading', { name: HEADING })
    ).toBeDefined();
    expect(within(card()).getByText(BODY)).toBeDefined();
    expect(
      within(card())
        .getAllByRole('button')
        .map(({ textContent }) => textContent)
    ).toEqual(['Cancel', 'Delete']);
    expect(resolvedStyle(card()).width).toBe('440px');
  });

  it('has its focus on the card, where a stray Enter or Space does nothing', async () => {
    const { onConfirm, onCancel } = renderDialog();

    expect(document.activeElement).toBe(card());
    await userEvent.keyboard('{Enter} ');

    expect(onConfirm).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('confirms on its button alone', async () => {
    const { onConfirm, onCancel } = renderDialog();

    await userEvent.click(screen.getByText(BODY));
    expect(onConfirm).not.toHaveBeenCalled();
    await userEvent.click(button('Delete'));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it.each<[string, () => Promise<void>]>([
    ['Cancel', () => userEvent.click(button('Cancel'))],
    ['Escape', async () => void (await userEvent.keyboard('{Escape}'))],
    [
      'a press on the scrim',
      () => userEvent.click(card().parentElement as HTMLElement),
    ],
  ])('cancels on %s', async (_, leave) => {
    const { onConfirm, onCancel } = renderDialog();

    await leave();

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('is reached and confirmed by keyboard', async () => {
    const { onConfirm } = renderDialog();
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(button('Cancel'));
    await user.tab();
    expect(document.activeElement).toBe(button('Delete'));
    await user.keyboard('{Enter}');

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
