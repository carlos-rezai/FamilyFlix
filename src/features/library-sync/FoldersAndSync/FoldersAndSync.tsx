import { LinkedFolders } from '../LinkedFolders/LinkedFolders';
import { SyncCard } from '../SyncCard/SyncCard';
import { useLinkedFolders } from '../useLinkedFolders/useLinkedFolders';

/**
 * The two cards Settings → Library opens with, over one list of the **Linked
 * folders**: what the first lists decides whether the second can start.
 */
export function FoldersAndSync() {
  const linked = useLinkedFolders();
  return (
    <>
      <LinkedFolders {...linked} />
      <SyncCard folders={linked.folders} />
    </>
  );
}
