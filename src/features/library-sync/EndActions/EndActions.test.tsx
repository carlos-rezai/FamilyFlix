import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';
import { describe, expect, it, vi } from 'vitest';

import { theme } from '@/styles/theme';
import { EndActions } from './EndActions';

function renderActions(offersLibrary: boolean) {
  const onDone = vi.fn();
  const onViewLibrary = vi.fn();
  render(
    <ThemeProvider theme={theme}>
      <EndActions
        offersLibrary={offersLibrary}
        onDone={onDone}
        onViewLibrary={onViewLibrary}
      />
    </ThemeProvider>
  );
  return { onDone, onViewLibrary };
}

const names = () =>
  screen.getAllByRole('button').map((button) => button.textContent);

describe('EndActions', () => {
  it('draws Done alone with nothing new to view', () => {
    renderActions(false);

    expect(names()).toEqual(['Done']);
  });

  it('draws Done, then View library, each reporting its own press', async () => {
    const { onDone, onViewLibrary } = renderActions(true);
    expect(names()).toEqual(['Done', 'View library']);

    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(onViewLibrary).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: 'View library' }));
    expect(onViewLibrary).toHaveBeenCalledTimes(1);
  });
});
