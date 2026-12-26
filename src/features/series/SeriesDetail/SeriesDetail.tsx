import { useNavigate, useParams } from 'react-router-dom';

import {
  CircleToggle,
  CreditsRow,
  DetailBackdrop,
  ExpandableText,
  MenuItem,
  SeasonCard,
} from '@/components';
import {
  Artwork,
  Button,
  CheckIcon,
  Chip,
  HeartIcon,
  HeartOutlineIcon,
  PageColumn,
} from '@/primitives';
import { AddToPlaylist } from '@/features/playlists/AddToPlaylist/AddToPlaylist';
import { useBackdropClip } from '@/hooks/useBackdropClip/useBackdropClip';
import { useDecodedArt } from '@/hooks/useDecodedArt/useDecodedArt';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { episodePlayPath, seasonPath } from '@/utils';
import { LoadingSeries } from '../LoadingSeries/LoadingSeries';
import { SeriesEditMenu } from '../SeriesEditMenu/SeriesEditMenu';
import { SeriesMetaLine } from '../SeriesMetaLine/SeriesMetaLine';
import { useSeriesDetail } from '../useSeriesDetail/useSeriesDetail';
import {
  Hero,
  PosterColumn,
  PosterFrame,
  TopTag,
  PosterTitle,
  Main,
  Title,
  Genres,
  ActionRow,
  Progress,
  SynopsisWrap,
  DetailMessage,
  SeasonsSection,
  SeasonsHeading,
  SeasonsGrid,
} from './SeriesDetail.styles';
import { WatchedMenu } from '../watchedMenu.styles';

/** The synopsis measure, from `page.SeriesPage.dc.html`. */
const SYNOPSIS_LINES = 4;
const SYNOPSIS_FONT_SIZE = 17;
const SYNOPSIS_MAX_WIDTH = 640;

/** The two circles' glyphs, from `page.SeriesPage.dc.html`. */
const CHECK_SIZE = 24;
const HEART_SIZE = 24;

/** The heart's tips and names, the movie page's words. */
const FAVORITE_TIP = {
  on: 'In Favorites, click to remove',
  off: 'Add to Favorites',
};

/**
 * The series page's organism: `page.SeriesPage`'s hero over one read of
 * `GET /api/series/:id` — the art, the title, a meta line of the **Year
 * range**, the counts and read-only stars, the genre chips, the one Resume /
 * Play button, the progress line, the synopsis and the credits. Everything it
 * draws was decided by `seriesView`.
 *
 * Under the hero, the Seasons grid: one Season card per season, each opening
 * its season page. Beside the button, two circles: the check, which opens the
 * **Watched menu** over the whole show, then the series' heart; after them the
 * **Playlist button**, for the whole show. Each edit is shown at once, put back
 * if the save is refused. The play button opens the player on the episode it
 * names, as a push.
 *
 * The backdrop is drawn once decoded (`useDecodedArt`): the gradient alone
 * until then, then the whole picture, never in bands; one warmed from its card
 * is in the first paint. Its **Backdrop clip** plays over it when
 * `useBackdropClip` says so.
 */
