import { fetchMovieGrid } from '@/api/fetchMovieGrid/fetchMovieGrid';
import { fetchSeriesHome } from '@/api/fetchSeriesHome/fetchSeriesHome';
import { LoadMessage } from '@/components';
import { PAGE } from '@/features/library-tree/libraryTreeView/libraryTreeView';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { Button } from '@/primitives';
import type { PlaylistItem, TitleTab } from '@/types';
import {
  addableMovie,
  addableSeries,
  matchingTitles,
  type AddableTitle,
} from '../addableTitle/addableTitle';
import { PlaylistAddRow } from '../PlaylistAddRow/PlaylistAddRow';
import {
  Left,
  More,
  MoreLabel,
  NoMatch,
  Rows,
  Scroller,
} from './PlaylistAddList.styles';

export interface PlaylistAddListProps {
  tab: TitleTab;
  query: string;
  /** How many titles are drawn at most. */
  limit: number;
  playlistName: string;
  holds: (item: PlaylistItem) => boolean;
  onToggle: (item: PlaylistItem) => void;
  onMore: () => void;
}

/** One tab's read, A to Z, and the library's own words when it has nothing. */
const LISTS: Record<
  TitleTab,
  {
    read: () => Promise<AddableTitle[]>;
    refused: { title: string; body: string };
    empty: { title: string; body: string };
  }
> = {
  movies: {
    read: async () =>
      (await fetchMovieGrid({ sort: 'a-z' })).movies.map(addableMovie),
    refused: {
      title: 'Couldn’t load your library',
      body: 'Something went wrong reading your movies.',
    },
    empty: {
      title: 'Your library is empty',
      body: 'Add a movie to start filling your shelves.',
    },
  },
  series: {
    read: async () =>
      (await fetchSeriesHome({ sort: 'a-z' })).series.map(addableSeries),
    refused: {
      title: 'Couldn’t load your series',
      body: 'Something went wrong reading your series.',
    },
    empty: { title: 'All series', body: '0 series · 0 episodes' },
  },
};

/**
 * One tab of the **Add titles dialog**: every movie or every series, read once
 * and searched here, in the box that scrolls. Nothing is drawn until the read
 * lands. Mounted afresh for the other tab.
 */
export function PlaylistAddList({
  tab,
  query,
  limit,
  playlistName,
  holds,
  onToggle,
  onMore,
}: PlaylistAddListProps) {
  const { read, refused, empty } = LISTS[tab];
  const { status, data, retry } = useBrowseLoad(read, tab);

  if (status === 'error') {
    return (
      <Scroller>
        <LoadMessage
          {...refused}
          action={<Button label="Retry" variant="secondary" onClick={retry} />}
        />
      </Scroller>
    );
  }
  if (data === null) {
    return <Scroller />;
  }
  if (data.length === 0) {
    return (
      <Scroller>
        <LoadMessage {...empty} />
      </Scroller>
    );
  }

  const found = matchingTitles(data, query);
  const left = found.length - limit;

  return (
    <Scroller>
      {found.length === 0 ? (
        <NoMatch>Nothing matches “{query}”.</NoMatch>
      ) : (
        <Rows>
          {found.slice(0, limit).map((title) => (
            <li key={title.item.key}>
              <PlaylistAddRow
                title={title}
                playlistName={playlistName}
                added={holds(title.item)}
                onToggle={() => onToggle(title.item)}
              />
            </li>
          ))}
        </Rows>
      )}
      {left > 0 ? (
        <More type="button" onClick={onMore}>
          <MoreLabel>{`Show ${Math.min(PAGE, left)} more`}</MoreLabel>
          <Left>{`${left.toLocaleString('en-US')} left`}</Left>
        </More>
      ) : null}
    </Scroller>
  );
}
