import { Menu, MenuDivider, MenuItem } from '@/components';
import {
  Checkbox,
  ChevronRightIcon,
  FolderIcon,
  IconButton,
  ImageIcon,
  MoreIcon,
  StarIcon,
  VideoIcon,
} from '@/primitives';
import type { LibraryTitle } from '@/types';
import { titleFolderView } from '../libraryTitleView/libraryTitleView';
import {
  titleRating,
  type RowTick,
  type TitleTreeRow,
  type TreeRowView,
} from '../libraryTreeView/libraryTreeView';
import {
  Badge,
  Chevron,
  Dot,
  Faint,
  Heading,
  Hit,
  Item,
  MainBody,
  MainButton,
  MenuSlot,
  Meta,
  MoreLabel,
  Name,
  Note,
  Rating,
  State,
  Sub,
  Text,
  TickSpacer,
  Tile,
  Warn,
  Year,
} from './TreeRow.styles';

export interface TreeRowProps {
  /** The row drawn, `libraryTreeView`'s. */
  row: TreeRowView;
  /** Opens the first row of a root's group apart from the one above. */
  first: boolean;
  /** Closes its root's group. */
  last: boolean;
  /** _Fill in ratings from TMDB_: whether a TMDB score shows unrated. */
  tmdbRatings: boolean;
  /** A folder row's press: open it, or close it. */
  onToggle: (key: string) => void;
  /** _Show 50 more_'s press: draw `count` Title folders under the root. */
  onShowMore: (key: string, count: number) => void;
  /** Whether it holds the tree's one Tab stop, the roving focus. */
  tabbable: boolean;
  /** Takes the row's focusable element, for the keys to move the focus to. */
  focusRef: (element: HTMLElement | null) => void;
  /** The row took the focus. */
  onFocus: (key: string) => void;
  /**
   * A Title folder row's ⋯ menu, `manage` mode's alone: absent, the row
   * draws none.
   */
  menu?: TitleMenu;
  /**
   * Under **Select**, the row's tick, or `null` for a row with none, which
   * keeps its place; absent off Select.
   */
  tick?: RowTick | null;
  /** The row's tick pressed. */
  onTick?: () => void;
  /**
   * `peek` and `playlist` modes': a Title folder row is a leaf, no chevron,
   * whose press hands its title here instead of opening it.
   */
  onPressTitle?: (title: LibraryTitle) => void;
  /**
   * `playlist` mode's: whether the title is in the playlist already, its badge
   * _In playlist_ or none; absent, the badge is _Linked_ or _Copied_.
   */
  inPlaylist?: boolean;
}

/** What a Title folder row's ⋯ hands its title to. */
export interface TitleMenu {
  onEdit: (title: LibraryTitle) => void;
  onSync: (title: LibraryTitle) => void;
  onClear: (title: LibraryTitle) => void;
  onDelete: (title: LibraryTitle) => void;
}

/**
 * One row of the **Library tree**, a `treeitem` at its level: a Library folder
 * row (its path or _Added in FamilyFlix_, _N titles_ or _Not scanned yet_,
 * _Can’t be reached right now_) that opens on a press; a Title folder row (the
 * title, the search's hit marked, its year or **Year range**, `★ 7.4` by the
 * **Shown rating**, its folder name, the badge, its counts, its **Details
 * state** and, unreachable, the danger line) that opens onto its files; a
 * Season folder row (its folder's name, _N episodes_) that opens onto its
 * episodes; a file row, its icon what it is on disk; _Show 50 more_ with _N
 * left_; or a note. A Title folder row in `manage` mode ends in its ⋯: _Edit
 * details_, _Sync with TMDB_, _Clear details_ (disabled at _No details_), then,
 * below a divider, _Delete…_, each with its hint. In `peek` and `playlist`
 * modes a Title folder row is a leaf, its chevron's place kept, whose press
 * hands its title to `onPressTitle`. Under **Select** a Library folder or Title
 * folder row opens on its tick, in the Tab order only beside the row's own
 * press.
 */
