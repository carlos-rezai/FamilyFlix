import { CheckIcon } from '@/primitives';
import type { WatchStatus } from '@/types';
import { RingCentre, Root } from './WatchedButton.styles';

export interface WatchedButtonProps {
  /** Which face is drawn: given, never worked out from the percent. */
  status: WatchStatus;
  /** How far the ring is filled while in progress, 0 to 100. */
  percent: number;
  /** The episode it marks, as its row names it: `S02E04`. */
  rowLabel: string;
  /** Flip the mark. */
  onToggle: () => void;
}

/** The tooltip: the state, and what a press does. */
const TOOLTIPS: Record<WatchStatus, string> = {
  unwatched: 'Mark as watched',
  'in-progress': 'In progress, click to mark watched',
  watched: 'Watched, click to mark unwatched',
};

/**
 * The **Watched button**, `mol.WatchedButton` 1:1: an empty ring, a ring
 * filled clockwise to `percent`, or an accent disc with a check. Its name is
 * the same in every state, since `aria-pressed` carries the state.
 */
export function WatchedButton({
  status,
  percent,
  rowLabel,
  onToggle,
}: WatchedButtonProps) {
  return (
    <Root
      label={`Watched · ${rowLabel}`}
      title={TOOLTIPS[status]}
      pressed={status === 'watched'}
      size={36}
      $status={status}
      $percent={percent}
      onClick={onToggle}
    >
      {status === 'in-progress' ? <RingCentre /> : null}
      {status === 'watched' ? <CheckIcon size={18} /> : null}
    </Root>
  );
}
