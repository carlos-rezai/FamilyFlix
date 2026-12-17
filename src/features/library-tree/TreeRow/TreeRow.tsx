import { titleRowView } from '@/features/manage-library/libraryTitleView/libraryTitleView';
import {
  ChevronRightIcon,
  FolderIcon,
  ImageIcon,
  StarIcon,
  VideoIcon,
} from '@/primitives';
import {
  titleRating,
  type TreeRow as Row,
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
  Meta,
  MoreLabel,
  Name,
  Note,
  Rating,
  State,
  Sub,
  Text,
  Tile,
  Warn,
  Year,
} from './TreeRow.styles';

export interface TreeRowProps {
  /** The row drawn, `libraryTreeView`'s. */
  row: Row;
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
}

/**
 * One row of the **Library tree**, a `treeitem` at its level: a Library
 * folder row (its path or _Added in FamilyFlix_, _N titles_ or _Not scanned
 * yet_, _Can’t be reached right now_) that opens on a press; a Title folder
 * row (the title, the search's hit marked, its year or **Year range**, `★ 7.4` by the **Shown
 * rating**, its folder name, the badge, its counts, its **Details state**
 * and, unreachable, the danger line) that opens onto its files; a Season
 * folder row (its folder's name, _N episodes_) that opens onto its episodes;
 * a file row, its icon what it is on disk; _Show 50 more_ with _N left_; or
 * a note.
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
}: TreeRowProps) {
  const folder = row.kind === 'folder';
  const opens =
    row.kind === 'folder' || row.kind === 'title' || row.kind === 'season';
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
          onToggle={onToggle}
        />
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

/** A Title folder row's body, its words `titleRowView`'s. */
function TitleBody({
  row,
  tmdbRatings,
  tabIndex,
  focusRef,
  onToggle,
}: {
  row: Extract<Row, { kind: 'title' }>;
  tmdbRatings: boolean;
  tabIndex: number;
  focusRef: (element: HTMLElement | null) => void;
  onToggle: (key: string) => void;
}) {
  const view = titleRowView(row.title);
  const rating = titleRating(row.title, tmdbRatings);
  return (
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
          <Badge>{view.badge}</Badge>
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
