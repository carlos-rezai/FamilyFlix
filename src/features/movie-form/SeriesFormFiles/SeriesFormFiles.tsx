import {
  EpisodeFileRow,
  FileField,
  SubtitleRow,
  VideoRefusal,
} from '@/components';
import { FilePicker, ImageIcon } from '@/primitives';
import {
  LANGUAGE_POOL,
  type EpisodeFormRow,
  type MovieFormFile,
  type SeasonPosterSlot,
} from '@/types';
import { formatEpisodeTag } from '@/utils';

import {
  CARD_LABEL,
  BACKDROP_CHOOSE,
  BACKDROP_LABEL,
  POSTER_ACCEPT,
  POSTER_CHOOSE,
  POSTER_LABEL,
  SUBTITLE_ACCEPT,
  VIDEO_ACCEPT,
} from '../filesCard';
import { typedNumber } from '../formValues/formValues';
import type { EpisodeRefusal } from '../useEpisodeList/useEpisodeList';
import {
  Caption,
  Card,
  EpisodeRows,
  Episodes,
  EpisodesLabel,
  SeasonPosters,
  SeasonPostersLabel,
} from './SeriesFormFiles.styles';

/** The episodes section's name, and what its picker says. */
const EPISODES_LABEL = 'Episodes';
const EPISODES_ADD = 'Add episode files';

/** The _Season posters_ list's caption, and what an empty slot says. */
const SEASON_POSTERS_LABEL = 'Season posters';
const SEASON_POSTERS_LABEL_ID = 'season-posters-label';
const seasonPosterChoose = (season: number): string =>
  `Choose poster for season ${season}`;

/** A row's **Still** slot's name, and what it says while empty. */
const STILL_LABEL = 'Still';
const stillChoose = (tag: string): string => `Choose still for ${tag}`;
const stillRemoves = (tag: string): string => `still for ${tag}`;

/**
 * What a row is called in its still picker's name: its tag while both numbers
 * are typed, else its file's name — a blank number is a row mid-edit.
 */
function rowTag(row: EpisodeFormRow): string {
  const season = typedNumber(row.season);
  const number = typedNumber(row.number);
  return season === null || number === null
    ? row.file.filename
    : formatEpisodeTag({ season, number });
}

/** What a row's own subtitle picker says. */
const SUBTITLE_ADD = 'Add subtitle';

export interface SeriesFormFilesProps {
  /** What is in the poster slot, or `null` while it is empty. */
  poster: MovieFormFile | null;
  /** Reports the artwork that was picked — the `File` itself. */
  onPickPoster: (file: File) => void;
  /** Reports that the poster slot's ✕ was pressed. */
  onRemovePoster: () => void;
  /** What is in the **Backdrop** slot, or `null` while it is empty. */
  backdrop: MovieFormFile | null;
  /** Reports the backdrop the maintainer picked. */
  onPickBackdrop: (file: File) => void;
  /** Reports that the backdrop slot's ✕ was pressed. */
  onRemoveBackdrop: () => void;
  /**
   * One slot per **Season** the episode rows hold, in the order drawn — none
   * draws no list.
   */
  seasonPosters: readonly SeasonPosterSlot[];
  /** Reports the artwork picked into a season's slot. */
  onPickSeasonPoster: (season: number, file: File) => void;
  /** Reports that a season's ✕ was pressed. */
  onRemoveSeasonPoster: (season: number) => void;
  /** The **Episode file rows**, in the order they are held. */
  episodes: readonly EpisodeFormRow[];
  /** Each row the **Save gate** refuses, by its key, with why. */
  refusals: Readonly<Record<string, EpisodeRefusal>>;
  /**
   * Whether episode files can be picked: a browser, which reads no path, draws
   * no _＋ Add episode files_.
   */
  videoPicks: boolean;
  /** The last pick held a video in no linked folder: draws the refusal. */
  episodeRefused: boolean;
  /** Reports the refusal's _Link a folder in Settings_. */
  onOpenSettings: () => void;
  /** Reports every video picked in one dialog of _＋ Add episode files_. */
  onAddEpisodeFiles: (files: File[]) => void;
  onSeasonChange: (key: string, season: string) => void;
  onNumberChange: (key: string, number: string) => void;
  onEpisodeTitleChange: (key: string, title: string) => void;
  onRemoveEpisode: (key: string) => void;
  /**
   * Whether each row draws its **Still** slot, over the two handlers below —
   * none in a Series Resolve.
   */
  stills: boolean;
  /** Reports the image picked into the row holding `key`'s still slot. */
  onPickEpisodeStill: (key: string, file: File) => void;
  /** Reports that the row's still ✕ was pressed. */
  onRemoveEpisodeStill: (key: string) => void;
  /** Reports a track picked on the row holding `rowKey`. */
  onAddEpisodeSubtitle: (rowKey: string, file: File) => void;
  onChangeEpisodeSubtitleLanguage: (
    rowKey: string,
    subtitleKey: string,
    language: string
  ) => void;
  onRemoveEpisodeSubtitle: (rowKey: string, subtitleKey: string) => void;
}

