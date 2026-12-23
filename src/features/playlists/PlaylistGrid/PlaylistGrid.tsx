import { useNavigate } from 'react-router-dom';

import { LoadMessage, PlaylistCard, PlaylistNameModal } from '@/components';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { Button, PlusIcon } from '@/primitives';
import { playlistPath, spellCount } from '@/utils';
import { fetchPlaylists } from '../api/api';
import { playlistMeta } from '../playlistMeta/playlistMeta';
import { useNewPlaylist } from '../useNewPlaylist/useNewPlaylist';
import {
  Count,
  Empty,
  EmptyBody,
  EmptyTitle,
  Grid,
  Heading,
  HeadingRow,
  NewPill,
} from './PlaylistGrid.styles';

const NEW = 'New playlist';

/**
 * The Playlists tab's body (`feat.PlaylistGrid`): _Playlists_ and _New
 * playlist_ over the count and the **Playlist cards**, in the order made; with
 * none made, what a playlist is and a second _New playlist_. A card opens its
 * **Playlist page**, and so does a playlist once made. Nothing is drawn until
 * the read lands.
 */
export function PlaylistGrid() {
  const navigate = useNavigate();
  const { status, data, retry } = useBrowseLoad(fetchPlaylists, 'playlists');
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
  if (data === null) {
    return null;
  }

  return (
    <section>
      <HeadingRow>
        <Heading>Playlists</Heading>
        <NewPill type="button" onClick={start}>
          <PlusIcon size={18} />
          {NEW}
        </NewPill>
      </HeadingRow>
      {data.length === 0 ? (
        <Empty>
          <EmptyTitle>No playlists yet</EmptyTitle>
          <EmptyBody>
            A playlist plays movies, whole series and single seasons one after
            another, in the order you choose, and can loop.
          </EmptyBody>
          <Button label={NEW} onClick={start} />
        </Empty>
      ) : (
        <>
          <Count>{spellCount(data.length, 'playlist')}</Count>
          <Grid>
            {data.map((summary) => (
              <PlaylistCard
                key={summary.playlist.id}
                playlist={{
                  name: summary.playlist.name,
                  meta: playlistMeta(summary),
                }}
                onOpen={() => navigate(playlistPath(summary.playlist.id))}
              />
            ))}
          </Grid>
        </>
      )}
      <PlaylistNameModal {...modal} />
    </section>
  );
}
