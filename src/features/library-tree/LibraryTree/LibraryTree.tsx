import { useState } from 'react';

import { useDisplayPreference } from '@/App/useDisplayPreference/useDisplayPreference';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import type { BusyPhase, LibraryTitle, TreeMode } from '@/types';
import { ClearDialog } from '../ClearDialog/ClearDialog';
import { DeleteTitleDialog } from '../DeleteTitleDialog/DeleteTitleDialog';
import { TreeRow, type TitleMenu } from '../TreeRow/TreeRow';
import { TreeToolbar } from '../TreeToolbar/TreeToolbar';
import { useLibraryTree } from '../useLibraryTree/useLibraryTree';
import { useTreeFocus } from '../useTreeFocus/useTreeFocus';
import { Tree } from './LibraryTree.styles';

export interface LibraryTreeProps {
  /** The **Tree mode** its host draws it in. */
  mode: TreeMode;
  /** A title's _Edit details_, `manage` mode's. */
  onEdit?: (title: LibraryTitle) => void;
  /** A title's _Sync with TMDB_, `manage` mode's. */
  onSync?: (title: LibraryTitle) => void;
  /** The toolbar's _Library folders_, `manage` mode's. */
  onOpenFolders?: () => void;
}

/**
 * The **Library tree**: every **Library folder** a root, then _Added in
 * FamilyFlix_ when it holds a title, each opening onto its Title folders,
 * 25 at first then 50 more a press. **Blank until it lands**; all collapsed
 * on arrival, under its toolbar's search and filters. Its rows are
 * `libraryTreeView`'s, its state `useLibraryTree`'s, its one Tab stop and
 * keys `useTreeFocus`'s.
 *
 * In `manage` mode each Title folder ends in its ⋯: _Edit details_ and _Sync
 * with TMDB_ hand the title to the host; _Clear details_ opens the **Clear
 * dialog** and _Delete…_ the **Delete dialog**. A write that lands closes its
 * dialog with its `success` notice; a refused one leaves it open, live. The
 * organism holds only which dialog is open, and for which title.
 */
export function LibraryTree({
  mode,
  onEdit,
  onSync,
  onOpenFolders,
}: LibraryTreeProps) {
  const {
    rows,
    toolbar,
    toggle,
    showMore,
    changeFilter,
    clearFilters,
    expandAll,
    collapseAll,
    clearing,
    clearDetails,
    deleting,
    deleteFailed,
    deleteTitle,
  } = useLibraryTree();
  const [asked, setAsked] = useState<LibraryTitle | null>(null);
  const [doomed, setDoomed] = useState<LibraryTitle | null>(null);
  const { tmdbRatings } = useDisplayPreference();
  const { active, register, onFocusRow, onKeyDown } = useTreeFocus(
    rows,
    toggle
  );

  if (rows === null || toolbar === null) {
    return null;
  }

  const menu: TitleMenu | undefined =
    mode === 'manage'
      ? {
          onEdit: (title) => onEdit?.(title),
          onSync: (title) => onSync?.(title),
          onClear: setAsked,
          onDelete: setDoomed,
        }
      : undefined;

  return (
    <>
      <TreeToolbar
        mode={mode}
        toolbar={toolbar}
        onChange={changeFilter}
        onClear={clearFilters}
        onExpandAll={expandAll}
        onCollapseAll={collapseAll}
        onOpenFolders={onOpenFolders}
      />
      <Tree
        role="tree"
        aria-label="Library folders and their titles"
        data-mode={mode}
        onKeyDown={onKeyDown}
      >
        {rows.map((row, index) => {
          const next = rows[index + 1];
          return (
            <TreeRow
              key={row.key}
              row={row}
              first={row.level === 1}
              last={next === undefined || next.level === 1}
              tmdbRatings={tmdbRatings === true}
              onToggle={toggle}
              onShowMore={showMore}
              tabbable={row.key === active}
              focusRef={register(row.key)}
              onFocus={onFocusRow}
              menu={menu}
            />
          );
        })}
      </Tree>

      {asked === null ? null : (
        <OneTitleClear
          title={asked}
          clearing={clearing}
          clearDetails={clearDetails}
          onClose={() => setAsked(null)}
        />
      )}

      {doomed === null ? null : (
        <OneTitleDelete
          title={doomed}
          deleting={deleting}
          failed={deleteFailed}
          deleteTitle={deleteTitle}
          onClose={() => setDoomed(null)}
        />
      )}
    </>
  );
}

/**
 * One title's **Clear dialog**, open: a clear that lands closes it with
 * _Details cleared for “Heat”._; a refused one leaves it open, live.
 */
function OneTitleClear({
  title,
  clearing,
  clearDetails,
  onClose,
}: {
  title: LibraryTitle;
  clearing: BusyPhase;
  clearDetails: (title: LibraryTitle) => Promise<boolean>;
  onClose: () => void;
}) {
  const { notify } = useSnackbar();

  async function confirm() {
    if (await clearDetails(title)) {
      onClose();
      notify({
        variant: 'success',
        message: `Details cleared for “${title.title}”.`,
      });
    }
  }

  return (
    <ClearDialog
      title={title}
      clearing={clearing}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}

/**
 * One title's **Delete dialog**, open: a delete that lands closes it with
 * _“Heat” was deleted._; a failed one leaves it open, its failure line drawn.
 */
function OneTitleDelete({
  title,
  deleting,
  failed,
  deleteTitle,
  onClose,
}: {
  title: LibraryTitle;
  deleting: BusyPhase;
  failed: boolean;
  deleteTitle: (title: LibraryTitle) => Promise<boolean>;
  onClose: () => void;
}) {
  const { notify } = useSnackbar();

  async function confirm() {
    if (await deleteTitle(title)) {
      onClose();
      notify({ variant: 'success', message: `“${title.title}” was deleted.` });
    }
  }

  return (
    <DeleteTitleDialog
      title={title}
      deleting={deleting}
      failed={failed}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
