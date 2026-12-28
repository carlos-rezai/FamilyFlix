import { useEffect, useId } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { useEnrichmentSummary } from '@/hooks/useEnrichmentSummary/useEnrichmentSummary';
import { Button, ProgressBar } from '@/primitives';
import type { LibraryFolderView } from '@/types';
import { syncPath, syncState } from '@/utils';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { SyncStatus } from '../SyncStatus/SyncStatus';
import { cardHint, cardProgress } from '../syncView/syncView';
import { useRefusable } from '../useRefusable/useRefusable';
import {
  CancelButton,
  Card,
  Head,
  Hint,
  Progress,
  ProgressRow,
  Refusal,
  Title,
  Words,
} from './SyncCard.styles';

export interface SyncCardProps {
  /** The **Linked folders**, `null` until they are read. */
  folders: LibraryFolderView[] | null;
}

/**
 * The **Sync card**, from `feat.LibrarySettings.dc.html`: one press starts a
 * **Library sync** and opens its screen, with nothing to choose. While one is
 * live, or an **Import from spreadsheet**, the card shows how far it is, and
 * the press only opens it.
 */
export function SyncCard({ folders }: SyncCardProps) {
  const id = useId();
  const { current, start, cancel } = useSync();
  const { summary, retry } = useEnrichmentSummary();
  const navigate = useNavigate();
  const starting = useRefusable();
  const cancelling = useRefusable();

  // The connection may be back, as the folders' own list may have changed.
  useEffect(() => {
    window.addEventListener('focus', retry);
    return () => window.removeEventListener('focus', retry);
  }, [retry]);

  const live = current !== null && isLiveSync(current) ? current : null;
  const progress = live === null ? null : cardProgress(live);
  const reachable = folders?.some((folder) => folder.reachable) ?? false;
  const hint =
    live !== null || folders === null ? null : cardHint(folders, summary);
  const refusal = starting.refusal ?? cancelling.refusal;

  const view = () =>
    navigate(syncPath(), { state: syncState({ fromSettings: true }) });
  const sync = async () => {
    await start({ source: 'folders' });
    view();
  };

  return (
    <Card aria-labelledby={`${id}-title`} $lit={folders?.length !== 0}>
      <Head>
        <Words>
          <Title id={`${id}-title`}>Sync library</Title>
          <SyncStatus folders={folders} />
          {hint === null ? null : <Hint>{hint}</Hint>}
        </Words>
        {live === null ? (
          <Button
            label="Sync library"
            variant={folders !== null && !reachable ? 'secondary' : 'primary'}
            disabled={!reachable}
            busy={starting.phase}
            onClick={() => starting.press(sync)}
          />
        ) : (
          <Button label="View progress" variant="secondary" onClick={view} />
        )}
      </Head>
      {progress === null ? null : (
        <Progress>
          <ProgressBar percent={progress.percent} height={6} />
          <ProgressRow>
            <span>{progress.line}</span>
            <CancelButton
              type="button"
              disabled={cancelling.phase !== 'idle'}
              onClick={() => cancelling.press(cancel)}
            >
              Cancel
            </CancelButton>
          </ProgressRow>
        </Progress>
      )}
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
    </Card>
  );
}