/**
 * The Files card of the **Movie form** on the series kind —
 * `MovieFormFiles`' shape for a **Series**: the _Files_ caption, the Poster
 * slot, the **Backdrop** slot under it (on the edit and a Resolve),
 * the _Season posters_ list (one slot per **Season** the rows hold, labelled
 * `S01`, `S02`…) and the _Episodes_ label the **Episode file rows** sit
 * beside. No video slot (a series' videos are its episodes') and no subtitle
 * list of its own.
 */
export function SeriesFormFiles({
  poster,
  onPickPoster,
  onRemovePoster,
  backdrop,
  onPickBackdrop,
  onRemoveBackdrop,
  seasonPosters,
  onPickSeasonPoster,
  onRemoveSeasonPoster,
  episodes,
  refusals,
  videoPicks,
  episodeRefused,
  onOpenSettings,
  onAddEpisodeFiles,
  onSeasonChange,
  onNumberChange,
  onEpisodeTitleChange,
  onRemoveEpisode,
  stills,
  onPickEpisodeStill,
  onRemoveEpisodeStill,
  onAddEpisodeSubtitle,
  onChangeEpisodeSubtitleLanguage,
  onRemoveEpisodeSubtitle,
}: SeriesFormFilesProps) {
  return (
    <Card>
      <Caption>{CARD_LABEL}</Caption>
      <FileField
        label={POSTER_LABEL}
        chooseLabel={POSTER_CHOOSE}
        filename={poster?.filename}
        accept={POSTER_ACCEPT}
        icon={<ImageIcon size={16} />}
        onPick={onPickPoster}
        onRemove={onRemovePoster}
      />
      <FileField
        label={BACKDROP_LABEL}
        chooseLabel={BACKDROP_CHOOSE}
        filename={backdrop?.filename}
        accept={POSTER_ACCEPT}
        icon={<ImageIcon size={16} />}
        onPick={onPickBackdrop}
        onRemove={onRemoveBackdrop}
      />
      {seasonPosters.length > 0 && (
        <SeasonPosters role="group" aria-labelledby={SEASON_POSTERS_LABEL_ID}>
          <SeasonPostersLabel id={SEASON_POSTERS_LABEL_ID}>
            {SEASON_POSTERS_LABEL}
          </SeasonPostersLabel>
          {seasonPosters.map(({ season, poster: held }) => (
            <FileField
              key={season}
              label={formatEpisodeTag({ season })}
              chooseLabel={seasonPosterChoose(season)}
              filename={held?.filename}
              accept={POSTER_ACCEPT}
              icon={<ImageIcon size={16} />}
              onPick={(file) => onPickSeasonPoster(season, file)}
              onRemove={() => onRemoveSeasonPoster(season)}
            />
          ))}
        </SeasonPosters>
      )}
      <Episodes>
        <EpisodesLabel>{EPISODES_LABEL}</EpisodesLabel>
        <EpisodeRows>
          {episodes.map((episode) => (
            // The row's own key, never its index, for the subtitle list's
            // reason: a removal moves what is left up.
            <EpisodeFileRow
              key={episode.key}
              filename={episode.file.filename}
              season={episode.season}
              number={episode.number}
              title={episode.title}
              seasonRefused={refusals[episode.key]?.season ?? false}
              numberRefused={refusals[episode.key]?.number ?? false}
              refusal={refusals[episode.key]?.message ?? null}
              onSeasonChange={(season) => onSeasonChange(episode.key, season)}
              onNumberChange={(number) => onNumberChange(episode.key, number)}
              onTitleChange={(title) =>
                onEpisodeTitleChange(episode.key, title)
              }
              onRemove={() => onRemoveEpisode(episode.key)}
            >
              {stills && (
                <FileField
                  label={STILL_LABEL}
                  chooseLabel={stillChoose(rowTag(episode))}
                  removes={stillRemoves(rowTag(episode))}
                  filename={episode.still?.filename}
                  accept={POSTER_ACCEPT}
                  icon={<ImageIcon size={16} />}
                  onPick={(file) => onPickEpisodeStill(episode.key, file)}
                  onRemove={() => onRemoveEpisodeStill(episode.key)}
                />
              )}
              {episode.subtitles.map((subtitle) => (
                <SubtitleRow
                  key={subtitle.key}
                  filename={subtitle.file.filename}
                  language={subtitle.language}
                  languages={LANGUAGE_POOL}
                  onLanguageChange={(language) =>
                    onChangeEpisodeSubtitleLanguage(
                      episode.key,
                      subtitle.key,
                      language
                    )
                  }
                  onRemove={() =>
                    onRemoveEpisodeSubtitle(episode.key, subtitle.key)
                  }
                />
              ))}
              <FilePicker
                label={SUBTITLE_ADD}
                accept={SUBTITLE_ACCEPT}
                onPick={(file) => onAddEpisodeSubtitle(episode.key, file)}
              />
            </EpisodeFileRow>
          ))}
          {videoPicks && (
            <FilePicker
              label={EPISODES_ADD}
              accept={VIDEO_ACCEPT}
              multiple
              onPickFiles={onAddEpisodeFiles}
            />
          )}
          {episodeRefused && <VideoRefusal onOpenSettings={onOpenSettings} />}
        </EpisodeRows>
      </Episodes>
    </Card>
  );
}
