import { describe, it, expect, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';

import { usePlaylistName } from './usePlaylistName';

/**
 * 89, Playlists, the refactor (issue #860): the name dialog's state, for _New
 * playlist_ and _Rename_. `usePlaylistName(save, onStored)` judges a blank name
 * itself, sends a name trimmed, and says a refusal under the field; its two
 * callers' words are their pages' suites' to prove.
 */

type Saving = { ok: true; name: string } | { ok: false; refusal: string };

function renderName() {
  const answers: Array<(saving: Saving) => void> = [];
  const save = vi.fn(
    (_name: string) =>
      new Promise<Saving>((resolve) => {
        answers.push(resolve);
      })
  );
  const onStored = vi.fn();
  const { result } = renderHook(() => usePlaylistName(save, onStored));
  const field = () => result.current.modal;

  return {
    save,
    onStored,
    field,
    start: (name: string) => act(() => result.current.start(name)),
    type: (value: string) => act(() => field().onInput(value)),
    accept: () => act(async () => field().onConfirm()),
    cancel: () => act(() => field().onCancel()),
    /** Answers the save that is out. */
    answer: (saving: Saving) => act(async () => answers.shift()?.(saving)),
  };
}

const TAKEN = 'You already have a playlist called that.';

describe('usePlaylistName', () => {
  it('is closed until it is started', () => {
    expect(renderName().field().open).toBe(false);
  });

  it('opens on the name given, or empty', () => {
    const dialog = renderName();

    dialog.start('Friday');
    expect(dialog.field()).toMatchObject({ open: true, value: 'Friday' });

    dialog.start('');
    expect(dialog.field()).toMatchObject({ open: true, value: '', error: '' });
  });

  it('refuses a blank name in the drawn sentence, sending nothing', async () => {
    const dialog = renderName();
    dialog.start('');
    dialog.type('   ');

    await dialog.accept();

    expect(dialog.field()).toMatchObject({
      open: true,
      error: 'Give the playlist a name.',
    });
    expect(dialog.save).not.toHaveBeenCalled();
  });

  it('clears the sentence on typing', async () => {
    const dialog = renderName();
    dialog.start('');
    await dialog.accept();

    dialog.type('F');

    expect(dialog.field()).toMatchObject({ value: 'F', error: '' });
  });

  it('saves the name trimmed, and closes once it is stored', async () => {
    const dialog = renderName();
    dialog.start('');
    dialog.type('  Friday ');

    await dialog.accept();

    expect(dialog.save).toHaveBeenCalledWith('Friday');
    expect(dialog.field().open).toBe(true);
    expect(dialog.onStored).not.toHaveBeenCalled();

    await dialog.answer({ ok: true, name: 'Friday' });

    expect(dialog.field().open).toBe(false);
    expect(dialog.onStored).toHaveBeenCalledWith({ ok: true, name: 'Friday' });
  });

  it('says a refusal under the field, and stays open', async () => {
    const dialog = renderName();
    dialog.start('Friday');
    await dialog.accept();

    await dialog.answer({ ok: false, refusal: TAKEN });

    expect(dialog.field()).toMatchObject({ open: true, error: TAKEN });
    expect(dialog.onStored).not.toHaveBeenCalled();
  });

  it('ignores a second accept and a way out while a save is out', async () => {
    const dialog = renderName();
    dialog.start('Friday');
    await dialog.accept();

    await dialog.accept();
    dialog.cancel();

    expect(dialog.save).toHaveBeenCalledTimes(1);
    expect(dialog.field().open).toBe(true);
  });

  it('takes both again once a save is refused', async () => {
    const dialog = renderName();
    dialog.start('Friday');
    await dialog.accept();
    await dialog.answer({ ok: false, refusal: TAKEN });

    await dialog.accept();
    expect(dialog.save).toHaveBeenCalledTimes(2);

    await dialog.answer({ ok: false, refusal: TAKEN });
    dialog.cancel();
    expect(dialog.field().open).toBe(false);
  });
});