export function SeriesDetail() {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const detail = useSeriesDetail(id ?? '');
  const poster = useImageFallback(
    detail.status === 'ready' ? detail.series.posterUrl : null
  );
  const backdropUrl = useDecodedArt(
    detail.status === 'ready' ? detail.series.backdropUrl : null
  );
  const clipUrl = useBackdropClip(
    detail.status === 'ready' ? detail.series.backdropClipUrl : null
  );

  if (detail.status === 'loading') {
    return <LoadingSeries />;
  }
  // The movie page's not-found face: a way back, and no Retry.
  if (detail.status === 'not-found') {
    return (
      <DetailMessage
        title="That series isn’t here"
        body="It may have been removed from your library."
        action={<Button label="Back to library" to="/" variant="secondary" />}
      />
    );
  }
  if (detail.status === 'error') {
    return (
      <DetailMessage
        title="Couldn’t load this series"
        body="Something went wrong reading it."
        action={
          <Button label="Retry" variant="secondary" onClick={detail.retry} />
        }
      />
    );
  }

  const { series } = detail;
  const posterUrl = poster.url;
  const playId = series.playEpisodeId;

  return (
    <>
      <DetailBackdrop
        url={backdropUrl}
        g1={series.g1}
        g2={series.g2}
        clipUrl={clipUrl}
      />
      <SeriesEditMenu
        seriesId={series.id}
        title={series.title}
        deleteFacts={series.deleteFacts}
      />

      <PageColumn hero layer>
        <Hero>
          <PosterColumn>
            <PosterFrame>
              <Artwork
                poster
                image
                url={posterUrl}
                g1={series.g1}
                g2={series.g2}
                onError={poster.onError}
              />
              {posterUrl ? null : (
                <>
                  {series.topTag === null ? null : (
                    <TopTag>{series.topTag}</TopTag>
                  )}
                  <PosterTitle>{series.title}</PosterTitle>
                </>
              )}
            </PosterFrame>
          </PosterColumn>

          <Main>
            <Title>{series.title}</Title>

            <SeriesMetaLine
              yearLabel={series.yearLabel}
              countLabel={series.countLabel}
              ratingPercent={series.ratingPercent}
              ratingSource={series.ratingSource}
            />

            <Genres>
              {series.genres.map((genre) => (
                <Chip key={genre} label={genre} size="sm" />
              ))}
            </Genres>

            <ActionRow>
              <Button
                label={series.playLabel}
                variant="primary"
                size="lg"
                icon="play"
                onClick={
                  playId === null
                    ? undefined
                    : () => navigate(episodePlayPath(playId))
                }
              />
              <WatchedMenu
                shieldsPage
                align="left"
                trigger={(props) => (
                  <CircleToggle
                    on={series.isWatched}
                    label="Watched"
                    {...props}
                  >
                    <CheckIcon size={CHECK_SIZE} />
                  </CircleToggle>
                )}
              >
                <MenuItem onSelect={() => detail.markAll()}>
                  Mark series as watched
                </MenuItem>
                <MenuItem danger onSelect={() => detail.resetAll()}>
                  Reset all seasons
                </MenuItem>
              </WatchedMenu>
              <CircleToggle
                on={series.isFavorite}
                label={series.isFavorite ? FAVORITE_TIP.on : FAVORITE_TIP.off}
                onClick={detail.toggleFavorite}
              >
                {series.isFavorite ? (
                  <HeartIcon size={HEART_SIZE} />
                ) : (
                  <HeartOutlineIcon size={HEART_SIZE} />
                )}
              </CircleToggle>
              <AddToPlaylist
                item={{ kind: 'series', seriesId: series.id }}
                title={series.title}
              />
              <Progress>{series.progressLabel}</Progress>
            </ActionRow>

            {series.synopsis === null ? null : (
              <SynopsisWrap>
                <ExpandableText
                  text={series.synopsis}
                  lines={SYNOPSIS_LINES}
                  fontSize={SYNOPSIS_FONT_SIZE}
                  maxWidth={SYNOPSIS_MAX_WIDTH}
                />
              </SynopsisWrap>
            )}

            <CreditsRow
              leadLabel="Created by"
              lead={series.creator}
              castLabel="Starring"
              castText={series.castText}
              hasCredits={series.hasCredits}
            />
          </Main>
        </Hero>

        <SeasonsSection>
          <SeasonsHeading>Seasons</SeasonsHeading>
          <SeasonsGrid>
            {series.seasons.map((season) => (
              <SeasonCard
                key={season.number}
                season={season}
                onOpen={() => navigate(seasonPath(series.id, season.number))}
              />
            ))}
          </SeasonsGrid>
        </SeasonsSection>
      </PageColumn>
    </>
  );
}
