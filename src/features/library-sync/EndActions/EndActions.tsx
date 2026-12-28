import { Button } from '@/primitives';
import { Row } from './EndActions.styles';

export interface EndActionsProps {
  /** Whether the run added a title to view. */
  offersLibrary: boolean;
  onDone: () => void;
  onViewLibrary: () => void;
}

/**
 * The ways on from a run that ended, from `feat.SyncRun.dc.html`: _Done_, and
 * _View library_ when there is something new in it. Their place is their
 * host's.
 */
export function EndActions({
  offersLibrary,
  onDone,
  onViewLibrary,
}: EndActionsProps) {
  return (
    <Row>
      <Button label="Done" onClick={onDone} />
      {offersLibrary ? (
        <Button
          label="View library"
          variant="secondary"
          onClick={onViewLibrary}
        />
      ) : null}
    </Row>
  );
}
