import { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { PlaylistNameModal } from './PlaylistNameModal';
import { theme } from '@/styles/theme';

/**
 * 89, Playlists, Phase 2 (issue #837): `mol.PlaylistNameModal`, naming a new
 * playlist. The field has focus as it opens, Enter in it accepts, Escape
 * leaves, and what is wrong with a name is announced under the field.
 */

const BLANK = 'Give the playlist a name.';

interface HostProps {
  open?: boolean;
  error?: string;
  onConfirm?: () => void;
  onCancel?: () => void;
}

/** The dialog as its caller holds it: the name is the caller's. */
function Host({
  open = true,
  error = '',
  onConfirm = () => undefined,
  onCancel = () => undefined,
}: HostProps) {
  const [value, setValue] = useState('');

  return (
    <ThemeProvider theme={theme}>
      <PlaylistNameModal
        open={open}
        mode="create"
        value={value}
        error={error}
        onInput={setValue}
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    </ThemeProvider>
  );
}

const field = () =>
  screen.getByRole<HTMLInputElement>('textbox', { name: 'Playlist name' });

describe('PlaylistNameModal', () => {
  it('draws nothing while closed', () => {
    render(<Host open={false} />);

    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is a dialog named New playlist, over what a name is for', () => {
    render(<Host />);

    expect(screen.getByRole('dialog', { name: 'New playlist' })).toBeDefined();
    expect(screen.getByRole('heading', { name: 'New playlist' })).toBeDefined();
    expect(
      screen.getByText(
        'Name it now; add titles next. You can change both later.'
      )
    ).toBeDefined();
  });

  it('has focus on the field as it opens, so typing names it', async () => {
    render(<Host />);

    expect(document.activeElement).toBe(field());
    await userEvent.keyboard('Friday');
    expect(field().value).toBe('Friday');
  });

  it('accepts on Enter in the field, once', async () => {
    const onConfirm = vi.fn();
    render(<Host onConfirm={onConfirm} />);

    await userEvent.type(field(), 'Friday{Enter}');

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('accepts on Create, which is enabled with no name too', async () => {
    const onConfirm = vi.fn();
    render(<Host onConfirm={onConfirm} />);

    await userEvent.click(screen.getByRole('button', { name: 'Create' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('leaves on Escape, and on Cancel', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<Host onConfirm={onConfirm} onCancel={onCancel} />);

    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('leaves, and accepts nothing, on Enter over Cancel', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(<Host onConfirm={onConfirm} onCancel={onCancel} />);
    const user = userEvent.setup();

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Cancel' })
    );
    await user.keyboard('{Enter}');

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('announces what is wrong in a region that was there before it', () => {
    const { rerender } = render(<Host />);
    const region = screen
      .getByRole('dialog')
      .querySelector('[aria-live="polite"]');
    expect(region).not.toBeNull();
    expect(region?.textContent).toBe('');

    rerender(<Host error={BLANK} />);

    expect(region?.textContent).toBe(BLANK);
    expect(region?.isConnected).toBe(true);
  });
});
