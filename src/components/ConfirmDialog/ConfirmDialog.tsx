import { Button } from '@/primitives';
import { Modal } from '../Modal/Modal';
import { Actions, Body, Heading, Root } from './ConfirmDialog.styles';

export interface ConfirmDialogProps {
  open: boolean;
  /** The question, which names the thing, and the dialog's accessible name. */
  heading: string;
  /** What is lost, and what isn't. */
  body: string;
  confirmLabel: string;
  onConfirm: () => void;
  /** _Cancel_, Escape or a press on the scrim. */
  onCancel: () => void;
}

/**
 * An "are you sure" for one press (`mol.ConfirmDialog`), its words from the
 * caller: _Cancel_, then the confirm in danger ink. Focus is on the card,
 * `Modal`'s rule, so a stray Enter does nothing.
 */
export function ConfirmDialog({
  open,
  heading,
  body,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal
      open={open}
      bare
      size="narrow"
      role="alertdialog"
      title={heading}
      onClose={onCancel}
    >
      <Root>
        <Heading>{heading}</Heading>
        <Body>{body}</Body>
        <Actions>
          <Button label="Cancel" variant="secondary" onClick={onCancel} />
          <Button label={confirmLabel} variant="danger" onClick={onConfirm} />
        </Actions>
      </Root>
    </Modal>
  );
}
