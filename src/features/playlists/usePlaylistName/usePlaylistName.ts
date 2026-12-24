import { useCallback, useRef, useState } from 'react';

import type { PlaylistNameModalProps } from '@/components';

const BLANK = 'Give the playlist a name.';

/** What saving a name came to: a refusal is the sentence it is said in. */
type NameSaving = { ok: true } | { ok: false; refusal: string };

export interface PlaylistNameDialog {
  /** Open the dialog on a name, or empty. */
  start: (name: string) => void;
  /** All the **Playlist name modal** is drawn with but its mode. */
  modal: Omit<PlaylistNameModalProps, 'mode'>;
}

/**
 * The name dialog's state, for _New playlist_ and _Rename_: the field, the
 * judgement of a blank name, and the save, which is the caller's and must not
 * reject. The dialog closes once the name is stored, before `onStored` is told;
 * a refusal is said under the field, the dialog left open. While a save is out
 * a second accept or a way out does nothing, so one press saves once.
 */
export function usePlaylistName<Saving extends NameSaving>(
  save: (name: string) => Promise<Saving>,
  onStored?: (saved: Extract<Saving, { ok: true }>) => void
): PlaylistNameDialog {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const saving = useRef(false);

  const start = useCallback((name: string) => {
    setValue(name);
    setError('');
    setOpen(true);
  }, []);

  const onInput = useCallback((next: string) => {
    setValue(next);
    setError('');
  }, []);

  const onCancel = useCallback(() => {
    if (!saving.current) {
      setOpen(false);
    }
  }, []);

  const accept = async () => {
    const name = value.trim();
    if (name === '') {
      setError(BLANK);
      return;
    }
    if (saving.current) {
      return;
    }
    saving.current = true;
    const answer = await save(name);
    saving.current = false;
    if (answer.ok) {
      setOpen(false);
      onStored?.(answer as Extract<Saving, { ok: true }>);
    } else {
      setError(answer.refusal);
    }
  };

  return {
    start,
    modal: {
      open,
      value,
      error,
      onInput,
      onConfirm: () => void accept(),
      onCancel,
    },
  };
}
