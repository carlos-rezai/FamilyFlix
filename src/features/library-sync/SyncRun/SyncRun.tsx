import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { PageHeader } from '@/components';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { isLiveSync, parseSyncState } from '@/utils';
import { SyncCancelled } from '../SyncCancelled/SyncCancelled';
import { SyncDone } from '../SyncDone/SyncDone';
import { SyncProgress } from '../SyncProgress/SyncProgress';
import { SyncReview } from '../SyncReview/SyncReview';
import { runWords } from '../syncView/syncView';

const SETTINGS_PATH = '/settings';

/**
 * The run's screen, from `feat.SyncRun.dc.html`, for a **Library sync** and
 * an **Import from spreadsheet** alike, in its running, cancelled, done and
 * review faces, the review for a run that raised
 * **Problems**: the **Current sync**, else the **Last sync**, and with neither
 * it gives way to Settings. The run belongs to the app, so Back only leaves it.
 *
 * Settings' **Attention count** opens the Last sync's review over a cancelled
 * run; any other way in draws the cancelled face until the next start.
 */
export function SyncRun() {
  const { current, last, loading } = useSync();
  const navigate = useNavigate();
  const { state } = useLocation();
  const stepBack = useGoBack(SETTINGS_PATH);

  const { fromSettings, review } = parseSyncState(state);

  /** One step back when Settings opened this, so its own Back stays whole. */
  const goSettings = () => {
    if (fromSettings) {
      stepBack();
      return;
    }
    navigate(SETTINGS_PATH, { replace: true });
  };

  const overCancelled =
    review && current?.phase === 'cancelled' && last !== null;
  const run = overCancelled ? last : (current ?? last);
  if (run === null) {
    return loading ? null : <Navigate to={SETTINGS_PATH} replace />;
  }

  const { heading, lede } = runWords(run);
  const Ended = run.raised > 0 ? SyncReview : SyncDone;
  return (
    <>
      <PageHeader
        onBack={goSettings}
        backLabel="Back to Settings"
        heading={heading}
        lede={lede}
      />
      {isLiveSync(run) ? (
        <SyncProgress run={run} />
      ) : run.phase === 'cancelled' ? (
        <SyncCancelled run={run} onBack={goSettings} />
      ) : (
        <Ended
          run={run}
          onDone={goSettings}
          onAddKey={goSettings}
          onViewLibrary={() => navigate('/')}
        />
      )}
    </>
  );
}
