import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useSync } from '@/App/useSync/useSync';
import { PageHeader } from '@/components';
import { Button, CheckIcon, ProgressBar } from '@/primitives';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import type { CurrentSync, StartSync } from '@/types';
import { isLiveSync } from '@/utils/isLiveSync/isLiveSync';
import { useRefusable } from '../useRefusable/useRefusable';
import { useNow } from '../useNow/useNow';
import { SyncReview } from '../SyncReview/SyncReview';
import {
  cancelledLine,
  doneView,
  offersKey,
  runningNote,
  runningView,
  runWords,
  stageOf,
  stepsView,
} from '../syncView/syncView';
import {
  Actions,
  CancelledActions,
  CancelledCard,
  CancelledHeadline,
  CancelledLine,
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
  Refusal,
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

  const opened = state as { fromSettings?: boolean; review?: boolean } | null;

  /** One step back when Settings opened this, so its own Back stays whole. */
  const goSettings = () => {
    if (opened?.fromSettings === true) {
      stepBack();
      return;
    }
    navigate(SETTINGS_PATH, { replace: true });
  };

  const overCancelled =
    opened?.review === true && current?.phase === 'cancelled' && last !== null;
  const run = overCancelled ? last : (current ?? last);
  if (run === null) {
    return loading ? null : <Navigate to={SETTINGS_PATH} replace />;
  }

  const { heading, lede } = runWords(run);
  const Ended = run.raised > 0 ? SyncReview : Done;
  return (
    <>
      <PageHeader
        onBack={goSettings}
        backLabel="Back to Settings"
        heading={heading}
        lede={lede}
      />
      {isLiveSync(run) ? (
        <Running run={run} />
      ) : run.phase === 'cancelled' ? (
        <Cancelled run={run} onBack={goSettings} />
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

/** The running face: how far the run has got, for how long, and _Cancel_. */
function Running({ run }: { run: CurrentSync }) {
  const view = runningView(run, useNow());
  const note = runningNote(run);
  const { cancel } = useSync();
  const { phase, refusal, press } = useRefusable();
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
          {runWords(run).headlines[stageOf(run)]}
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
      <LeaveRow>
        <Button
          label="Cancel"
          variant="secondary"
          busy={phase}
          onClick={() => press(cancel)}
        />
        <span>You can leave this screen. The sync keeps going.</span>
      </LeaveRow>
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
    </>
  );
}

interface CancelledProps {
  run: CurrentSync;
  onBack: () => void;
}

/** What starts a run again: an import reads the same file. */
const sameAgain = ({ sheet }: CurrentSync): StartSync =>
  sheet === undefined
    ? { source: 'folders' }
    : { source: 'sheet', sheetPath: sheet.path };

/** The cancelled face: what was kept, and starting again where it stands. */
function Cancelled({ run, onBack }: CancelledProps) {
  const words = runWords(run);
  const { start } = useSync();
  const { phase, refusal, press } = useRefusable();
  return (
    <>
      <CancelledCard role="status">
        <CancelledHeadline>{words.cancelled}</CancelledHeadline>
        <CancelledLine>{cancelledLine(run)}</CancelledLine>
      </CancelledCard>
      <CancelledActions>
        <Button
          label={words.again}
          busy={phase}
          onClick={() => press(() => start(sameAgain(run)))}
        />
        <Button label="Back to Settings" variant="secondary" onClick={onBack} />
      </CancelledActions>
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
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
