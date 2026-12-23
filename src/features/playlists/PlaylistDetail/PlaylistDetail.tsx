import { useParams } from 'react-router-dom';

import { BackButton, LoadMessage, PageHeader } from '@/components';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { Button } from '@/primitives';
import { playlistsTabPath } from '@/utils';
import { fetchPlaylist } from '../api/api';
import { playlistMeta } from '../playlistMeta/playlistMeta';
import {
  Column,
  Empty,
  EmptyBody,
  EmptyTitle,
  Items,
  Meta,
} from './PlaylistDetail.styles';

const BACK_LABEL = 'Back to playlists';

/** The page's **Landing**. */
const LANDING = playlistsTabPath();

/**
 * The **Playlist page**'s organism (`page.PlaylistPage`): the playlist's name
 * over its meta line, then its items by title in playing order, or the empty
 * words while it holds nothing. One that isn't there says so and leads back to the tab.
 */
export function PlaylistDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const goBack = useGoBack(LANDING);

  // Back is drawn once, above whichever state the read is in, as the Season
  // page draws it.
  return (
    <>
      <BackButton onClick={goBack} label={BACK_LABEL} />
      <Column>
        <PlaylistBody id={id} />
      </Column>
    </>
  );
}

/** The playlist in whichever state its read is in. */
function PlaylistBody({ id }: { id: string }) {
  const { status, data, retry } = useBrowseLoad(() => fetchPlaylist(id), id);

  if (status === 'loading') {
    return null;
  }
  if (status === 'error') {
    return (
      <LoadMessage
        title="Couldn’t load this playlist"
        body="Something went wrong reading it."
        action={<Button label="Retry" variant="secondary" onClick={retry} />}
      />
    );
  }
  if (data === null) {
    return (
      <LoadMessage
        title="That playlist isn’t here"
        action={<Button label={BACK_LABEL} to={LANDING} variant="secondary" />}
      />
    );
  }

  return (
    <>
      <PageHeader eyebrow="Playlist" heading={data.playlist.name} />
      <Meta>{playlistMeta(data)}</Meta>
      {data.titleCount === 0 ? (
        <Empty>
          <EmptyTitle>Nothing in this playlist yet</EmptyTitle>
          <EmptyBody>
            Add movies, whole series or single seasons. They play in the order
            you list them.
          </EmptyBody>
        </Empty>
      ) : (
        <Items>
          {data.items.map(({ key, title }) => (
            <li key={key}>{title}</li>
          ))}
        </Items>
      )}
    </>
  );
}
