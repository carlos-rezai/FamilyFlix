import { useRef, type FormEvent } from 'react';

import { Button, TextField } from '@/primitives';
import { Modal } from '../Modal/Modal';
import {
  Actions,
  ErrorLine,
  Form,
  Heading,
  Hint,
} from './PlaylistNameModal.styles';

export interface PlaylistNameModalProps {
  open: boolean;
  mode: 'create' | 'rename';
  /** The name typed so far: the caller's to hold. */
  value: string;
  /** What is wrong with the name; empty when nothing is. */
  error: string;
  onInput: (value: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

const WORDS = {
  create: {
    heading: 'New playlist',
    hint: 'Name it now; add titles next. You can change both later.',
    confirm: 'Create',
  },
  rename: {
    heading: 'Rename playlist',
    hint: 'The name shows on its card and in Continue Watching.',
    confirm: 'Rename',
  },
} as const;

/**
 * The dialog that names a playlist (`mol.PlaylistNameModal`): one field, which
 * has focus as it opens, what is wrong with the name under it, _Cancel_ and
 * the confirm. Enter in the field accepts; Escape and the scrim leave. The
 * confirm is never disabled. Presentational: the caller judges the name.
 */
export function PlaylistNameModal({
  open,
  mode,
  value,
  error,
  onInput,
  onConfirm,
  onCancel,
}: PlaylistNameModalProps) {
  const field = useRef<HTMLInputElement>(null);
  const { heading, hint, confirm } = WORDS[mode];

  // Enter in the form's one field submits it; the two Buttons do not.
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onConfirm();
  };

  return (
    <Modal
      open={open}
      bare
      size="narrow"
      title={heading}
      initialFocus={field}
      onClose={onCancel}
    >
      <Form onSubmit={submit}>
        <Heading>{heading}</Heading>
        <Hint>{hint}</Hint>
        <TextField
          ref={field}
          value={value}
          placeholder="Playlist name"
          aria-label="Playlist name"
          rounded={false}
          onChange={onInput}
        />
        {/* Always there, so a sentence arriving in it is announced. */}
        <ErrorLine aria-live="polite">{error}</ErrorLine>
        <Actions>
          <Button label="Cancel" variant="ghost" onClick={onCancel} />
          <Button label={confirm} onClick={onConfirm} />
        </Actions>
      </Form>
    </Modal>
  );
}
