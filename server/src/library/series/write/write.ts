import { randomUUID } from 'node:crypto';

import type { SqliteDatabase } from '../../../db';
import type {
  Episode,
  NewEpisode,
  NewSeries,
  NewSubtitle,
  Series,
  VideoQuality,
} from '@/types';
import { parentFolder } from '../../parentFolder/parentFolder';
import type { StillSource } from '../enrich/enrich';
import type { SeriesReader } from '../read/read';

export interface SeriesWrite {
  /**
   * Insert a series and its genres (ordered) in one transaction, returning the
   * assembled model. An unknown genre throws and commits nothing. Given
   * episodes, they and their tracks are written in the same transaction, so a
   * duplicate episode commits nothing either; the importer's one-argument call
   * writes the series alone. Given **Season posters**, each is recorded in
   * the same transaction.
   */
  addSeries(
    input: NewSeries,
    episodes?: readonly NewEpisode[],
    seasonPosters?: readonly SeasonPosterEdit[]
  ): Series;
  /**
   * Insert one episode under a series the library holds, unwatched at zero,
   * returning the assembled model, its subtitle tracks written with it in one
   * transaction. A second episode under one series, season
   * and number is refused by the schema.
   */
  addEpisode(seriesId: string, input: NewEpisode): Episode;
  /** Append tracks after an episode's own, its held tracks kept as they are. */
  addEpisodeSubtitles(id: string, subtitles: readonly NewSubtitle[]): void;
  /**
   * Delete a series; the cascade takes its episodes, `series_genres` and
   * `episode_subtitles`. A silent no-op for an unknown id, `deleteMovie`'s
   * shape.
   */
  deleteSeries(id: string): void;
  /**
   * The **Take out** of a show's gone episodes, in one transaction: delete
   * those rows (their tracks by cascade) and answer the **Stored paths** no
   * row points at any more, to clean up after the commit. An id the series
   * does not hold is passed over.
   */
  removeEpisodes(seriesId: string, episodeIds: readonly string[]): string[];
  /**
   * The **Series edit job**'s save, in one transaction: the fields, then the
   * **Two-pass renumber** of the held episodes, then the inserts and the
   * removals. A held episode keeps its id, so its watch state, resume position
   * and still survive — unless the edit sets or takes away its still — and so
   * does its **Source file** while its video stays; a replaced video clears it. Answers the series and the **Stored paths** no row
   * points at any more, to clean up after the commit — or `null` for a series
   * the library does not hold. An id the series does not hold, an id twice or
   * a pair of numbers twice throws and commits nothing.
   */
  updateSeries(id: string, edit: SeriesEdit): SeriesUpdate | null;
}

/** One episode of a {@link SeriesEdit}: held under its `id`, or new without. */
export interface EpisodeEdit {
  id?: string;
  season: number;
  number: number;
  title?: string | null;
  videoPath: string;
  /**
   * Set only when the video was replaced: the **Library folder** `videoPath`
   * is under. With none given, a held episode keeps its own while its path
   * stays.
   */
  videoFolderId?: string | null;
  /** Set only when the video was replaced; an omitted key keeps the column. */
  runtimeMinutes?: number | null;
  /** Set only when the video was replaced; an omitted key keeps the column. */
  videoQuality?: VideoQuality | null;
  subtitles?: NewSubtitle[];
  /**
   * Its **Still**: a Stored path to set, `null` to take it away; an omitted
   * key keeps the column.
   */
  stillPath?: string | null;
}

/**
 * One **Season poster** a series save sets: the path it now has, or `null` to
 * take that season's poster away.
 */
export interface SeasonPosterEdit {
  season: number;
  posterPath: string | null;
}

/** The whole record a series edit describes — every held episode it keeps. */
export interface SeriesEdit {
  title: string;
  year: number | null;
  endYear: number | null;
  synopsis: string | null;
  creator: string | null;
  cast: string[];
  rating: number | null;
  genres: string[];
  posterPath: string | null;
  backdropPath: string | null;
  /** `null` is the **Match unlink**; an omitted key keeps the match. */
  tmdbId?: null;
  episodes: EpisodeEdit[];
  /** The seasons whose poster changes; a season left out keeps its own. */
  seasonPosters?: SeasonPosterEdit[];
  /** A folder the edit reserved over a recorded one that is gone, recorded
   *  as the series' **Media folder**; omitted, the recorded one stays. */
  mediaFolder?: string;
}

