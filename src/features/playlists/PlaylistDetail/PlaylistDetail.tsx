import { useNavigate, useParams } from 'react-router-dom';

import {
  BackButton,
  ConfirmDialog,
  DetailBackdrop,
  LoadMessage,
  MenuItem,
  PageHeader,
  PlaylistItemRow,
  PlaylistNameModal,
} from '@/components';
import { useDecodedArt } from '@/hooks/useDecodedArt/useDecodedArt';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { Button, MoreIcon, PageColumn, RepeatIcon } from '@/primitives';
import {
  gradientFromId,
  imageUrl,
  playlistPlayPath,
  playlistsTabPath,
} from '@/utils';
import { deletedPlaylistState } from '../deletedPlaylistState/deletedPlaylistState';
import { PlaylistAddModal } from '../PlaylistAddModal/PlaylistAddModal';
import { playlistCurrent } from '../playlistCurrent/playlistCurrent';
import { playlistItemRow } from '../playlistItemRow/playlistItemRow';
import { playlistMeta } from '../playlistMeta/playlistMeta';
import { useAddTitles } from '../useAddTitles/useAddTitles';
import { useDeletePlaylist } from '../useDeletePlaylist/useDeletePlaylist';
import { usePlaylistDetail } from '../usePlaylistDetail/usePlaylistDetail';
import { useRenamePlaylist } from '../useRenamePlaylist/useRenamePlaylist';
import {
  Controls,
  Empty,
  EmptyBody,
  EmptyTitle,
  Footnote,
  Items,
  LoopPill,
  Meta,
  MetaRow,
  MoreButton,
  PageMenu,
  Words,
} from './PlaylistDetail.styles';

/** The **Loop** pill's `title`, and the sentence under the items. */
const LOOP_WORDS = {
  on: {
    tip: 'Looping: starts over after the last title',
    footnote:
      'Loop is on: after the last title it starts again from the first.',
  },
  off: {
    tip: 'Loop: start over after the last title',
    footnote: 'It plays top to bottom and stops after the last title.',
  },
};

const BACK_LABEL = 'Back to playlists';
const MORE_LABEL = 'More for this playlist';

/** The page's **Landing**. */
const LANDING = playlistsTabPath();

/**
 * The **Playlist page**'s organism (`page.PlaylistPage`): the playlist's name
 * over its meta line, then a row per title in playing order, each opening the
 * title's page, over the first title's **Detail backdrop**; or the empty words
 * while it holds nothing. _Play_, beside the name, runs the **Playlist queue**
 * from the top, or _Resume · 3 of 9_ from its **Playlist cursor**, and is
 * absent while the queue is empty. The row the playlist is on says so. The ⋯
 * after it holds _Rename_, which opens the name dialog, and _Delete playlist_,
 * which asks first, then replaces the page with the tab, handing it the
 * playlist for the **Undo notice**. A row's ⋯ moves it or takes it out. The
 * **Loop** pill turns Loop on and off, and the sentence under the rows says
 * what it does. _Add titles_, offered again by the empty words, opens the **Add
 * titles dialog**. One that isn't there says so and leads back to the tab.
 *
 * The backdrop is drawn once decoded (`useDecodedArt`), as the title pages draw
 * theirs: the gradient alone until then, then the whole picture.
 */
export function PlaylistDetail() {
  const { id = '' } = useParams<{ id: string }>();
  const goBack = useGoBack(LANDING);

  // Back is drawn once, above whichever state the read is in, as the Season
  // page draws it.
  return (
    <>
      <BackButton onClick={goBack} label={BACK_LABEL} />
      <PlaylistBody key={id} id={id} />
    </>
  );
}

