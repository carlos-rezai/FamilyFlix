import { Modal } from '@/components';
import { BinIcon, Button } from '@/primitives';
import type { BusyPhase, LibraryTitle } from '@/types';
import { clearView, onlyTitle } from '../libraryTitleView/libraryTitleView';

import { GoesAndStays } from '../GoesAndStays/GoesAndStays';
import { Actions, PathWell } from '../titleDialog.styles';

export interface ClearDialogProps {
  open: boolean;
  /** The title the clear is asked of, or the **Pick**'s titles. */
  title: LibraryTitle | readonly LibraryTitle[];
  /**
   * The clear's **Busy phase**: locked from the press, _Clearing…_ once
   * `shown`. The dialog itself stays dismissable.
   */
  clearing: BusyPhase;
  /** _Clear details_. */
  onConfirm: () => void;
  /** What Cancel, the ✕, Escape and the scrim ask for. */
  onClose: () => void;
}

/**
 * The **Clear dialog** (log 47 Q13), on `Modal` in the **Reset dialog**'s
 * shape: the accent tile, _Clear details?_ (or _Clear details of 3 titles?_)
 * and its sentence, one title's path in the mono well, **What goes** beside
 * **What stays**, then _Clear details_ before _Cancel_. Focus lands on the
 * card, the Modal's own rule, so Enter alone clears nothing. Presentational:
 * the organism owns the request.
 */
export function ClearDialog({
  open,
  title,
  clearing,
  onConfirm,
  onClose,
}: ClearDialogProps) {
  const view = clearView(title);
  const one = onlyTitle(title);

  return (
    <Modal
      open={open}
      title={view.heading}
      subtitle={view.subtitle}
      icon={<BinIcon size={22} />}
      onClose={onClose}
    >
      {one === null ? null : <PathWell>{one.path}</PathWell>}
      <GoesAndStays goes={view.goes} stays={view.stays} />
      <Actions>
        <Button
          label="Clear details"
          busyLabel="Clearing…"
          busy={clearing}
          variant="primary"
          onClick={onConfirm}
        />
        <Button label="Cancel" variant="secondary" onClick={onClose} />
      </Actions>
    </Modal>
  );
}