export function TreeRow({
  row,
  first,
  last,
  tmdbRatings,
  onToggle,
  onShowMore,
  tabbable,
  focusRef,
  onFocus,
  menu,
  tick,
  onTick,
  onPressTitle,
  inPlaylist,
}: TreeRowProps) {
  const folder = row.kind === 'folder';
  const opens =
    row.kind === 'folder' ||
    (row.kind === 'title' && onPressTitle === undefined) ||
    row.kind === 'season';
  const tabIndex = tabbable ? 0 : -1;
  return (
    <Item
      role="treeitem"
      aria-level={row.level}
      aria-expanded={opens ? row.open : undefined}
      $level={row.level}
      $folder={folder}
      $first={first}
      $last={last}
      onFocus={() => onFocus(row.key)}
    >
      {tick === undefined ? null : tick === null ? (
        <TickSpacer aria-hidden="true" />
      ) : (
        <Checkbox
          checked={tick.checked}
          label={tick.label}
          tabIndex={tabIndex}
          onChange={() => onTick?.()}
        />
      )}
      {row.kind === 'folder' ? (
        <MainButton
          ref={focusRef}
          type="button"
          tabIndex={tabIndex}
          onClick={() => onToggle(row.key)}
        >
          <Chevron aria-hidden="true" $open={row.open} $hidden={false}>
            <ChevronRightIcon size={16} />
          </Chevron>
          <Tile aria-hidden="true" $folder>
            <FolderIcon size={18} />
          </Tile>
          <Text>
            <Heading>
              <Name $mono={row.folder.id !== null}>{row.name}</Name>
            </Heading>
            <Meta>
              {row.sub === null ? null : <Sub>{row.sub}</Sub>}
              <span>{row.meta}</span>
              {row.warn === null ? null : <Warn>{row.warn}</Warn>}
            </Meta>
          </Text>
        </MainButton>
      ) : null}

      {row.kind === 'title' ? (
        <TitleBody
          row={row}
          tmdbRatings={tmdbRatings}
          tabIndex={tabIndex}
          focusRef={focusRef}
          onPress={
            onPressTitle === undefined
              ? () => onToggle(row.key)
              : () => onPressTitle(row.title)
          }
          leaf={onPressTitle !== undefined}
          inPlaylist={inPlaylist}
        />
      ) : null}

      {row.kind === 'title' && menu !== undefined ? (
        <TitleMenuSlot title={row.title} menu={menu} tabIndex={tabIndex} />
      ) : null}

      {row.kind === 'season' ? (
        <MainButton
          ref={focusRef}
          type="button"
          tabIndex={tabIndex}
          onClick={() => onToggle(row.key)}
        >
          <Chevron aria-hidden="true" $open={row.open} $hidden={false}>
            <ChevronRightIcon size={16} />
          </Chevron>
          <Tile aria-hidden="true" $folder={false}>
            <FolderIcon size={16} />
          </Tile>
          <Text>
            <Heading>
              <Name $mono={false}>{row.name}</Name>
            </Heading>
            <Meta>
              <span>{row.meta}</span>
            </Meta>
          </Text>
        </MainButton>
      ) : null}

      {row.kind === 'file' ? (
        <MainBody ref={focusRef} tabIndex={tabIndex}>
          <Chevron aria-hidden="true" $open={false} $hidden>
            <ChevronRightIcon size={16} />
          </Chevron>
          <Tile aria-hidden="true" $folder={false}>
            {row.file.kind === 'video' ? (
              <VideoIcon size={16} />
            ) : (
              <ImageIcon size={16} />
            )}
          </Tile>
          <Text>
            <Name $mono={false}>{row.file.name}</Name>
          </Text>
        </MainBody>
      ) : null}

      {row.kind === 'more' ? (
        <MainButton
          ref={focusRef}
          type="button"
          tabIndex={tabIndex}
          onClick={() => onShowMore(row.folderKey, row.next)}
        >
          <MoreLabel>{row.label}</MoreLabel>
          <Faint $size={13}>{row.left}</Faint>
        </MainButton>
      ) : null}

      {row.kind === 'note' ? <Note $size={14}>{row.text}</Note> : null}
    </Item>
  );
}

