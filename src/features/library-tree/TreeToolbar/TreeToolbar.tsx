import { useCallback, useEffect, useRef } from 'react';

import { FilterDropdown, PillTabs, SearchBar } from '@/components';
import { Chip } from '@/primitives';
import type { TreeMode } from '@/types';
import { useSettledText } from '@/hooks/useSettledText/useSettledText';
import type { TreeFilter, TreeKind } from '../libraryTreeView/libraryTreeView';
import type { LibraryTreeToolbar } from '../useLibraryTree/useLibraryTree';
import {
  ActionRow,
  FindRow,
  Root,
  SearchSlot,
  SelectButton,
  Summary,
  TextButton,
} from './TreeToolbar.styles';

export interface TreeToolbarProps {
  /** The **Tree mode**: the chips show only in `manage`. */
  mode: TreeMode;
  toolbar: LibraryTreeToolbar;
  onChange: (change: Partial<TreeFilter>) => void;
  onClear: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  /** _Library folders_, `manage` mode's link; absent, it isn't drawn. */
  onOpenFolders?: () => void;
  /** Whether **Select** is on: the toggle reads _Done_, pressed. */
  selecting?: boolean;
  /** _Select_ / _Done_, `manage` mode's toggle; absent, it isn't drawn. */
  onToggleSelect?: () => void;
}

/**
 * The **Library tree**'s toolbar, two rows over it: _Search titles_ (settled
 * by `useSettledText`, so the tree redraws once the typing stops), the kind
 * pill, the Genre filter; then the _No details_ and _Can’t be reached_ chips,
 * the summary, _Clear filters_ while a filter is on, _Expand folders_ and
 * _Collapse all_, and in `manage` mode _Library folders_ then the **Select**
 * toggle, _Select_ or, pressed, _Done_, last as the prototype draws it.
 */
export function TreeToolbar({
  mode,
  toolbar,
  onChange,
  onClear,
  onExpandAll,
  onCollapseAll,
  onOpenFolders,
  selecting = false,
  onToggleSelect,
}: TreeToolbarProps) {
  const { filter, counts, genres } = toolbar;
  const settle = useCallback(
    (search: string) => onChange({ search }),
    [onChange]
  );
  const [text, setText] = useSettledText(filter.search, settle);

  // Leaving mid-typing (a press on a title) settles the search there, so the
  // **Tree memory** keeps what the box showed.
  const typed = useRef({ text, settled: filter.search, settle });
  useEffect(() => {
    typed.current = { text, settled: filter.search, settle };
  });
  useEffect(
    () => () => {
      const left = typed.current;
      if (left.text !== left.settled) {
        left.settle(left.text);
      }
    },
    []
  );

  const kinds: { value: TreeKind; label: string }[] = [
    { value: 'all', label: `All ${counts.all}` },
    { value: 'movie', label: `Movies ${counts.movies}` },
    { value: 'series', label: `Series ${counts.series}` },
  ];
  const genreOptions = [null, ...genres].map((genre) => ({
    label: genre ?? 'All Genres',
    selected: genre === filter.genre,
    onSelect: () => onChange({ genre }),
  }));

  return (
    <Root>
      <FindRow>
        <SearchSlot>
          <SearchBar
            value={text}
            placeholder="Search titles"
            maxWidth={1000}
            onChange={setText}
          />
        </SearchSlot>
        <PillTabs
          label="Kind"
          options={kinds}
          value={filter.kind}
          onChange={(kind) => onChange({ kind })}
        />
        <FilterDropdown
          label="Genre"
          value={filter.genre ?? 'All Genres'}
          options={genreOptions}
          menuWidth={200}
        />
      </FindRow>
      <ActionRow>
        {mode === 'manage' ? (
          <>
            <Chip
              label={`No details ${counts.noDetails}`}
              selected={filter.noDetails}
              size="sm"
              onClick={() => onChange({ noDetails: !filter.noDetails })}
            />
            <Chip
              label={`Can’t be reached ${counts.unreachable}`}
              selected={filter.unreachable}
              size="sm"
              onClick={() => onChange({ unreachable: !filter.unreachable })}
            />
          </>
        ) : null}
        <Summary>{toolbar.summary}</Summary>
        {toolbar.filtering ? (
          <TextButton type="button" $accent onClick={onClear}>
            Clear filters
          </TextButton>
        ) : null}
        <TextButton type="button" $accent={false} onClick={onExpandAll}>
          Expand folders
        </TextButton>
        <TextButton type="button" $accent={false} onClick={onCollapseAll}>
          Collapse all
        </TextButton>
        {mode === 'manage' && onOpenFolders !== undefined ? (
          <TextButton type="button" $accent={false} onClick={onOpenFolders}>
            Library folders
          </TextButton>
        ) : null}
        {mode === 'manage' && onToggleSelect !== undefined ? (
          <SelectButton
            type="button"
            aria-pressed={selecting}
            $on={selecting}
            onClick={onToggleSelect}
          >
            {selecting ? 'Done' : 'Select'}
          </SelectButton>
        ) : null}
      </ActionRow>
    </Root>
  );
}
