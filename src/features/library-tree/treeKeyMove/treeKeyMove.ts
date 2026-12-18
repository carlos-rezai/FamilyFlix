import type { TreeRowView } from '../libraryTreeView/libraryTreeView';

/**
 * What a key press on the **Library tree** does: move the focus, or
 * open or close a row.
 */
export type TreeKeyMove = { focus: string } | { toggle: string };

/** Whether a row takes the roving focus: every row but a note. */
export const takesFocus = (row: TreeRowView): boolean => row.kind !== 'note';

/**
 * Pure: the rows drawn, the key of the row holding the roving focus and the
 * key pressed → what the press does; `null` for nothing (an edge, a row with
 * nothing to open, a row that takes no focus).
 */
export function treeKeyMove(
  rows: readonly TreeRowView[],
  from: string,
  key: string
): TreeKeyMove | null {
  const at = rows.findIndex((row) => row.key === from);
  if (at < 0 || !takesFocus(rows[at])) {
    return null;
  }
  const row = rows[at];
  const focusable = rows.filter(takesFocus);
  const place = focusable.indexOf(row);
  const focus = (target: TreeRowView | undefined) =>
    target === undefined || target === row ? null : { focus: target.key };

  switch (key) {
    case 'ArrowDown':
      return focus(focusable[place + 1]);
    case 'ArrowUp':
      return focus(focusable[place - 1]);
    case 'Home':
      return focus(focusable[0]);
    case 'End':
      return focus(focusable[focusable.length - 1]);
    case 'ArrowRight': {
      if (
        row.kind !== 'folder' &&
        row.kind !== 'title' &&
        row.kind !== 'season'
      ) {
        return null;
      }
      if (!row.open) {
        return { toggle: row.key };
      }
      const child = rows[at + 1];
      return child !== undefined && child.level > row.level && takesFocus(child)
        ? { focus: child.key }
        : null;
    }
    case 'ArrowLeft': {
      if (
        row.kind === 'folder' ||
        row.kind === 'title' ||
        row.kind === 'season'
      ) {
        if (row.open) {
          return { toggle: row.key };
        }
        if (row.kind === 'folder') {
          return null;
        }
      }
      for (let index = at - 1; index >= 0; index -= 1) {
        if (rows[index].level < row.level) {
          return { focus: rows[index].key };
        }
      }
      return null;
    }
    default:
      return null;
  }
}