/** A Title folder row's ⋯ and the four things it does to one title. */
function TitleMenuSlot({
  title,
  menu,
  tabIndex,
}: {
  title: LibraryTitle;
  menu: TitleMenu;
  /** The row's place in the Tab order: the ⋯ is a stop only beside it. */
  tabIndex: number;
}) {
  return (
    <MenuSlot onKeyDown={(event) => event.stopPropagation()}>
      <Menu
        trigger={(props) => (
          <IconButton
            {...props}
            label={`More actions for “${title.title}”`}
            size={34}
            variant="ghost"
            tabIndex={tabIndex}
          >
            <MoreIcon size={18} />
          </IconButton>
        )}
      >
        <MenuItem
          hint="Change the title, year and poster by hand"
          onSelect={() => menu.onEdit(title)}
        >
          Edit details
        </MenuItem>
        <MenuItem
          hint="Fetch details and artwork again"
          onSelect={() => menu.onSync(title)}
        >
          Sync with TMDB
        </MenuItem>
        <MenuItem
          hint="Back to its title, files and watch history"
          disabled={title.details === 'none'}
          onSelect={() => menu.onClear(title)}
        >
          Clear details
        </MenuItem>
        <MenuDivider />
        <MenuItem
          hint="Take it out of FamilyFlix"
          danger
          onSelect={() => menu.onDelete(title)}
        >
          Delete…
        </MenuItem>
      </Menu>
    </MenuSlot>
  );
}

/** A Title folder row's body, its words `titleFolderView`'s. */
function TitleBody({
  row,
  tmdbRatings,
  tabIndex,
  focusRef,
  onPress,
  leaf,
  inPlaylist,
}: {
  row: TitleTreeRow;
  tmdbRatings: boolean;
  tabIndex: number;
  focusRef: (element: HTMLElement | null) => void;
  onPress: () => void;
  /** The row opens nothing, its chevron keeps its place. */
  leaf: boolean;
  inPlaylist?: boolean;
}) {
  const view = titleFolderView(row.title);
  const rating = titleRating(row.title, tmdbRatings);
  const badge =
    inPlaylist === undefined ? view.badge : inPlaylist ? 'In playlist' : null;
  return (
    <MainButton
      ref={focusRef}
      type="button"
      tabIndex={tabIndex}
      onClick={onPress}
    >
      <Chevron aria-hidden="true" $open={row.open} $hidden={leaf}>
        <ChevronRightIcon size={16} />
      </Chevron>
      <Tile aria-hidden="true" $folder={false}>
        <FolderIcon size={16} />
      </Tile>
      <Text>
        <Heading>
          <Name $mono={false}>
            {row.hit === null ? (
              row.title.title
            ) : (
              <>
                {row.hit.before}
                <Hit>{row.hit.match}</Hit>
                {row.hit.after}
              </>
            )}
          </Name>
          {view.year === null ? null : <Year>{view.year}</Year>}
          {rating === null ? null : (
            <Rating>
              <StarIcon size={12} />
              <span>{rating}</span>
            </Rating>
          )}
        </Heading>
        <Meta>
          {row.title.folderName === '' ? null : (
            <Sub>{row.title.folderName}</Sub>
          )}
          {badge === null ? null : <Badge>{badge}</Badge>}
          <span>{view.files}</span>
          <State>
            <Dot $tone={view.dot.tone} aria-hidden="true" />
            <span>{view.dot.label}</span>
          </State>
          {view.unreachable === null ? null : <Warn>{view.unreachable}</Warn>}
        </Meta>
      </Text>
    </MainButton>
  );
}
