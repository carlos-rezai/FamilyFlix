import { PencilIcon } from '@/primitives';
import { Root } from './RowEditButton.styles';

export interface RowEditButtonProps {
  /** Whether the row is being edited. */
  editing: boolean;
  /** The row's title, which completes the button's name. */
  rowName: string;
  /** Turn the edit mode on or off. */
  onClick: () => void;
}

/**
 * The **Row edit button**: the pill right after a row's heading that turns the
 * row's edit mode on and off. A pencil and _Edit_, or _Done_ alone; its name
 * says what a press does. Presentational: the caller owns the mode.
 */
export function RowEditButton({
  editing,
  rowName,
  onClick,
}: RowEditButtonProps) {
  return (
    <Root
      type="button"
      aria-label={editing ? `Done editing ${rowName}` : `Edit ${rowName}`}
      aria-pressed={editing}
      onClick={onClick}
      $editing={editing}
    >
      {editing ? null : <PencilIcon size={16} />}
      <span>{editing ? 'Done' : 'Edit'}</span>
    </Root>
  );
}