/** What a series edit answers: the series now, and the files to clean up. */
export interface SeriesUpdate {
  series: Series;
  removedPaths: string[];
}

/**
 * A still's **Still source** when the series form saves it: one picked there;
 * no still, no source — so one taken away clears it.
 */
const pickedSource = (
  stillPath: string | null | undefined
): StillSource | null => (stillPath == null ? null : 'picked');

/** The series' writes — the movie's `addMovie` over the series tables. */
export function createSeriesWrite(
  db: SqliteDatabase,
  reader: SeriesReader
): SeriesWrite {
  const insertSeries = db.prepare(`
    INSERT INTO series (
      id, tmdb_id, tmdb_score, title, year, end_year, synopsis, creator, cast,
      rating, is_favorite, poster_path, backdrop_path, created_at, updated_at,
      media_folder
    ) VALUES (
      @id, @tmdb_id, @tmdb_score, @title, @year, @end_year, @synopsis, @creator,
      @cast, @rating, @is_favorite, @poster_path, @backdrop_path, @created_at,
      @updated_at, @media_folder
    )
  `);
  const selectGenreIdByName = db.prepare(
    'SELECT id FROM genres WHERE name = ?'
  );
  const insertSeriesGenre = db.prepare(
    'INSERT INTO series_genres (series_id, genre_id, position) VALUES (?, ?, ?)'
  );
  const insertEpisode = db.prepare(`
    INSERT INTO episodes (
      id, series_id, season_number, episode_number, title, air_date,
      runtime_minutes, video_quality, watched, resume_position_seconds,
      video_path, source_file, video_folder_id, still_path, still_source,
      created_at, updated_at
    ) VALUES (
      @id, @series_id, @season_number, @episode_number, @title, @air_date,
      @runtime_minutes, @video_quality, @watched, @resume_position_seconds,
      @video_path, @source_file, @video_folder_id, @still_path, @still_source,
      @created_at, @updated_at
    )
  `);
  const fillSeriesFolder = db.prepare(
    'UPDATE series SET media_folder = ? WHERE id = ? AND media_folder IS NULL'
  );
  const insertEpisodeSubtitle = db.prepare(`
    INSERT INTO episode_subtitles (id, episode_id, path, language, position)
    VALUES (@id, @episode_id, @path, @language, @position)
  `);

  const insertSeriesGraph = db.transaction(
    (id: string, input: NewSeries, firstVideo?: string) => {
      const now = new Date().toISOString();
      insertSeries.run({
        id,
        tmdb_id: input.tmdbId ?? null,
        tmdb_score: input.tmdbScore ?? null,
        title: input.title,
        year: input.year ?? null,
        end_year: input.endYear ?? null,
        synopsis: input.synopsis ?? null,
        creator: input.creator ?? null,
        cast: input.cast ? JSON.stringify(input.cast) : null,
        rating: input.rating ?? null,
        is_favorite: input.isFavorite ? 1 : 0,
        poster_path: input.posterPath ?? null,
        backdrop_path: input.backdropPath ?? null,
        created_at: now,
        updated_at: now,
        media_folder:
          input.mediaFolder ??
          parentFolder(firstVideo, 2) ??
          parentFolder(input.posterPath, 1),
      });
      input.genres?.forEach((name, position) => {
        const genre = selectGenreIdByName.get(name) as
          | { id: string }
          | undefined;
        if (!genre) {
          throw new Error(`Unknown genre: ${name}`);
        }
        insertSeriesGenre.run(id, genre.id, position);
      });
    }
  );

  const insertEpisodeGraph = db.transaction(
    (id: string, seriesId: string, input: NewEpisode) => {
      const now = new Date().toISOString();
      insertEpisode.run({
        id,
        series_id: seriesId,
        season_number: input.season,
        episode_number: input.number,
        title: input.title ?? null,
        air_date: input.airDate ?? null,
        runtime_minutes: input.runtimeMinutes ?? null,
        video_quality: input.videoQuality ?? null,
        watched: input.watched ? 1 : 0,
        resume_position_seconds: input.resumePositionSeconds ?? 0,
        video_path: input.videoPath,
        source_file: input.sourceFile ?? null,
        video_folder_id: input.videoFolderId ?? null,
        still_path: input.stillPath ?? null,
        still_source: pickedSource(input.stillPath),
        created_at: now,
        updated_at: now,
      });
      // A series added bare takes its Media folder off its first episode.
      // A linked video sits in a Library folder, so its path names none.
      if ((input.videoFolderId ?? null) === null) {
        fillSeriesFolder.run(parentFolder(input.videoPath, 2), seriesId);
      }
      input.subtitles?.forEach((track, position) => {
        insertEpisodeSubtitle.run({
          id: randomUUID(),
          episode_id: id,
          path: track.path,
          language: track.language,
          position,
        });
      });
    }
  );

  const deleteSeriesRow = db.prepare('DELETE FROM series WHERE id = ?');
  const nextEpisodeSubtitlePosition = db.prepare(`
    SELECT COALESCE(MAX(position) + 1, 0) AS next
    FROM episode_subtitles WHERE episode_id = ?
  `);
  const addEpisodeSubtitles = db.transaction(
    (id: string, subtitles: readonly NewSubtitle[]) => {
      const { next } = nextEpisodeSubtitlePosition.get(id) as { next: number };
      subtitles.forEach((track, offset) => {
        insertEpisodeSubtitle.run({
          id: randomUUID(),
          episode_id: id,
          path: track.path,
          language: track.language,
          position: next + offset,
        });
      });
    }
  );

  const upsertSeasonPoster = db.prepare(
    `INSERT INTO season_posters (series_id, season_number, poster_path)
     VALUES (?, ?, ?)
     ON CONFLICT (series_id, season_number)
     DO UPDATE SET poster_path = excluded.poster_path`
  );
  const deleteSeasonPoster = db.prepare(
    'DELETE FROM season_posters WHERE series_id = ? AND season_number = ?'
  );
  const selectSeasonPosterPaths = db.prepare(
    'SELECT poster_path FROM season_posters WHERE series_id = ?'
  );

  /** Set or take away each Season poster a save names. */
  const writeSeasonPosters = (
    seriesId: string,
    seasonPosters: readonly SeasonPosterEdit[]
  ): void => {
    for (const { season, posterPath } of seasonPosters) {
      if (posterPath === null) {
        deleteSeasonPoster.run(seriesId, season);
      } else {
        upsertSeasonPoster.run(seriesId, season, posterPath);
      }
    }
  };

  /** Every Season poster's Stored path a series holds. */
  const seasonPosterPaths = (seriesId: string): string[] =>
    (selectSeasonPosterPaths.all(seriesId) as { poster_path: string }[]).map(
      (row) => row.poster_path
    );

  const insertSeriesWithEpisodes = db.transaction(
    (
      id: string,
      input: NewSeries,
      episodes: readonly NewEpisode[],
      seasonPosters: readonly SeasonPosterEdit[]
    ) => {
      const first = episodes[0];
      insertSeriesGraph(
        id,
        input,
        (first?.videoFolderId ?? null) === null ? first?.videoPath : undefined
      );
      for (const episode of episodes) {
        insertEpisodeGraph(randomUUID(), id, episode);
      }
      writeSeasonPosters(id, seasonPosters);
    }
  );

  const updateSeriesRow = db.prepare(`
    UPDATE series SET
      title = @title, year = @year, end_year = @end_year, synopsis = @synopsis,
      creator = @creator, cast = @cast, rating = @rating,
      poster_path = @poster_path, backdrop_path = @backdrop_path,
      updated_at = @updated_at
    WHERE id = @id
  `);
  const clearSeriesMatch = db.prepare(
    'UPDATE series SET tmdb_id = NULL WHERE id = ?'
  );
  const recordSeriesFolder = db.prepare(
    'UPDATE series SET media_folder = ? WHERE id = ?'
  );
  const deleteSeriesGenres = db.prepare(
    'DELETE FROM series_genres WHERE series_id = ?'
  );
  const deleteEpisodeRow = db.prepare('DELETE FROM episodes WHERE id = ?');
  const moveEpisode = db.prepare(
    'UPDATE episodes SET episode_number = ? WHERE id = ?'
  );
  const updateEpisodeRow = db.prepare(`
    UPDATE episodes SET
      season_number = @season_number, episode_number = @episode_number,
      title = @title,
      source_file = CASE
        WHEN @video_folder_id IS NULL AND video_path = @video_path
        THEN source_file END,
      video_folder_id = CASE
        WHEN @video_folder_id IS NULL AND video_path = @video_path
        THEN video_folder_id ELSE @video_folder_id END,
      video_path = @video_path, updated_at = @updated_at
    WHERE id = @id
  `);
  const setEpisodeRuntime = db.prepare(
    'UPDATE episodes SET runtime_minutes = ? WHERE id = ?'
  );
  const setEpisodeQuality = db.prepare(
    'UPDATE episodes SET video_quality = ? WHERE id = ?'
  );
  const setEpisodeStill = db.prepare(`
    UPDATE episodes SET
      still_path = @still_path, still_source = @still_source
    WHERE id = @id
  `);
  const deleteEpisodeSubtitles = db.prepare(
    'DELETE FROM episode_subtitles WHERE episode_id = ?'
  );

  /** Every **Stored path** a series' rows point at. */
  const pathsOf = (series: Series, episodes: readonly Episode[]): string[] => [
    ...(series.posterPath === null ? [] : [series.posterPath]),
    ...(series.backdropPath === null ? [] : [series.backdropPath]),
    ...episodes.flatMap((episode) => [
      // A Linked video is not a Stored path, and never the app's to remove.
      ...(episode.videoFolderId === null ? [episode.videoPath] : []),
      ...episode.subtitles.map((track) => track.path),
      ...(episode.stillPath === null ? [] : [episode.stillPath]),
    ]),
  ];

  /**
   * The files to clean up after a change: each path a series pointed at
   * `before` (once) that no row of it points at now, its own poster and
   * backdrop, its episodes' tracks, stills and Managed videos, and its Season
   * posters.
   */
  const removedPathsOf = (
    seriesId: string,
    before: readonly string[]
  ): string[] => {
    const afterPaths = new Set([
      ...pathsOf(
        reader.getSeries(seriesId) as Series,
        reader.listEpisodes(seriesId)
      ),
      ...seasonPosterPaths(seriesId),
    ]);
    return [...new Set(before)].filter((path) => !afterPaths.has(path));
  };

  /** Throw for an id the series does not hold, an id twice or a pair twice. */
  const checkEpisodes = (
    held: ReadonlyMap<string, Episode>,
    episodes: readonly EpisodeEdit[]
  ): Set<string> => {
    const ids = new Set<string>();
    const pairs = new Set<string>();
    for (const episode of episodes) {
      if (episode.id !== undefined) {
        if (!held.has(episode.id)) {
          throw new Error(`Unknown episode: ${episode.id}`);
        }
        if (ids.has(episode.id)) {
          throw new Error(`Episode sent twice: ${episode.id}`);
        }
        ids.add(episode.id);
      }
      const pair = `${episode.season}x${episode.number}`;
      if (pairs.has(pair)) {
        throw new Error(`Duplicate episode: ${pair}`);
      }
      pairs.add(pair);
    }
    return ids;
  };

  const updateSeriesGraph = db.transaction(
    (id: string, edit: SeriesEdit): SeriesUpdate | null => {
      const before = reader.getSeries(id);
      if (before === null) {
        return null;
      }
      const held = reader.listEpisodes(id);
      const heldById = new Map(held.map((episode) => [episode.id, episode]));
      const beforePaths = [...pathsOf(before, held), ...seasonPosterPaths(id)];
      const keptIds = checkEpisodes(heldById, edit.episodes);

      const now = new Date().toISOString();
      updateSeriesRow.run({
        id,
        title: edit.title,
        year: edit.year,
        end_year: edit.endYear,
        synopsis: edit.synopsis,
        creator: edit.creator,
        cast: edit.cast.length === 0 ? null : JSON.stringify(edit.cast),
        rating: edit.rating,
        poster_path: edit.posterPath,
        backdrop_path: edit.backdropPath,
        updated_at: now,
      });
      if (edit.tmdbId === null) {
        clearSeriesMatch.run(id);
      }
      if (edit.mediaFolder !== undefined) {
        recordSeriesFolder.run(edit.mediaFolder, id);
      }
      deleteSeriesGenres.run(id);
      edit.genres.forEach((name, position) => {
        const genre = selectGenreIdByName.get(name) as
          | { id: string }
          | undefined;
        if (!genre) {
          throw new Error(`Unknown genre: ${name}`);
        }
        insertSeriesGenre.run(id, genre.id, position);
      });

      // The removals first, so their numbers are free to be taken.
      for (const episode of held) {
        if (!keptIds.has(episode.id)) {
          deleteEpisodeRow.run(episode.id);
        }
      }

      // The **Two-pass renumber**: every held episode being renumbered steps
      // aside onto a negative placeholder, then each takes its new number, so
      // the UNIQUE index never sees two at one pair.
      const kept = edit.episodes.flatMap((episode) => {
        const was =
          episode.id === undefined ? undefined : heldById.get(episode.id);
        return was === undefined ? [] : [{ episode, was }];
      });
      let placeholder = 0;
      for (const { episode, was } of kept) {
        if (was.season !== episode.season || was.number !== episode.number) {
          placeholder -= 1;
          moveEpisode.run(placeholder, was.id);
        }
      }
      for (const { episode, was } of kept) {
        updateEpisodeRow.run({
          id: was.id,
          season_number: episode.season,
          episode_number: episode.number,
          title: episode.title ?? null,
          video_path: episode.videoPath,
          video_folder_id: episode.videoFolderId ?? null,
          updated_at: now,
        });
        if (episode.runtimeMinutes !== undefined) {
          setEpisodeRuntime.run(episode.runtimeMinutes, was.id);
        }
        if (episode.videoQuality !== undefined) {
          setEpisodeQuality.run(episode.videoQuality, was.id);
        }
        if (episode.stillPath !== undefined) {
          setEpisodeStill.run({
            id: was.id,
            still_path: episode.stillPath,
            still_source: pickedSource(episode.stillPath),
          });
        }
        deleteEpisodeSubtitles.run(was.id);
        episode.subtitles?.forEach((track, position) => {
          insertEpisodeSubtitle.run({
            id: randomUUID(),
            episode_id: was.id,
            path: track.path,
            language: track.language,
            position,
          });
        });
      }

      for (const episode of edit.episodes) {
        if (episode.id === undefined) {
          insertEpisodeGraph(randomUUID(), id, {
            season: episode.season,
            number: episode.number,
            videoPath: episode.videoPath,
            ...(episode.videoFolderId == null
              ? {}
              : { videoFolderId: episode.videoFolderId }),
            ...(episode.title == null ? {} : { title: episode.title }),
            ...(episode.runtimeMinutes == null
              ? {}
              : { runtimeMinutes: episode.runtimeMinutes }),
            ...(episode.videoQuality == null
              ? {}
              : { videoQuality: episode.videoQuality }),
            ...(episode.subtitles === undefined
              ? {}
              : { subtitles: episode.subtitles }),
            ...(episode.stillPath == null
              ? {}
              : { stillPath: episode.stillPath }),
          });
        }
      }

      writeSeasonPosters(id, edit.seasonPosters ?? []);

      return {
        series: reader.getSeries(id) as Series,
        removedPaths: removedPathsOf(id, beforePaths),
      };
    }
  );

  const removeEpisodeRows = db.transaction(
    (seriesId: string, episodeIds: readonly string[]): string[] => {
      const series = reader.getSeries(seriesId);
      if (series === null) {
        return [];
      }
      const held = reader.listEpisodes(seriesId);
      const beforePaths = [
        ...pathsOf(series, held),
        ...seasonPosterPaths(seriesId),
      ];
      const gone = new Set(episodeIds);
      for (const episode of held) {
        if (gone.has(episode.id)) {
          deleteEpisodeRow.run(episode.id);
        }
      }
      return removedPathsOf(seriesId, beforePaths);
    }
  );

  return {
    updateSeries: (id, edit) => updateSeriesGraph(id, edit),

    removeEpisodes: (seriesId, episodeIds) =>
      removeEpisodeRows(seriesId, episodeIds),

    addSeries: (input, episodes = [], seasonPosters = []) => {
      const id = randomUUID();
      insertSeriesWithEpisodes(id, input, episodes, seasonPosters);
      return reader.getSeries(id) as Series;
    },

    addEpisodeSubtitles: (id, subtitles) => addEpisodeSubtitles(id, subtitles),

    addEpisode: (seriesId, input) => {
      const id = randomUUID();
      insertEpisodeGraph(id, seriesId, input);
      return reader.getEpisode(id) as Episode;
    },

    deleteSeries: (id) => {
      deleteSeriesRow.run(id);
    },
  };
}
