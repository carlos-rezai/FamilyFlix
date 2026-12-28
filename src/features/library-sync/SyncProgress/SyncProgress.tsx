import { useSync } from '@/App/useSync/useSync';
import { Button, ProgressBar } from '@/primitives';
import type { CurrentSync } from '@/types';
import { Refusal } from '../runRefusal.styles';
import {
  runningNote,
  runningView,
  runWords,
  stageOf,
  stepsView,
} from '../syncView/syncView';
import { useNow } from '../useNow/useNow';
import { useRefusable } from '../useRefusable/useRefusable';
import {
  Card,
  CurrentItem,
  Elapsed,
  Headline,
  ItemRow,
  LeaveRow,
  Note,
  StatLine,
  Step,
  StepDot,
  StepJoin,
  StepLabel,
  Steps,
} from './SyncProgress.styles';

export interface SyncProgressProps {
  /** A live run. */
  run: CurrentSync;
}

/**
 * The running face of `feat.SyncRun.dc.html`: how far the run has got, for how
 * long, and _Cancel_.
 */
export function SyncProgress({ run }: SyncProgressProps) {
  const view = runningView(run, useNow());
  const note = runningNote(run);
  const { cancel } = useSync();
  const { phase, refusal, press } = useRefusable();
  return (
    <>
      <Card>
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
        <Headline>{runWords(run).headlines[stageOf(run)]}</Headline>
        <StatLine aria-live="polite">
          {view.statLine === null ? null : <span>{view.statLine}</span>}
        </StatLine>
        <ProgressBar percent={view.percent} height={10} />
        <ItemRow>
          <CurrentItem>{run.currentItem}</CurrentItem>
          <Elapsed>{view.elapsed}</Elapsed>
        </ItemRow>
        {note === null ? null : <Note>{note}</Note>}
      </Card>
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
