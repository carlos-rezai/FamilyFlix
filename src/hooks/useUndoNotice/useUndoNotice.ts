import {
  useActionNotice,
  type ActionNotice,
} from '../useActionNotice/useActionNotice';

/** The **Undo notice**: `useActionNotice`'s, offering _Undo_. */
export function useUndoNotice(): ActionNotice {
  return useActionNotice('Undo');
}
