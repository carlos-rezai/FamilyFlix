import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { theme } from '@/styles/theme';
import { VideoRefusal } from './VideoRefusal';

/**
 * The **Video refusal** (`mol.VideoRefusal.dc.html`): why a picked video was
 * not taken, then what to do about it, announced at once.
 */
describe('VideoRefusal', () => {
  it('is an alert saying why, then what a new video needs', () => {
    render(
      <ThemeProvider theme={theme}>
        <VideoRefusal />
      </ThemeProvider>
    );

    expect(screen.getByRole('alert').textContent).toMatch(
      /^That video isn’t in a linked folder\.\s*FamilyFlix plays videos from where they are, so a new video has to be inside a folder you have linked\./
    );
  });
});
