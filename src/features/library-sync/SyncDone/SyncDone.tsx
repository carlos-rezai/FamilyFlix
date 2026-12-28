import { CheckIcon } from '@/primitives';
import type { CurrentSync } from '@/types';
import { EndActions } from '../EndActions/EndActions';
import { QuietNote } from '../QuietNote/QuietNote';
import { doneView, offersKey } from '../syncView/syncView';
import {
  ActionsSlot,
  Card,
  Headline,
  Line,
  NoteSlot,
  Tick,
  Words,
} from './SyncDone.styles';

export interface SyncDoneProps {
  /** A finished run that raised nothing. */
  run: CurrentSync;
  onDone: () => void;
  /** To Settings, where the TMDB key is. */
  onAddKey: () => void;
  onViewLibrary: () => void;
}

/** The done face of `feat.SyncRun.dc.html`: what the run came to, and the ways on. */
export function SyncDone({
  run,
  onDone,
  onAddKey,
  onViewLibrary,
}: SyncDoneProps) {
  const view = doneView(run);
  return (
    <>
      <Card>
        <Tick aria-hidden="true">
          <CheckIcon size={26} />
        </Tick>
        <Words>
          <Headline role="status">{view.headline}</Headline>
          <Line>{view.line}</Line>
        </Words>
      </Card>
      {view.note === null ? null : (
        <NoteSlot>
          <QuietNote
            note={view.note}
            offersKey={offersKey(run)}
            onAddKey={onAddKey}
          />
        </NoteSlot>
      )}
      <ActionsSlot>
        <EndActions
          offersLibrary={view.offersLibrary}
          onDone={onDone}
          onViewLibrary={onViewLibrary}
        />
      </ActionsSlot>
    </>
  );
}
