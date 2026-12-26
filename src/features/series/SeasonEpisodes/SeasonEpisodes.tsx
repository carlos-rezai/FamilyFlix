import { useNavigate, useParams } from 'react-router-dom';

import {
  BackButton,
  DetailBackdrop,
  EpisodeRow,
  MenuItem,
  PageHeader,
  SeasonCard,
} from '@/components';
import { Button, PageColumn } from '@/primitives';
import { AddToPlaylist } from '@/features/playlists/AddToPlaylist/AddToPlaylist';
import { useDecodedArt } from '@/hooks/useDecodedArt/useDecodedArt';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { episodePlayPath, range, seasonPath, seriesPath } from '@/utils';
import { useSeasonEpisodes } from '../useSeasonEpisodes/useSeasonEpisodes';
import {
  CountRow,
  CountText,
  Spacer,
  WatchedPill,
  Caret,
  EpisodeList,
  OtherSeasons,
  OtherSeasonsHeading,
  OtherSeasonsGrid,
  SkeletonRow,
  Message,
} from './SeasonEpisodes.styles';
import { WatchedMenu } from '../watchedMenu.styles';

/** Back's name here: it goes to the series, the page's **Landing**. */
const BACK_LABEL = 'Back to series';

/** Placeholder rows held while the series loads. */
const SKELETON_ROWS = 4;

/**
 * The season page's organism — `page.SeasonPage` over the series read: the
 * series' **Detail backdrop**, as the **Series page** draws it, under _Back to
 * series_, the show's title over _Season N_, the _Resume E04_ / _Play E01_
 * button, the count line with the season's **Playlist button** and the
 * **Watched menu**, one **Episode row** per episode, and the _Other seasons_
 * cards. Everything it draws was decided by `seasonView`.
 *
 * The **Watched button**, the **Episode menu** and the **Watched menu** mark at
 * once and put back on refusal. The cards are a **Sideways move**, a
 * `replace`, so Back is one step to the series page, which is also the page's
 * **Landing**. The play button and a row open the player on their episode, as
 * a push.
 *
 * The backdrop is drawn once decoded (`useDecodedArt`), as the **Series page**
 * draws it: the gradient alone until then, then the whole picture.
 */
export function SeasonEpisodes() {
  const { id = '' } = useParams<{ id: string }>();
  const goBack = useGoBack(seriesPath(id));

  // Back is drawn once, above whichever state the season is in, so the button
  // a parent reaches for is the same element while it loads and after.
  return (
    <>
      <BackButton onClick={goBack} label={BACK_LABEL} />
      <SeasonBody />
    </>
  );
}

/** The season in whichever state its read is in: loading, missing, or there. */
function SeasonBody() {
  const navigate = useNavigate();
  const { id = '', n = '' } = useParams<{ id: string; n: string }>();
  const number = Number(n);
  const view = useSeasonEpisodes(id, number);
  const backdropUrl = useDecodedArt(
    view.status === 'ready' ? view.season.backdropUrl : null
  );

  if (view.status === 'loading') {
    return (
      <PageColumn layer role="status" aria-label="Loading season">
        {range(SKELETON_ROWS).map((row) => (
          <SkeletonRow key={row} />
        ))}
      </PageColumn>
    );
  }
  if (view.status === 'not-found') {
    return (
      <PageColumn layer>
        {view.seriesFound ? (
          <Message
            title="That season isn’t here"
            body="This series has no season by that number."
            action={
              <Button
                label="Back to series"
                to={seriesPath(id)}
                variant="secondary"
              />
            }
          />
        ) : (
          <Message
            title="That series isn’t here"
            body="It may have been removed from your library."
            action={
              <Button label="Back to library" to="/" variant="secondary" />
            }
          />
        )}
      </PageColumn>
    );
  }
  if (view.status === 'error') {
    return (
      <PageColumn layer>
        <Message
          title="Couldn’t load this season"
          body="Something went wrong reading it."
          action={
            <Button label="Retry" variant="secondary" onClick={view.retry} />
          }
        />
      </PageColumn>
    );
  }

  const { season } = view;
  const playId = season.playEpisodeId;

  return (
    <>
      <DetailBackdrop url={backdropUrl} g1={season.g1} g2={season.g2} />
      <PageColumn layer>
        <PageHeader
          eyebrow={season.seriesTitle}
          heading={season.seasonLabel}
          end={
            <Button
              label={season.playLabel}
              variant="primary"
              size="md"
              icon="play"
              onClick={
                playId === null
                  ? undefined
                  : () => navigate(episodePlayPath(playId))
              }
            />
          }
        />

        <CountRow>
          <CountText>{season.countLabel}</CountText>
          <CountText aria-hidden="true">·</CountText>
          <CountText>{season.watchedLabel}</CountText>
          <Spacer />
          <AddToPlaylist
            variant="pill"
            item={{
              kind: 'season',
              seriesId: season.seriesId,
              season: season.seasonNumber,
            }}
            title={`${season.seriesTitle} · ${season.seasonLabel}`}
          />
          <WatchedMenu
            shieldsPage
            trigger={(props) => (
              <WatchedPill type="button" {...props}>
                Watched<Caret aria-hidden="true">▾</Caret>
              </WatchedPill>
            )}
          >
            <MenuItem onSelect={() => view.markAll(season.seasonNumber)}>
              Mark season as watched
            </MenuItem>
            <MenuItem
              danger
              onSelect={() => view.resetAll(season.seasonNumber)}
            >
              Reset season
            </MenuItem>
          </WatchedMenu>
        </CountRow>

        <EpisodeList>
          {season.episodes.map((episode) => (
            <EpisodeRow
              key={episode.id}
              episode={episode}
              onOpen={() => navigate(episodePlayPath(episode.id))}
              onToggleWatched={() => view.toggleEpisode(episode.id)}
              menuItems={view.menuItemsFor(episode.id)}
            />
          ))}
        </EpisodeList>

        {season.otherSeasons.length === 0 ? null : (
          <OtherSeasons>
            <OtherSeasonsHeading>Other seasons</OtherSeasonsHeading>
            <OtherSeasonsGrid>
              {season.otherSeasons.map((other) => (
                <SeasonCard
                  key={other.number}
                  season={other}
                  onOpen={() =>
                    navigate(seasonPath(season.seriesId, other.number), {
                      replace: true,
                    })
                  }
                />
              ))}
            </OtherSeasonsGrid>
          </OtherSeasons>
        )}
      </PageColumn>
    </>
  );
}
