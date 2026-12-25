import { useState } from 'react';

import { useDisplayPreference } from '@/App/useDisplayPreference/useDisplayPreference';
import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { useExit } from '@/hooks/useExit/useExit';
import type { BusyPhase, LibraryTitle, TitlePick, TreeMode } from '@/types';
import { NO_PICK, isPicked, spellCount } from '@/utils';
import { BulkBar } from '../BulkBar/BulkBar';
import { ClearDialog } from '../ClearDialog/ClearDialog';
import { DeleteTitleDialog } from '../DeleteTitleDialog/DeleteTitleDialog';
import { TreeRow, type TitleMenu } from '../TreeRow/TreeRow';
import { TreeToolbar } from '../TreeToolbar/TreeToolbar';
import type { TreeRowView } from '../libraryTreeView/libraryTreeView';
import { useLibraryTree } from '../useLibraryTree/useLibraryTree';
import { useTreeFocus } from '../useTreeFocus/useTreeFocus';
import { Scroll, Tree } from './LibraryTree.styles';

export interface LibraryTreeProps {
  /** The **Tree mode** its host draws it in. */
  mode: TreeMode;
  /** A title's _Edit details_, `manage` mode's. */
  onEdit?: (title: LibraryTitle) => void;
  /** A title's _Sync with TMDB_, `manage` mode's. */
  onSync?: (title: LibraryTitle) => void;
  /** The **Bulk bar**'s _Sync with TMDB_ over the picked titles. */
  onSyncMany?: (titles: LibraryTitle[]) => void;
  /** The toolbar's _Library folders_, `manage` mode's. */
  onOpenFolders?: () => void;
  /** A Title folder's press, `peek` mode's: the host opens its page. */
  onOpenTitle?: (title: LibraryTitle) => void;
  /** Above 0, the tree scrolls within this many pixels. */
  height?: number;
  /** The **Pick** its host holds, `pick` and `playlist` modes': the ticks. */
  pick?: TitlePick;
  /** The titles already in the playlist, `playlist` mode's: never ticked. */
  inPlaylist?: TitlePick;
  /** A tick, a folder's tick or _Clear selection_: the Pick it would make. */
  onPick?: (pick: TitlePick) => void;
}

/** The titles a notice names: _“Heat”_, or _2 titles_. */
const named = (titles: readonly LibraryTitle[]) =>
  titles.length === 1
    ? `“${titles[0].title}”`
    : spellCount(titles.length, 'title');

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
 * dialog** and _Delete…_ the **Delete dialog**. **Select** ticks Library folder
 * and Title folder rows; once one title is picked the **Bulk bar** opens the
 * same two dialogs over the **Pick**. A write that lands closes its dialog with
 * its `success` notice; a refused one leaves it open, live. In `peek` mode it
 * is read-only: a Title folder row is a leaf whose press hands its title to
 * `onOpenTitle`; with a `height` it scrolls within it. In `pick` mode every row
 * ticks from arrival over the `pick` its host holds, each change handed to
 * `onPick`; the bar only counts the Pick. `playlist` mode is `pick`, but a
 * Title folder row is a leaf whose press ticks it, those of `inPlaylist` read
 * _In playlist_ and can't be ticked, and it starts over on every mount. The
 * organism holds only which dialog is open, and for which titles, which it
 * keeps through the dialog's **Exit**.
 */
