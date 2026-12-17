import { useDisplayPreference } from '@/App/useDisplayPreference/useDisplayPreference';
import type { TreeMode } from '@/types';
import { TreeRow } from '../TreeRow/TreeRow';
import { TreeToolbar } from '../TreeToolbar/TreeToolbar';
import { useLibraryTree } from '../useLibraryTree/useLibraryTree';
import { useTreeFocus } from '../useTreeFocus/useTreeFocus';
import { Tree } from './LibraryTree.styles';

export interface LibraryTreeProps {
  /** The **Tree mode** its host draws it in. */
  mode: TreeMode;
}

/**
 * The **Library tree**: every **Library folder** a root, then _Added in
 * FamilyFlix_ when it holds a title, each opening onto its Title folders,
 * 25 at first then 50 more a press. **Blank until it lands**; all collapsed
 * on arrival, under its toolbar's search and filters. Its rows are
 * `libraryTreeView`'s, its state `useLibraryTree`'s, its one Tab stop and
 * keys `useTreeFocus`'s.
 */
export function LibraryTree({ mode }: LibraryTreeProps) {
  const {
    rows,
    toolbar,
    toggle,
    showMore,
    changeFilter,
    clearFilters,
    expandAll,
    collapseAll,
  } = useLibraryTree();
  const { tmdbRatings } = useDisplayPreference();
  const { active, register, onFocusRow, onKeyDown } = useTreeFocus(
    rows,
    toggle
  );

  if (rows === null || toolbar === null) {
    return null;
  }

  return (
    <>
      <TreeToolbar
        mode={mode}
        toolbar={toolbar}
        onChange={changeFilter}
        onClear={clearFilters}
        onExpandAll={expandAll}
        onCollapseAll={collapseAll}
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
            />
          );
        })}
      </Tree>
    </>
  );
}
