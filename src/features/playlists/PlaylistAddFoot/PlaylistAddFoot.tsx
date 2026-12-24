import { Button } from '@/primitives';
import { Foot, FootNote } from './PlaylistAddFoot.styles';

export interface PlaylistAddFootProps {
  note: string;
  /** _Add 12 titles_, beside _Done_ while titles are picked. */
  add?: { label: string; onAdd: () => void };
  onClose: () => void;
}

/** The foot of the **Add titles dialog**: a line of help, and its buttons. */
export function PlaylistAddFoot({ note, add, onClose }: PlaylistAddFootProps) {
  return (
    <Foot>
      <FootNote>{note}</FootNote>
      {add === undefined ? null : (
        <Button label={add.label} onClick={add.onAdd} />
      )}
      <Button
        label="Done"
        variant={add === undefined ? 'primary' : 'secondary'}
        onClick={onClose}
      />
    </Foot>
  );
}
