import { useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { attentionLabel } from '@/utils/syncHeadline/syncHeadline';
import { statusLine } from '../syncView/syncView';
import { Attention, Line } from './SyncStatus.styles';

/**
 * The line under _Sync library_, from `feat.LibrarySettings.dc.html`: when the
 * **Last sync** was, or what a live one is at, and the **Attention count**,
 * which opens the review. Nothing is said until the first read answers.
 */
export function SyncStatus() {
  const { current, last, loading } = useSync();
  const navigate = useNavigate();

  // A live run's review is not there to open.
  const unsettled = isLiveSync(current) ? 0 : (last?.problems.length ?? 0);
  return (
    <Line aria-live="polite">
      {loading ? null : (
        <>
          <span>{statusLine(current, last, new Date())}</span>
          {unsettled === 0 ? null : (
            <>
              <span aria-hidden="true">·</span>
              <Attention
                type="button"
                onClick={() =>
                  navigate('/sync', {
                    // The review itself, though a cancelled run stands.
                    state: { fromSettings: true, review: true },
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
