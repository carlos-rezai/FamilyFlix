import { useCallback, useRef, useState } from 'react';

import type { PlaylistNameModalProps } from '@/components';
import type { PlaylistRenaming } from '../api/api';

const BLANK = 'Give the playlist a name.';

export interface RenamePlaylistDialog {
  /** Open the name dialog on the present name. */
  start: (name: string) => void;
  /** What the **Playlist name modal** is drawn with. */
  modal: PlaylistNameModalProps;
}

/**
 * _Rename_: the name dialog's state, its judgement of a blank name, and the
 * save, which is `rename`'s. The dialog closes once the name is saved; a
 * refusal is said under the field, the dialog left open. While a save is out a
 * second accept or a way out does nothing, `useNewPlaylist`'s rule.
 */
export function useRenamePlaylist(
  rename: (name: string) => Promise<PlaylistRenaming>
): RenamePlaylistDialog {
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

  const save = async () => {
    const name = value.trim();
    if (name === '') {
      setError(BLANK);
      return;
    }
    if (saving.current) {
      return;
    }
    saving.current = true;
    const renaming = await rename(name);
    saving.current = false;
    if (renaming.ok) {
      setOpen(false);
    } else {
      setError(renaming.refusal);
    }
  };

  return {
    start,
    modal: {
      open,
      mode: 'rename',
      value,
      error,
      onInput,
      onConfirm: () => void save(),
      onCancel,
    },
  };
}
