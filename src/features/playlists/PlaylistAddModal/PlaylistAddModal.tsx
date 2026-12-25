import { Modal, PillTabs, SearchBar } from '@/components';
import { CloseIcon, IconButton } from '@/primitives';
import type { PlaylistDetail, PlaylistItem, TitleTab } from '@/types';
import { PlaylistAddFolders } from '../PlaylistAddFolders/PlaylistAddFolders';
import { PlaylistAddFoot } from '../PlaylistAddFoot/PlaylistAddFoot';
import { PlaylistAddList } from '../PlaylistAddList/PlaylistAddList';
import { playlistMeta } from '../playlistMeta/playlistMeta';
import { useAddSearch, type AddTab } from '../useAddSearch/useAddSearch';
import {
  Count,
  Head,
  Heading,
  Search,
  Sheet,
  Tabs,
  Titles,
  Toolbar,
} from './PlaylistAddModal.styles';

export interface PlaylistAddModalProps {
  open: boolean;
  playlist: PlaylistDetail;
  /** Whether the playlist holds the title. */
  holds: (item: PlaylistItem) => boolean;
  /** Put the title in, or take it out. */
  onToggle: (item: PlaylistItem) => void;
  /** Put a **Pick** in at the end, in one press. */
  onAdd: (items: PlaylistItem[]) => void;
  onClose: () => void;
}

const TABS: { value: AddTab; label: string }[] = [
  { value: 'movies', label: 'Movies' },
  { value: 'series', label: 'Series' },
  { value: 'folders', label: 'Folders' },
];

const PLACEHOLDERS: Record<TitleTab, string> = {
  movies: 'Search your movies',
  series: 'Search your series',
};

const headingOf = ({ playlist }: PlaylistDetail) =>
  `Add titles to “${playlist.name}”`;

/**
 * The **Add titles dialog** (`feat.PlaylistAddModal`): the library's movies and
 * whole series, each with a toggle that acts at once, so _Done_ only closes;
 * and _Folders_, the **Library tree**, whose **Pick** is added in one press.
 * One size whatever it lists: the list scrolls, and the rest stays put. Every
 * opening starts on _Movies_ with nothing searched.
 */
export function PlaylistAddModal({ open, ...sheet }: PlaylistAddModalProps) {
  const heading = headingOf(sheet.playlist);

  return (
    <Modal
      open={open}
      bare
      size="picker"
      title={heading}
      onClose={sheet.onClose}
    >
      <AddSheet {...sheet} />
    </Modal>
  );
}

/** The dialog's content, which holds its search: the Modal mounts it afresh. */
function AddSheet({
  playlist,
  holds,
  onToggle,
  onAdd,
  onClose,
}: Omit<PlaylistAddModalProps, 'open'>) {
  const { tab, query, limit, onTab, onQuery, showMore } = useAddSearch();
  const { name } = playlist.playlist;

  return (
    <Sheet>
      <Head>
        <Titles>
          <Heading>{headingOf(playlist)}</Heading>
          <Count>{playlistMeta(playlist)}</Count>
        </Titles>
        <IconButton label="Done" title="Done" size={38} onClick={onClose}>
          <CloseIcon size={20} />
        </IconButton>
      </Head>
      <Toolbar>
        {tab === 'folders' ? null : (
          <Search>
            <SearchBar
              value={query}
              placeholder={PLACEHOLDERS[tab]}
              onChange={onQuery}
            />
          </Search>
        )}
        <Tabs>
          <PillTabs
            label="Add from"
            options={TABS}
            value={tab}
            onChange={onTab}
          />
        </Tabs>
      </Toolbar>
      {tab === 'folders' ? (
        <PlaylistAddFolders
          items={playlist.playlist.items}
          onAdd={onAdd}
          onClose={onClose}
        />
      ) : (
        <>
          <PlaylistAddList
            key={tab}
            tab={tab}
            query={query}
            limit={limit}
            playlistName={name}
            holds={holds}
            onToggle={onToggle}
            onMore={showMore}
          />
          <PlaylistAddFoot
            note="A season is added from its own page."
            onClose={onClose}
          />
        </>
      )}
    </Sheet>
  );
}
