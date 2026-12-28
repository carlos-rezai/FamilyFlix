import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '@/styles/theme';
import { QuietNote } from './QuietNote';

const NOTE = 'TMDB refused the key. Details and posters were skipped.';

function renderNote(offersKey: boolean) {
  const onAddKey = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <QuietNote note={NOTE} offersKey={offersKey} onAddKey={onAddKey} />
    </ThemeProvider>
  );
  return onAddKey;
}

describe('QuietNote', () => {
  it('draws the note alone when no key would help', () => {
    renderNote(false);

    expect(screen.getByText(NOTE)).toBeDefined();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('ends in Add a key when one would', async () => {
    const onAddKey = renderNote(true);

    await userEvent.click(screen.getByRole('button', { name: 'Add a key' }));

    expect(onAddKey).toHaveBeenCalledTimes(1);
  });
});
