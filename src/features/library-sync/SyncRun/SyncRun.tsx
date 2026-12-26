import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { PageHeader } from '@/components';
import { Button, CheckIcon, ProgressBar } from '@/primitives';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import type { CurrentSync } from '@/types';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { useNow } from '../useNow/useNow';
import { SyncReview } from '../SyncReview/SyncReview';
import {
  doneView,
  offersKey,
  runningNote,
  runningView,
  stepsView,
} from '../syncView/syncView';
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
  NoteAction,
  RunningCard,
  RunningHeadline,
  RunningNote,
  StatLine,
  Step,
  StepDot,
  StepJoin,
  StepLabel,
  Steps,
  Tick,
} from './SyncRun.styles';

const SETTINGS_PATH = '/settings';

/**
 * The run's screen, from `feat.SyncRun.dc.html`, in its running, done and
 * review faces, the review for a run that raised **Problems**: the **Current sync**, else the **Last sync**, and with neither it
 * gives way to Settings. The run belongs to the app, so Back only leaves it.
 *
 * _Cancel_ is not drawn: nothing cancels a sync here yet.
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

  const Ended = run.raised > 0 ? SyncReview : Done;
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

/** The running face: how far the run has got, and for how long. */
function Running({ run }: { run: CurrentSync }) {
  const view = runningView(run, useNow());
  const note = runningNote(run);
  return (
    <>
      <RunningCard>
        <Steps aria-label="Steps">
          {stepsView(run).map(({ label, mark, state }, index) => (
            <Step
              key={label}
              aria-current={state === 'active' ? 'step' : undefined}
            >
              <StepDot $state={state}>{mark}</StepDot>
              <StepLabel $state={state}>{label}</StepLabel>
              {index === 0 ? <StepJoin aria-hidden="true" /> : null}
            </Step>
          ))}
        </Steps>
        <RunningHeadline>
          {run.phase === 'second'
            ? 'Fetching details…'
            : 'Checking your folders…'}
        </RunningHeadline>
        <StatLine aria-live="polite">
          {view.statLine === null ? null : <span>{view.statLine}</span>}
        </StatLine>
        <ProgressBar percent={view.percent} height={10} />
        <ItemRow>
          <CurrentItem>{run.currentItem}</CurrentItem>
          <Elapsed>{view.elapsed}</Elapsed>
        </ItemRow>
        {note === null ? null : <RunningNote>{note}</RunningNote>}
      </RunningCard>
      <LeaveRow>You can leave this screen. The sync keeps going.</LeaveRow>
    </>
  );
}

interface DoneProps {
  run: CurrentSync;
  onDone: () => void;
  /** To Settings, where the TMDB key is. */
  onAddKey: () => void;
  onViewLibrary: () => void;
}

/** The done face: what the run came to, and the ways on. */
function Done({ run, onDone, onAddKey, onViewLibrary }: DoneProps) {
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
      {view.note === null ? null : (
        <Note>
          {view.note}
          {offersKey(run) ? (
            <>
              {' '}
              <NoteAction type="button" onClick={onAddKey}>
                Add a key
              </NoteAction>
            </>
          ) : null}
        </Note>
      )}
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
