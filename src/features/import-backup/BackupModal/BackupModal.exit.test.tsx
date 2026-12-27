import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { BackupModal } from './BackupModal';
import { theme } from '@/styles/theme';
import type { BackupResult, BackupSummary } from '@/types';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { EXIT_MS } from '@/hooks/useExit/useExit';

/**
 * 93, Motion, Phase 6 (issue #904): the **Backup dialog** changes its face by
 * its props, so its **Exit** must hold the one it had: **Backup ready** leaves
 * as Backup ready, and the idle face with what was typed in it. The clock is
 * faked, so the Exit can be looked at while it runs.
 */

const SUMMARY: BackupSummary = {
  movieCount: 3,
  seriesCount: 1,
  episodeCount: 8,
  defaultDestination: 'E:\\Movies',
  defaultName: 'familyflix-collection',
};
const WRITTEN: BackupResult = {
  folder: 'E:\\Movies\\familyflix-collection',
  movieCount: 3,
  seriesCount: 1,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    'fetch',
    vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      Promise.resolve(
        init?.method === 'POST' ? createdResponse(WRITTEN) : okResponse(SUMMARY)
      )
    )
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Host() {
  const [open, setOpen] = useState(false);
  return (
    <ThemeProvider theme={theme}>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <BackupModal open={open} onClose={() => setOpen(false)} />
    </ThemeProvider>
  );
}

const dialog = () => screen.getByRole('dialog');
const saveTo = () =>
  within(dialog()).getByRole<HTMLInputElement>('textbox', { name: /Save to/ });

async function press(name: string) {
  fireEvent.click(screen.getByRole('button', { name }));
  await advanceClock(0);
}

/** The one card drawn, leaving or not. */
function card(): HTMLElement {
  const cards = document.querySelectorAll<HTMLElement>('[role="dialog"]');
  expect(cards).toHaveLength(1);
  return cards[0];
}

describe('BackupModal: leaving as the face it had', () => {
  it('leaves Backup ready as Backup ready, at its size', async () => {
    render(<Host />);
    await press('Open');
    await press('Back up library');
    expect(dialog().getAttribute('aria-label')).toBe('Backup ready');
    const words = dialog().textContent;
    const { width } = resolvedStyle(dialog());

    await press('Done');

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(card().getAttribute('aria-label')).toBe('Backup ready');
    expect(card().textContent).toBe(words);
    expect(resolvedStyle(card()).width).toBe(width);

    await advanceClock(EXIT_MS);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });

  it('leaves the idle face with what was typed', async () => {
    render(<Host />);
    await press('Open');
    fireEvent.change(saveTo(), { target: { value: 'F:\\Backup' } });
    const words = dialog().textContent;

    await press('Cancel');

    expect(card().textContent).toBe(words);
    expect(
      Array.from(card().querySelectorAll('input'), (input) => input.value)
    ).toContain('F:\\Backup');
  });

  it('opens again during its Exit on the idle face', async () => {
    render(<Host />);
    await press('Open');
    await press('Back up library');
    await press('Done');
    expect(card().getAttribute('aria-label')).toBe('Backup ready');

    await press('Open');

    expect(screen.getByRole('dialog', { name: 'Back up library' })).toBe(
      card()
    );
    expect(card().contains(document.activeElement)).toBe(true);
  });
});