export function LibraryTree({
  mode,
  onEdit,
  onSync,
  onSyncMany,
  onOpenFolders,
  onOpenTitle,
  height = 0,
  pick,
  inPlaylist = NO_PICK,
  onPick,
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
    selecting,
    toggleSelect,
    ticks,
    tickTitle,
    tickFolder,
    clearPick,
    picked,
    bulk,
    clearing,
    clearDetails,
    deleting,
    deleteFailed,
    deleteTitles,
  } = useLibraryTree(
    (mode === 'pick' || mode === 'playlist') &&
      pick !== undefined &&
      onPick !== undefined
      ? {
          pick,
          onPick,
          inPlaylist: mode === 'playlist' ? inPlaylist : undefined,
        }
      : undefined
  );
  // The titles each dialog is open over: one title's, or the **Pick**'s.
  const [asked, setAsked] = useState<LibraryTitle[] | null>(null);
  const [doomed, setDoomed] = useState<LibraryTitle[] | null>(null);
  const clear = useExit(asked);
  const doom = useExit(doomed);
  const { tmdbRatings } = useDisplayPreference();
  // What a Title folder's press does where it is a leaf, opening nothing.
  const pressTitle =
    mode === 'peek'
      ? (title: LibraryTitle) => onOpenTitle?.(title)
      : mode === 'playlist'
        ? tickTitle
        : undefined;
  // → opens no leaf, as its press doesn't.
  const keyToggle = (key: string) => {
    if (
      pressTitle !== undefined &&
      rows?.find((row) => row.key === key)?.kind === 'title'
    ) {
      return;
    }
    toggle(key);
  };
  const { active, register, onFocusRow, onKeyDown } = useTreeFocus(
    rows,
    keyToggle
  );

  if (rows === null || toolbar === null) {
    return null;
  }

  const menu: TitleMenu | undefined =
    mode === 'manage'
      ? {
          onEdit: (title) => onEdit?.(title),
          onSync: (title) => onSync?.(title),
          onClear: (title) => setAsked([title]),
          onDelete: (title) => setDoomed([title]),
        }
      : undefined;

  const onTick = (row: TreeRowView) => {
    if (row.kind === 'folder') {
      tickFolder(row.folder);
    } else if (row.kind === 'title') {
      tickTitle(row.title);
    }
  };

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
        selecting={selecting}
        onToggleSelect={mode === 'manage' ? toggleSelect : undefined}
      />
      <Scroll $height={height}>
        <Tree
          role="tree"
          aria-label="Library folders and their titles"
          aria-multiselectable={selecting || undefined}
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
                tick={ticks === null ? undefined : (ticks[row.key] ?? null)}
                onTick={() => onTick(row)}
                onPressTitle={pressTitle}
                inPlaylist={
                  mode === 'playlist' && row.kind === 'title'
                    ? isPicked(row.title, inPlaylist)
                    : undefined
                }
              />
            );
          })}
        </Tree>
      </Scroll>

      {bulk === null ? null : (
        <BulkBar
          view={bulk}
          onClearPick={clearPick}
          actions={
            mode === 'manage'
              ? {
                  onSync: () => onSyncMany?.(picked),
                  onClear: () => setAsked(picked),
                  onDelete: () => setDoomed(picked),
                }
              : undefined
          }
        />
      )}

      {clear.shown === null ? null : (
        <TitlesClear
          open={!clear.leaving}
          titles={clear.shown}
          clearing={clearing}
          clearDetails={clearDetails}
          onClose={() => setAsked(null)}
        />
      )}

      {doom.shown === null ? null : (
        <TitlesDelete
          open={!doom.leaving}
          titles={doom.shown}
          deleting={deleting}
          failed={deleteFailed}
          deleteTitles={deleteTitles}
          onClose={() => setDoomed(null)}
        />
      )}
    </>
  );
}

/**
 * The **Clear dialog**, open over one title or the **Pick**: a clear that
 * lands closes it with _Details cleared for “Heat”._ (or _for 2 titles._);
 * a refused one leaves it open, live.
 */
function TitlesClear({
  open,
  titles,
  clearing,
  clearDetails,
  onClose,
}: {
  open: boolean;
  titles: LibraryTitle[];
  clearing: BusyPhase;
  clearDetails: (titles: readonly LibraryTitle[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const { notify } = useSnackbar();

  async function confirm() {
    if (await clearDetails(titles)) {
      onClose();
      notify({
        variant: 'success',
        message: `Details cleared for ${named(titles)}.`,
      });
    }
  }

  return (
    <ClearDialog
      open={open}
      title={titles}
      clearing={clearing}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}

/**
 * The **Delete dialog**, open over one title or the **Pick**: a delete that
 * lands closes it with _“Heat” was deleted._ (or _2 titles were deleted._);
 * a failed one leaves it open, its failure line drawn.
 */
function TitlesDelete({
  open,
  titles,
  deleting,
  failed,
  deleteTitles,
  onClose,
}: {
  open: boolean;
  titles: LibraryTitle[];
  deleting: BusyPhase;
  failed: boolean;
  deleteTitles: (titles: readonly LibraryTitle[]) => Promise<boolean>;
  onClose: () => void;
}) {
  const { notify } = useSnackbar();

  async function confirm() {
    if (await deleteTitles(titles)) {
      onClose();
      notify({
        variant: 'success',
        message: `${named(titles)} ${titles.length === 1 ? 'was' : 'were'} deleted.`,
      });
    }
  }

  return (
    <DeleteTitleDialog
      open={open}
      title={titles}
      deleting={deleting}
      failed={failed}
      onConfirm={() => void confirm()}
      onClose={onClose}
    />
  );
}
