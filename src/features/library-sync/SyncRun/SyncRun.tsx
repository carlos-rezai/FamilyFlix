import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { PageHeader } from '@/components';
import { Button, CheckIcon, ProgressBar } from '@/primitives';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import type { CurrentSync } from '@/types';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { useNow } from '../useNow/useNow';
import { doneView, runningView } from '../syncView/syncView';
import {
  Actions,
  CurrentItem,
  DoneCard,
  DoneHeadline,
  DoneLine,
  DoneWords,
  Elapsed,
  ItemRow,
  LeaveRow,
  Note,
  RunningCard,
  RunningHeadline,
  StatLine,
  Tick,
} from './SyncRun.styles';

const SETTINGS_PATH = '/settings';

/**
 * The run's screen, from `feat.SyncRun.dc.html`, in its running and done
 * faces: the **Current sync**, else the **Last sync**, and with neither it
 * gives way to Settings. The run belongs to the app, so Back only leaves it.
 *
 * Its two steps, _Cancel_ and the review are not drawn: a sync has one stage,
 * and nothing cancels it or settles its **Problems** here yet.
 */
export function SyncRun() {
  const { current, last, loading } = useSync();
  const navigate = useNavigate();
  const { state } = useLocation();
  const stepBack = useGoBack(SETTINGS_PATH);

  /** One step back when Settings opened this, so its own Back stays whole. */
  const goSettings = () => {
    if ((state as { fromSettings?: boolean } | null)?.fromSettings === true) {
      stepBack();
      return;
    }
    navigate(SETTINGS_PATH, { replace: true });
  };

  const run = current ?? last;
  if (run === null) {
    return loading ? null : <Navigate to={SETTINGS_PATH} replace />;
  }

  return (
    <>
      <PageHeader
        onBack={goSettings}
        backLabel="Back to Settings"
        heading="Sync library"
        lede="Checking your linked folders for new, changed and missing titles."
      />
      {isLiveSync(run) ? (
        <Running run={run} />
      ) : (
        <Done
          run={run}
          onDone={goSettings}
          onViewLibrary={() => navigate('/')}
        />
      )}
    </>
  );
}

/** The running face: how far the run has got, and for how long. */
function Running({ run }: { run: CurrentSync }) {
  const view = runningView(run, useNow());
  return (
    <>
      <RunningCard>
        <RunningHeadline>Checking your folders…</RunningHeadline>
        <StatLine aria-live="polite">
          {view.statLine === null ? null : <span>{view.statLine}</span>}
        </StatLine>
        <ProgressBar percent={view.percent} height={10} />
        <ItemRow>
          <CurrentItem>{run.currentItem}</CurrentItem>
          <Elapsed>{view.elapsed}</Elapsed>
        </ItemRow>
      </RunningCard>
      <LeaveRow>You can leave this screen. The sync keeps going.</LeaveRow>
    </>
  );
}

interface DoneProps {
  run: CurrentSync;
  onDone: () => void;
  onViewLibrary: () => void;
}

/** The done face: what the run came to, and the ways on. */
function Done({ run, onDone, onViewLibrary }: DoneProps) {
  const view = doneView(run);
  return (
    <>
      <DoneCard>
        <Tick aria-hidden="true">
          <CheckIcon size={26} />
        </Tick>
        <DoneWords>
          <DoneHeadline role="status">{view.headline}</DoneHeadline>
          <DoneLine>{view.line}</DoneLine>
        </DoneWords>
      </DoneCard>
      {view.note === null ? null : <Note>{view.note}</Note>}
      <Actions>
        <Button label="Done" onClick={onDone} />
        {view.offersLibrary ? (
          <Button
            label="View library"
            variant="secondary"
            onClick={onViewLibrary}
          />
        ) : null}
      </Actions>
    </>
  );
}
