import { Modal, PillTabs, SearchBar } from '@/components';
import { Button, CloseIcon, IconButton } from '@/primitives';
import type { PlaylistDetail, PlaylistItem, TitleTab } from '@/types';
import { PlaylistAddList } from '../PlaylistAddList/PlaylistAddList';
import { playlistMeta } from '../playlistMeta/playlistMeta';
import { useAddSearch } from '../useAddSearch/useAddSearch';
import {
  Count,
  Foot,
  FootNote,
  Head,
  Heading,
  Search,
  Sheet,
  Tabs,
  Titles,
  Toolbar,
} from './PlaylistAddModal.styles';

export interface PlaylistAddModalProps {
  playlist: PlaylistDetail;
  /** Whether the playlist holds the title. */
  holds: (item: PlaylistItem) => boolean;
  /** Put the title in, or take it out. */
  onToggle: (item: PlaylistItem) => void;
  onClose: () => void;
}

const TABS: { value: TitleTab; label: string }[] = [
  { value: 'movies', label: 'Movies' },
  { value: 'series', label: 'Series' },
];

const PLACEHOLDERS: Record<TitleTab, string> = {
  movies: 'Search your movies',
  series: 'Search your series',
};

/**
 * The **Add titles dialog** (`feat.PlaylistAddModal`): the library's movies and
 * whole series, each with a toggle that acts at once, so _Done_ only closes.
 * One size whatever it lists: the list scrolls, and the rest stays put. Mounted
 * as it opens, on _Movies_ with nothing searched.
 */
export function PlaylistAddModal({
  playlist,
  holds,
  onToggle,
  onClose,
}: PlaylistAddModalProps) {
  const { tab, query, limit, onTab, onQuery, showMore } = useAddSearch();
  const { name } = playlist.playlist;
  const heading = `Add titles to “${name}”`;

  return (
    <Modal open bare size="picker" title={heading} onClose={onClose}>
      <Sheet>
        <Head>
          <Titles>
            <Heading>{heading}</Heading>
            <Count>{playlistMeta(playlist)}</Count>
          </Titles>
          <IconButton label="Done" title="Done" size={38} onClick={onClose}>
            <CloseIcon size={20} />
          </IconButton>
        </Head>
        <Toolbar>
          <Search>
            <SearchBar
              value={query}
              placeholder={PLACEHOLDERS[tab]}
              onChange={onQuery}
            />
          </Search>
          <Tabs>
            <PillTabs
              label="Add from"
              options={TABS}
              value={tab}
              onChange={onTab}
            />
          </Tabs>
        </Toolbar>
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
        <Foot>
          <FootNote>A season is added from its own page.</FootNote>
          <Button label="Done" onClick={onClose} />
        </Foot>
      </Sheet>
    </Modal>
  );
}
