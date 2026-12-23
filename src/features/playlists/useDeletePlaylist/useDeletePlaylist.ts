import { useState } from 'react';

import type { ConfirmDialogProps } from '@/components';
import type { Playlist } from '@/types';

const BODY =
  'The playlist is deleted. The titles in it stay in your library and keep their watch history.';

/** What the dialog needs of the playlist it asks about. */
type Asked = Pick<Playlist, 'id' | 'name'>;

export interface DeletePlaylistDialog {
  /** Ask whether to delete the playlist. */
  start: (playlist: Asked) => void;
  /** What the **Confirm dialog** is drawn with. */
  modal: ConfirmDialogProps;
}

/**
 * _Delete_: the dialog that asks first, and its words. It closes on the
 * confirm, which hands the playlist's id to `onConfirmed`.
 */
export function useDeletePlaylist(
  onConfirmed: (id: string) => void
): DeletePlaylistDialog {
  const [asked, setAsked] = useState<Asked | null>(null);

  return {
    start: setAsked,
    modal: {
      open: asked !== null,
      heading: `Delete “${asked?.name ?? ''}”?`,
      body: BODY,
      confirmLabel: 'Delete',
      onConfirm: () => {
        if (asked !== null) {
          setAsked(null);
          onConfirmed(asked.id);
        }
      },
      onCancel: () => setAsked(null),
    },
  };
}
