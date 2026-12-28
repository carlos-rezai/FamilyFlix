import { useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import type { LibraryFolderView } from '@/types';
import { syncPath, syncState } from '@/utils';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { attentionLabel } from '@/utils/syncHeadline/syncHeadline';
import { statusLine } from '../syncView/syncView';
import { Attention, Line } from './SyncStatus.styles';

export interface SyncStatusProps {
  /** The **Linked folders**, `null` until they are read; not waited on unset. */
  folders?: LibraryFolderView[] | null;
}

/**
 * The line under _Sync library_, from `feat.LibrarySettings.dc.html`: when the
 * **Last sync** was, or what a live one is at, and the **Attention count**,
 * which opens the review; or, with no folder, the first step. Nothing is said
 * until the reads answer, though a live run needs only its own.
 */
export function SyncStatus({ folders }: SyncStatusProps) {
  const { current, last, loading } = useSync();
  const navigate = useNavigate();

  const live = isLiveSync(current);
  const noFolders = folders?.length === 0;
  const known = live || (!loading && folders !== null);
  // A live run's review is not there to open.
  const unsettled = live || noFolders ? 0 : (last?.problems.length ?? 0);
  return (
    <Line aria-live="polite">
      {!known ? null : (
        <>
          <span>
            {noFolders
              ? 'Add a folder to start.'
              : statusLine(current, last, new Date())}
          </span>
          {unsettled === 0 ? null : (
            <>
              <span aria-hidden="true">·</span>
              <Attention
                type="button"
                onClick={() =>
                  navigate(syncPath(), {
                    // The review itself, though a cancelled run stands.
                    state: syncState({ fromSettings: true, review: true }),
                  })
                }
              >
                {attentionLabel(unsettled)}
              </Attention>
            </>
          )}
        </>
      )}
    </Line>
  );
}
