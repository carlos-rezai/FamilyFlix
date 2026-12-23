import { useCallback, useRef, useState } from 'react';

import type { PlaylistNameModalProps } from '@/components';
import type { Playlist, PlaylistItemRef } from '@/types';
import { createPlaylist } from '../api/api';

const BLANK = 'Give the playlist a name.';
const FAILED = 'Couldn’t make the playlist. Try again.';

export interface NewPlaylistDialog {
  /** Open the name dialog, empty. */
  start: () => void;
  /** What the **Playlist name modal** is drawn with. */
  modal: PlaylistNameModalProps;
}

/**
 * _New playlist_: the name dialog's state, its judgement of a blank name, and
 * the save, handing the playlist made, holding `items`, to `onMade`. A refusal is said under the
 * field, the dialog left open. While a save is out a second accept or a way
 * out does nothing, so one press makes one playlist.
 */
export function useNewPlaylist(
  onMade: (playlist: Playlist) => void,
  items: PlaylistItemRef[] = []
): NewPlaylistDialog {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const saving = useRef(false);

  const start = useCallback(() => {
    setValue('');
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
    try {
      const creation = await createPlaylist({ name, items });
      if (creation.ok) {
        setOpen(false);
        onMade(creation.playlist);
      } else {
        setError(creation.refusal);
      }
    } catch {
      setError(FAILED);
    } finally {
      saving.current = false;
    }
  };

  return {
    start,
    modal: {
      open,
      mode: 'create',
      value,
      error,
      onInput,
      onConfirm: () => void save(),
      onCancel,
    },
  };
}
