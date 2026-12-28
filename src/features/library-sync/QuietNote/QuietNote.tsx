import { Note, NoteAction } from './QuietNote.styles';

export interface QuietNoteProps {
  /** What the run could not do, in whole sentences. */
  note: string;
  /** Whether a TMDB key is what it lacked. */
  offersKey: boolean;
  /** To Settings, where the TMDB key is. */
  onAddKey: () => void;
}

/**
 * The **Quiet note** of a run that ended, from `feat.SyncRun.dc.html`: why its
 * details were skipped and which folders were out of reach, then _Add a key_
 * when that would help. Its place is its host's.
 */
export function QuietNote({ note, offersKey, onAddKey }: QuietNoteProps) {
  return (
    <Note>
      {note}
      {offersKey ? (
        <>
          {' '}
          <NoteAction type="button" onClick={onAddKey}>
            Add a key
          </NoteAction>
        </>
      ) : null}
    </Note>
  );
}