/** The playlist in whichever state its read is in. */
function PlaylistBody({ id }: { id: string }) {
  const navigate = useNavigate();
  const {
    status,
    data,
    retry,
    toggleLoop,
    rename,
    remove,
    holds,
    toggleItem,
    addItems,
    menuItemsFor,
  } = usePlaylistDetail(id);
  const { adding, addButton, startAdd, endAdd } = useAddTitles();
  const { start: startRename, modal } = useRenamePlaylist(rename);
  const { start: startDelete, modal: deleteModal } = useDeletePlaylist(() =>
    remove((before) =>
      navigate(LANDING, {
        replace: true,
        state: deletedPlaylistState(before),
      })
    )
  );
  const first = data?.items[0];
  const backdropUrl = useDecodedArt(imageUrl(first?.art.backdropPath ?? null));

  if (status === 'loading') {
    return null;
  }
  if (status === 'error') {
    return (
      <Words>
        <PageColumn layer>
          <LoadMessage
            title="Couldn’t load this playlist"
            body="Something went wrong reading it."
            action={
              <Button label="Retry" variant="secondary" onClick={retry} />
            }
          />
        </PageColumn>
      </Words>
    );
  }
  if (data === null) {
    return (
      <Words>
        <PageColumn layer>
          <LoadMessage
            title="That playlist isn’t here"
            action={
              <Button label={BACK_LABEL} to={LANDING} variant="secondary" />
            }
          />
        </PageColumn>
      </Words>
    );
  }

  const current = playlistCurrent(data);
  const { loop } = data.playlist;
  const loopWords = loop ? LOOP_WORDS.on : LOOP_WORDS.off;

  return (
    <>
      {first === undefined ? null : (
        <DetailBackdrop
          url={backdropUrl}
          {...gradientFromId(first.art.titleId)}
        />
      )}
      <Words>
        <PageColumn layer>
          <PageHeader
            eyebrow="Playlist"
            heading={data.playlist.name}
            end={
              <>
                {current === null ? null : (
                  <Button
                    label={current.playLabel}
                    icon="play"
                    onClick={() =>
                      navigate(
                        playlistPlayPath(data.playlist.id, current.entry)
                      )
                    }
                  />
                )}
                <PageMenu
                  shieldsPage
                  trigger={(props) => (
                    <MoreButton
                      {...props}
                      label={MORE_LABEL}
                      title={MORE_LABEL}
                      size={42}
                      variant="outline"
                    >
                      <MoreIcon size={20} />
                    </MoreButton>
                  )}
                >
                  <MenuItem onSelect={() => startRename(data.playlist.name)}>
                    Rename
                  </MenuItem>
                  <MenuItem danger onSelect={() => startDelete(data.playlist)}>
                    Delete playlist
                  </MenuItem>
                </PageMenu>
              </>
            }
          />
          <MetaRow>
            <Meta>{playlistMeta(data)}</Meta>
            <Controls>
              <LoopPill
                type="button"
                $on={loop}
                aria-pressed={loop}
                title={loopWords.tip}
                onClick={toggleLoop}
              >
                <RepeatIcon size={16} />
                <span>Loop</span>
              </LoopPill>
              <Button
                ref={addButton}
                label="Add titles"
                variant="secondary"
                onClick={startAdd}
              />
            </Controls>
          </MetaRow>
          {data.items.length === 0 ? (
            <Empty>
              <EmptyTitle>Nothing in this playlist yet</EmptyTitle>
              <EmptyBody>
                Add movies, whole series or single seasons. They play in the
                order you list them.
              </EmptyBody>
              <Button label="Add titles" onClick={startAdd} />
            </Empty>
          ) : (
            <>
              <Items>
                {data.items.map((item, index) => {
                  const { row, path } = playlistItemRow(
                    item,
                    index,
                    item.key === current?.entry.itemKey
                      ? current.rowLabel
                      : null
                  );
                  return (
                    <li key={item.key}>
                      <PlaylistItemRow
                        item={row}
                        menuItems={menuItemsFor(item)}
                        onOpen={() => navigate(path)}
                      />
                    </li>
                  );
                })}
              </Items>
              <Footnote>{loopWords.footnote}</Footnote>
            </>
          )}
        </PageColumn>
      </Words>
      <PlaylistAddModal
        open={adding}
        playlist={data}
        holds={holds}
        onToggle={toggleItem}
        onAdd={addItems}
        onClose={endAdd}
      />
      <PlaylistNameModal {...modal} />
      <ConfirmDialog {...deleteModal} />
    </>
  );
}
