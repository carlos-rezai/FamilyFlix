import { useNavigate, useSearchParams } from 'react-router-dom';

import {
  ConfirmDialog,
  LoadMessage,
  PlaylistCard,
  PlaylistNameModal,
  RowEditButton,
} from '@/components';
import { EmptyHome } from '@/features/library/EmptyHome/EmptyHome';
import { Button, PlusIcon } from '@/primitives';
import { parseLibraryQuery, playlistPath, spellCount } from '@/utils';
import { playlistCard } from '../playlistCard/playlistCard';
import { useNewPlaylist } from '../useNewPlaylist/useNewPlaylist';
import { usePlaylistGrid } from '../usePlaylistGrid/usePlaylistGrid';
import {
  Count,
  Empty,
  EmptyBody,
  EmptyTitle,
  Grid,
  Heading,
  HeadingRow,
  Hint,
  NewPill,
} from './PlaylistGrid.styles';

const TITLE = 'Playlists';
const NEW = 'New playlist';

/**
 * The Playlists tab's body (`feat.PlaylistGrid`): _Playlists_ and _New
 * playlist_ over the count and the **Playlist cards**, in the order made; with
 * none made, what a playlist is and a second _New playlist_, or the **Empty
 * home** while the library holds no title. The URL's search
 * narrows the cards by name, here over the one read, and leaves the count at
 * every playlist; one that finds none says so. A card opens its **Playlist
 * page**, and so does a playlist once made. _Edit_, drawn with cards only, puts
 * a _Delete_ on each, which asks first. Nothing is drawn until the read lands.
 */
export function PlaylistGrid() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { search = '' } = parseLibraryQuery(searchParams);
  const {
    status,
    emptyHome,
    shown,
    count,
    retry,
    editing,
    toggleEditing,
    askDelete,
    deleteRef,
    newRef,
    deleteModal,
  } = usePlaylistGrid(search);
  const { start, modal } = useNewPlaylist((playlist) =>
    navigate(playlistPath(playlist.id))
  );

  if (status === 'error') {
    return (
      <LoadMessage
        title="Couldn’t load your playlists"
        body="Something went wrong reading your playlists."
        action={<Button label="Retry" variant="secondary" onClick={retry} />}
      />
    );
  }
  if (status === 'loading') {
    return null;
  }
  if (emptyHome) {
    return <EmptyHome />;
  }

  return (
    <section>
      <HeadingRow>
        <Heading>{TITLE}</Heading>
        {shown.length > 0 && (
          <RowEditButton
            editing={editing}
            rowName={TITLE}
            onClick={toggleEditing}
          />
        )}
        {shown.length > 0 && editing && (
          <Hint role="status">
            Delete playlists you no longer need. Their titles stay in your
            library.
          </Hint>
        )}
        <NewPill ref={newRef} type="button" onClick={start}>
          <PlusIcon size={18} />
          {NEW}
        </NewPill>
      </HeadingRow>
      {count === 0 ? (
        <Empty>
          <EmptyTitle>No playlists yet</EmptyTitle>
          <EmptyBody>
            A playlist plays movies, whole series and single seasons one after
            another, in the order you choose, and can loop.
          </EmptyBody>
          <Button label={NEW} onClick={start} />
        </Empty>
      ) : shown.length === 0 ? (
        <LoadMessage
          title="Nothing here"
          body={`No playlist matches “${search}”.`}
        />
      ) : (
        <>
          <Count>{spellCount(count, 'playlist')}</Count>
          <Grid>
            {shown.map((summary) => (
              <PlaylistCard
                key={summary.playlist.id}
                playlist={playlistCard(summary)}
                onOpen={() => navigate(playlistPath(summary.playlist.id))}
                editing={editing}
                onRemove={() => askDelete(summary.playlist)}
                removeRef={deleteRef(summary.playlist.id)}
              />
            ))}
          </Grid>
        </>
      )}
      <PlaylistNameModal {...modal} />
      <ConfirmDialog {...deleteModal} />
    </section>
  );
}
