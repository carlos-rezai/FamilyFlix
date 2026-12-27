import { describe, it, expect, vi, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { BackupModal } from './BackupModal';
import { theme } from '@/styles/theme';
import type { BackupResult, BackupSummary } from '@/types';
import {
  createdResponse,
  okResponse,
} from '@/test-support/fakeResponse/fakeResponse';
import { advanceClock } from '@/test-support/advanceClock/advanceClock';
import { heldFetch } from '@/test-support/heldFetch/heldFetch';
import {
  shownText,
  visibleLabel,
} from '@/test-support/visibleLabel/visibleLabel';

/**
 * 53, Loading states, Phase 3 (issue #485): the Backup dialog's busy button.
 *
 * `backingUp` runs on the **Loader timing**: _Back up library_ locks at once on
 * its idle label, reads _Backing up…_ only once the backup has run 300ms, and
 * the backup's outcome (**Backup ready**, or a refusal under its field) is
 * drawn only after the 500ms hold, because it follows `run`'s promise. The
 * dialog is not locked: the ✕, Escape and the scrim still dismiss it while it
 * works.
 *
 * The summary lands on real timers; the clock is faked from the press on.
 *
 * A label reads only as drawn: the button lays out both its labels in one
 * cell and hides the one not drawn, so a label counts only outside
 * `aria-hidden` (issue #678).
 */

const NAME = 'familyflix-collection_08-10-2026';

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

const REFUSAL = 'No folder at that path.';

/** A 400 carrying the route's one sentence, about _Save to_. */
function badRequest(error: string): Response {
  return {
    ok: false,
    status: 400,
    json: () => Promise.resolve({ error, field: 'destination' }),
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
const idleDialog = () =>
  screen.queryByRole('dialog', { name: 'Back up library' });
const readyDialog = () =>
  screen.queryByRole('dialog', { name: 'Backup ready' });

/** The backup button, under whichever label it wears. */
const backupButton = () =>
  within(dialog()).getByRole('button', {
    name: /^(Back up library|Backing up…)$/,
  }) as HTMLButtonElement;

/** Press _Back up library_ on a faked clock. */
function pressBackup() {
  vi.useFakeTimers();
  fireEvent.click(backupButton());
}

describe('BackupModal: Backup on the Loader timing', () => {
  it('locks at once on Back up library, and reads Backing up… only after 300ms', async () => {
    await renderDialog();
    pressBackup();

    expect(backupButton().disabled).toBe(true);
    expect(backupButton().getAttribute('aria-busy')).toBe('true');
    expect(visibleLabel(backupButton())).toBe('Back up library');

    await advanceClock(299);
    expect(visibleLabel(backupButton())).toBe('Back up library');
    expect(shownText('Backing up…')).toEqual([]);

    await advanceClock(1);
    expect(visibleLabel(backupButton())).toBe('Backing up…');
    expect(
      backupButton().querySelector('[aria-live="polite"]')?.textContent
    ).toBe('Backing up…');

    await respond(createdResponse(WRITTEN));
    await advanceClock(500);
  });

  it('never reads Backing up… for a backup under 300ms, and is ready at once', async () => {
    await renderDialog();
    pressBackup();

    await advanceClock(100);
    expect(visibleLabel(backupButton())).toBe('Back up library');
    await respond(createdResponse(WRITTEN));
    await advanceClock(0);

    expect(readyDialog()).not.toBeNull();
    expect(shownText('Backing up…')).toEqual([]);
  });

  it('draws Backup ready only once the 500ms hold is out', async () => {
    await renderDialog();
    pressBackup();

    // Shown at 300ms; the backup lands at 400ms; the hold runs to 800ms.
    await advanceClock(400);
    await respond(createdResponse(WRITTEN));

    await advanceClock(399);
    expect(idleDialog()).not.toBeNull();
    expect(readyDialog()).toBeNull();
    expect(visibleLabel(backupButton())).toBe('Backing up…');

    await advanceClock(1);
    expect(readyDialog()).not.toBeNull();
  });

  it('draws a refusal only once the 500ms hold is out', async () => {
    await renderDialog();
    pressBackup();

    await advanceClock(400);
    await respond(badRequest(REFUSAL));

    await advanceClock(399);
    expect(screen.queryByText(REFUSAL)).toBeNull();
    expect(visibleLabel(backupButton())).toBe('Backing up…');

    await advanceClock(1);
    expect(screen.getByText(REFUSAL)).toBeDefined();
    expect(visibleLabel(backupButton())).toBe('Back up library');
  });

  it.each<[string, () => void]>([
    [
      'the ✕',
      () =>
        fireEvent.click(
          within(dialog()).getByRole('button', { name: 'Close' })
        ),
    ],
    ['Escape', () => fireEvent.keyDown(dialog(), { key: 'Escape' })],
    ['the scrim', () => fireEvent.click(dialog().parentElement as Element)],
  ])('is still dismissed by %s while busy', async (_, dismiss) => {
    const onClose = vi.fn();
    await renderDialog(onClose);
    pressBackup();
    await advanceClock(300);
    expect(backupButton().getAttribute('aria-busy')).toBe('true');
    expect(visibleLabel(backupButton())).toBe('Backing up…');

    dismiss();

    expect(onClose).toHaveBeenCalledTimes(1);
    await respond(createdResponse(WRITTEN));
    await advanceClock(500);
  });
});
