import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

import { BackupModal } from './BackupModal';
import { theme } from '@/styles/theme';
import type { BackupField, BackupResult, BackupSummary } from '@/types';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { heldFetch } from '@/test-support/heldFetch/heldFetch';
import { resolvedStyle } from '@/test-support/resolvedStyle/resolvedStyle';
import { visibleLabel } from '@/test-support/visibleLabel/visibleLabel';

/**
 * 94, Library sync, Phase 18 (issue #930): the **Backup dialog** by keyboard
 * and by ear (stories 82 to 84).
 *
 * Its button, _Cancel_ and _Done_ are reached by Tab, draw the focus ring and
 * answer Enter; a refusal under either field is an `alert`; and _Backing up…_
 * keeps its words, in its polite live region, while reduced motion lets
 * nothing turn or sweep. The live region's own timing is
 * `BackupModal.busyBackup`'s.
 */

const NAME = 'familyflix-collection_27-12-2026';

const SUMMARY: BackupSummary = {
  movieCount: 3,
  seriesCount: 1,
  episodeCount: 8,
  defaultDestination: 'E:\\Movies',
  defaultName: NAME,
};

const WRITTEN: BackupResult = {
  folder: `E:\\Movies\\${NAME}`,
  movieCount: 3,
  seriesCount: 1,
};

/** A 400 carrying the route's one sentence and the field it is about. */
function refused(field: BackupField, error: string): Response {
  return {
    ok: false,
    status: 400,
    json: () => Promise.resolve({ error, field }),
  } as unknown as Response;
}

const { respond } = heldFetch((_url, init) =>
  init?.method === 'POST' ? undefined : okResponse(SUMMARY)
);

afterEach(() => {
  vi.useRealTimers();
});

/** The dialog open, its summary landed. */
async function renderDialog(onClose: () => void = () => undefined) {
  render(
    <ThemeProvider theme={theme}>
      <BackupModal open onClose={onClose} />
    </ThemeProvider>
  );
  await act(async () => undefined);
  await act(async () => undefined);
}

const dialog = () => screen.getByRole('dialog');
const button = (name: string) => within(dialog()).getByRole('button', { name });

/** Tabs to a control, which must draw the focus ring once it is reached. */
async function tabTo(control: HTMLElement): Promise<void> {
  for (let step = 0; step < 30; step += 1) {
    if (document.activeElement === control) {
      expect(
        resolvedStyle(control, { focusVisible: true })['box-shadow']
      ).toContain('0 0 0 3px');
      return;
    }
    await userEvent.tab();
  }
  throw new Error(`never reached by Tab: ${control.textContent}`);
}

describe('BackupModal: by keyboard alone', () => {
  it('backs up from Enter on Back up library, then leaves from Done', async () => {
    const onClose = vi.fn();
    await renderDialog(onClose);

    await tabTo(button('Back up library'));
    await userEvent.keyboard('{Enter}');
    await respond(createdResponse(WRITTEN));

    await screen.findByRole('dialog', { name: 'Backup ready' });
    await tabTo(button('Done'));
    await userEvent.keyboard('{Enter}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('leaves from Enter on Cancel', async () => {
    const onClose = vi.fn();
    await renderDialog(onClose);

    await tabTo(button('Cancel'));
    await userEvent.keyboard('{Enter}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('BackupModal: a refusal is an alert', () => {
  it.each<[BackupField, string]>([
    ['destination', 'No folder at that path.'],
    ['name', 'Give the backup folder a name.'],
  ])('announces the %s refusal', async (field, sentence) => {
    await renderDialog();
    expect(within(dialog()).queryByRole('alert')).toBeNull();

    await userEvent.click(button('Back up library'));
    await respond(refused(field, sentence));

    const alert = await within(dialog()).findByRole('alert');
    expect(alert.textContent).toBe(sentence);
  });
});

describe('BackupModal: Backing up… under reduced motion', () => {
  it('keeps its words, politely, and turns nothing', async () => {
    await renderDialog();
    const backUp = button('Back up library');
    vi.useFakeTimers();
    act(() => backUp.click());
    await advanceClock(300);

    expect(visibleLabel(backUp)).toBe('Backing up…');
    const live = backUp.querySelector('[aria-live="polite"]') as HTMLElement;
    expect(live.textContent).toBe('Backing up…');
    // The shine is a fade then, not the sweep it is otherwise.
    const swept = resolvedStyle(live);
    const still = resolvedStyle(live, { reducedMotion: true });
    expect(still['animation-name'] ?? still.animation).not.toBe(
      swept['animation-name'] ?? swept.animation
    );
    for (const element of Array.from(backUp.querySelectorAll('*'))) {
      expect(
        resolvedStyle(element, { reducedMotion: true }).animation ?? ''
      ).not.toMatch(/spin/i);
    }

    await respond(createdResponse(WRITTEN));
    await advanceClock(500);
  });
});
