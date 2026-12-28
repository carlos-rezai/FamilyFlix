import { useSync } from '@/App/useSync/useSync';
import { Button } from '@/primitives';
import type { CurrentSync, StartSync } from '@/types';
import { Refusal } from '../runRefusal.styles';
import { cancelledLine, runWords } from '../syncView/syncView';
import { useRefusable } from '../useRefusable/useRefusable';
import { Actions, Card, Headline, Line } from './SyncCancelled.styles';

export interface SyncCancelledProps {
  /** A cancelled run. */
  run: CurrentSync;
  onBack: () => void;
}

/** What starts a run again: an import reads the same file. */
const sameAgain = ({ sheet }: CurrentSync): StartSync =>
  sheet === undefined
    ? { source: 'folders' }
    : { source: 'sheet', sheetPath: sheet.path };

/**
 * The cancelled face of `feat.SyncRun.dc.html`: what was kept, and starting
 * again where it stands.
 */
export function SyncCancelled({ run, onBack }: SyncCancelledProps) {
  const words = runWords(run);
  const { start } = useSync();
  const { phase, refusal, press } = useRefusable();
  return (
    <>
      <Card role="status">
        <Headline>{words.cancelled}</Headline>
        <Line>{cancelledLine(run)}</Line>
      </Card>
      <Actions>
        <Button
          label={words.again}
          busy={phase}
          onClick={() => press(() => start(sameAgain(run)))}
        />
        <Button label="Back to Settings" variant="secondary" onClick={onBack} />
      </Actions>
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
    </>
  );
}
