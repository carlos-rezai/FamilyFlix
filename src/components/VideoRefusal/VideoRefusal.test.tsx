import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { theme } from '@/styles/theme';
import { VideoRefusal } from './VideoRefusal';

/**
 * The **Video refusal** (`mol.VideoRefusal.dc.html`): why a picked video was
 * not taken, then what to do about it, announced at once.
 */
describe('VideoRefusal', () => {
  const draw = (onOpenSettings = () => undefined as void) =>
    render(
      <ThemeProvider theme={theme}>
        <VideoRefusal onOpenSettings={onOpenSettings} />
      </ThemeProvider>
    );

  it('is an alert saying why, then what a new video needs', () => {
    draw();

    expect(screen.getByRole('alert').textContent).toMatch(
      /^That video isn’t in a linked folder\.\s*FamilyFlix plays videos from where they are, so a new video has to be inside a folder you have linked\./
    );
  });

  it('ends on the link to Settings, inside the alert', async () => {
    const onOpenSettings = vi.fn();
    draw(onOpenSettings);

    await userEvent.click(
      within(screen.getByRole('alert')).getByRole('button', {
        name: 'Link a folder in Settings',
      })
    );

    expect(onOpenSettings).toHaveBeenCalledOnce();
  });
});
