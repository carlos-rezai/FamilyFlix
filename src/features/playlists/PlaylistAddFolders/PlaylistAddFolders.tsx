import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import type { PlaylistItem, PlaylistItemRef } from '@/types';
import { spellCount } from '@/utils';
import { PlaylistAddFoot } from '../PlaylistAddFoot/PlaylistAddFoot';
import { useFolderPick } from '../useFolderPick/useFolderPick';
import { Scroller } from './PlaylistAddFolders.styles';

export interface PlaylistAddFoldersProps {
  /** The playlist's items. */
  items: PlaylistItemRef[];
  /** Put the picked titles in, A to Z. */
  onAdd: (items: PlaylistItem[]) => void;
  onClose: () => void;
}

/**
 * _Folders_ in the **Add titles dialog**: the **Library tree** in its
 * `playlist` mode, in the box that scrolls, over the foot whose _Add 12
 * titles_ adds its **Pick**. Mounted afresh each time the tab is turned to,
 * its folders collapsed and nothing picked.
 */
export function PlaylistAddFolders({
  items,
  onAdd,
  onClose,
}: PlaylistAddFoldersProps) {
  const { inPlaylist, pick, count, onPick, addPicked, scroller } =
    useFolderPick(items, onAdd);

  return (
    <>
      <Scroller ref={scroller} tabIndex={-1}>
        <LibraryTree
          mode="playlist"
          inPlaylist={inPlaylist}
          pick={pick}
          onPick={onPick}
        />
      </Scroller>
      <PlaylistAddFoot
        note="Tick a folder to pick every title in it."
        add={
          count === 0
            ? undefined
            : {
                label: `Add ${spellCount(count, 'title')}`,
                onAdd: () => void addPicked(),
              }
        }
        onClose={onClose}
      />
    </>
  );
}
