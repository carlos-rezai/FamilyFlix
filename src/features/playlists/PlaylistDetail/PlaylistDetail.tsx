import { useNavigate, useParams } from 'react-router-dom';

import { fetchPlaylist } from '@/api/fetchPlaylist/fetchPlaylist';
import {
  BackButton,
  DetailBackdrop,
  LoadMessage,
  PageHeader,
  PlaylistItemRow,
} from '@/components';
import { useBrowseLoad } from '@/hooks/useBrowseLoad/useBrowseLoad';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { Button } from '@/primitives';
import {
  gradientFromId,
  imageUrl,
  playlistPlayPath,
  playlistsTabPath,
} from '@/utils';
import { playlistCurrent } from '../playlistCurrent/playlistCurrent';
import { playlistItemRow } from '../playlistItemRow/playlistItemRow';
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
 * over its meta line, then a row per title in playing order, each opening the
 * title's page, over the first title's **Detail backdrop**; or the empty words
 * while it holds nothing. _Play_, beside the name, runs the **Playlist queue**
 * from the top, or _Resume · 3 of 9_ from its **Playlist cursor**, and is
 * absent while the queue is empty. The row the playlist is on says so. One
 * that isn't there says so and leads back to the tab.
 */
export function PlaylistDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const goBack = useGoBack(LANDING);

  // Back is drawn once, above whichever state the read is in, as the Season
  // page draws it.
  return (
    <>
      <BackButton onClick={goBack} label={BACK_LABEL} />
      <PlaylistBody id={id} />
    </>
  );
}

/** The playlist in whichever state its read is in. */
function PlaylistBody({ id }: { id: string }) {
  const navigate = useNavigate();
  const { status, data, retry } = useBrowseLoad(() => fetchPlaylist(id), id);

  if (status === 'loading') {
    return null;
  }
  if (status === 'error') {
    return (
      <Column>
        <LoadMessage
          title="Couldn’t load this playlist"
          body="Something went wrong reading it."
          action={<Button label="Retry" variant="secondary" onClick={retry} />}
        />
      </Column>
    );
  }
  if (data === null) {
    return (
      <Column>
        <LoadMessage
          title="That playlist isn’t here"
          action={
            <Button label={BACK_LABEL} to={LANDING} variant="secondary" />
          }
        />
      </Column>
    );
  }

  const [first] = data.items;
  const current = playlistCurrent(data);

  return (
    <>
      {first === undefined ? null : (
        <DetailBackdrop
          url={imageUrl(first.art.backdropPath)}
          {...gradientFromId(first.art.titleId)}
        />
      )}
      <Column>
        <PageHeader
          eyebrow="Playlist"
          heading={data.playlist.name}
          end={
            current === null ? undefined : (
              <Button
                label={current.playLabel}
                icon="play"
                onClick={() =>
                  navigate(playlistPlayPath(data.playlist.id, current.entry))
                }
              />
            )
          }
        />
        <Meta>{playlistMeta(data)}</Meta>
        {data.items.length === 0 ? (
          <Empty>
            <EmptyTitle>Nothing in this playlist yet</EmptyTitle>
            <EmptyBody>
              Add movies, whole series or single seasons. They play in the order
              you list them.
            </EmptyBody>
          </Empty>
        ) : (
          <Items>
            {data.items.map((item, index) => {
              const { row, path } = playlistItemRow(
                item,
                index,
                item.key === current?.entry.itemKey ? current.rowLabel : null
              );
              return (
                <li key={item.key}>
                  <PlaylistItemRow item={row} onOpen={() => navigate(path)} />
                </li>
              );
            })}
          </Items>
        )}
      </Column>
    </>
  );
}
