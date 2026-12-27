import { randomUUID } from 'node:crypto';
import type { Database } from 'better-sqlite3';

/**
 * A single, ordered schema migration. Applied in its own transaction by the
 * `PRAGMA user_version` runner in {@link ./index.ts} when the database's current
 * version is below {@link version}.
 */
export interface Migration {
  readonly version: number;
  up(db: Database): void;
}

/**
 * The canonical 12-genre pool seeded by migration #1. Source of truth:
 * `docs/handoff/FamilyFlix.dc.html` `genrePool` (order preserved).
 */
const GENRE_POOL = [
  'Action',
  'Comedy',
  'Drama',
  'Horror',
  'Thriller',
  'Sci-Fi',
  'Romance',
  'Documentary',
  'Animation',
  'Family',
  'Adventure',
  'Crime',
] as const;

const V1_SCHEMA = `
  CREATE TABLE movies (
    id                      TEXT PRIMARY KEY,
    tmdb_id                 INTEGER,
    title                   TEXT NOT NULL,
    year                    INTEGER,
    runtime_minutes         INTEGER,
    synopsis                TEXT,
    director                TEXT,
    cast                    TEXT,
    rating                  INTEGER CHECK (rating BETWEEN 0 AND 10),
    is_favorite             INTEGER NOT NULL DEFAULT 0,
    watched                 INTEGER NOT NULL DEFAULT 0,
    resume_position_seconds INTEGER NOT NULL DEFAULT 0,
    video_path              TEXT NOT NULL,
    poster_path             TEXT,
    backdrop_path           TEXT,
    created_at              TEXT NOT NULL,
    updated_at              TEXT NOT NULL
  );

  CREATE TABLE genres (
    id   TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL
  );

  CREATE TABLE movie_genres (
    movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    genre_id TEXT NOT NULL REFERENCES genres(id),
    position INTEGER NOT NULL,
    PRIMARY KEY (movie_id, genre_id)
  );

  CREATE TABLE subtitles (
    id       TEXT PRIMARY KEY,
    movie_id TEXT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
    path     TEXT NOT NULL,
    language TEXT NOT NULL,
    position INTEGER NOT NULL
  );

  CREATE INDEX idx_movies_title ON movies(title);
  CREATE INDEX idx_movies_year ON movies(year);
  CREATE INDEX idx_movies_created_at ON movies(created_at);
  CREATE INDEX idx_movies_rating ON movies(rating);
  CREATE INDEX idx_movies_tmdb_id ON movies(tmdb_id);
  CREATE INDEX idx_movies_is_favorite ON movies(is_favorite) WHERE is_favorite = 1;
  CREATE INDEX idx_movie_genres_genre_id ON movie_genres(genre_id);
  CREATE INDEX idx_subtitles_movie_id ON subtitles(movie_id);
`;

export const migrations: readonly Migration[] = [
  {
    version: 1,
    up(db) {
      db.exec(V1_SCHEMA);

      const insertGenre = db.prepare(
        'INSERT INTO genres (id, name) VALUES (?, ?)'
      );
      for (const name of GENRE_POOL) {
        insertGenre.run(randomUUID(), name);
      }
    },
  },
  {
    // The last-watched stamp that orders the Continue Watching row. Added here
    // rather than in `V1_SCHEMA` so every existing dev database gains the
    // column instead of silently lacking it, and with no backfill: an existing
    // row migrates to NULL, which means "never watched, as far as we
    // recorded". Borrowing `updated_at` would invent a watch history.
    //
    // The index is partial, the same shape `idx_movies_is_favorite` uses —
    // only the rows that carry a stamp are worth indexing, and they are the
    // only ones the resume shelf orders by.
    version: 2,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN last_watched_at TEXT;

        CREATE INDEX idx_movies_last_watched_at ON movies(last_watched_at)
          WHERE last_watched_at IS NOT NULL;
      `);
    },
  },
  {
    // The household's settings — one preference today, `subtitle-language`.
    // A key/value table rather than a column per setting, so the roadmap's
    // auto-on adds a row and not a migration; in the library's own database
    // rather than `localStorage`, because this is the household's choice and
    // must travel with the backup. Nothing is seeded: the default is applied
    // by the repository when the row is absent, not written down as if
    // someone chose it.
    version: 3,
    up(db) {
      db.exec(`
        CREATE TABLE settings (
          key   TEXT PRIMARY KEY,
          value TEXT NOT NULL
        );
      `);
    },
  },
  {
    // Series (TV): a `series`, its `episodes` carrying the movie's watch trio
    // exactly — so the watch rules transfer untouched — and the two children
    // mirroring the movie's. No `seasons` table: a season is `season_number`
    // on its episodes, and nothing about one is stored. `movies` is not
    // touched; the whole initiative is additive.
    version: 4,
    up(db) {
      db.exec(`
        CREATE TABLE series (
          id            TEXT PRIMARY KEY,
          tmdb_id       INTEGER,
          title         TEXT NOT NULL,
          year          INTEGER,
          end_year      INTEGER,
          synopsis      TEXT,
          creator       TEXT,
          cast          TEXT,
          rating        INTEGER CHECK (rating BETWEEN 0 AND 10),
          is_favorite   INTEGER NOT NULL DEFAULT 0,
          poster_path   TEXT,
          backdrop_path TEXT,
          created_at    TEXT NOT NULL,
          updated_at    TEXT NOT NULL
        );

        CREATE TABLE episodes (
          id                      TEXT PRIMARY KEY,
          series_id               TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
          season_number           INTEGER NOT NULL,
          episode_number          INTEGER NOT NULL,
          title                   TEXT,
          air_date                TEXT,
          runtime_minutes         INTEGER,
          watched                 INTEGER NOT NULL DEFAULT 0,
          resume_position_seconds INTEGER NOT NULL DEFAULT 0,
          last_watched_at         TEXT,
          video_path              TEXT NOT NULL,
          created_at              TEXT NOT NULL,
          updated_at              TEXT NOT NULL,
          UNIQUE (series_id, season_number, episode_number)
        );

        CREATE TABLE series_genres (
          series_id TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
          genre_id  TEXT NOT NULL REFERENCES genres(id),
          position  INTEGER NOT NULL,
          PRIMARY KEY (series_id, genre_id)
        );

        CREATE TABLE episode_subtitles (
          id         TEXT PRIMARY KEY,
          episode_id TEXT NOT NULL REFERENCES episodes(id) ON DELETE CASCADE,
          path       TEXT NOT NULL,
          language   TEXT NOT NULL,
          position   INTEGER NOT NULL
        );

        CREATE INDEX idx_series_title ON series(title);
        CREATE INDEX idx_series_genres_genre_id ON series_genres(genre_id);
        CREATE INDEX idx_episode_subtitles_episode_id ON episode_subtitles(episode_id);
        CREATE INDEX idx_episodes_last_watched_at ON episodes(last_watched_at)
          WHERE last_watched_at IS NOT NULL;
      `);
    },
  },
  {
    // Enrichment: the columns it writes and where a title came from — the
    // original title, TMDB's score and the source folder on a movie and a
    // series, and an episode's still. Additive and nullable: nothing is
    // seeded and nothing is backfilled.
    version: 5,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN original_title TEXT;
        ALTER TABLE movies ADD COLUMN tmdb_score REAL;
        ALTER TABLE movies ADD COLUMN source_folder TEXT;
        ALTER TABLE series ADD COLUMN original_title TEXT;
        ALTER TABLE series ADD COLUMN tmdb_score REAL;
        ALTER TABLE series ADD COLUMN source_folder TEXT;
        ALTER TABLE episodes ADD COLUMN still_path TEXT;
      `);
    },
  },
  {
    // Library folders: the list of top folders the maintainer keeps, and on
    // each movie and series the folder it came from — set to null when that
    // folder is removed, so the title stays. Inserts no folder: carrying the
    // old `library-root` setting over is #7's.
    version: 6,
    up(db) {
      db.exec(`
        CREATE TABLE library_folders (
          id       TEXT PRIMARY KEY,
          path     TEXT NOT NULL UNIQUE,
          added_at TEXT NOT NULL
        );

        ALTER TABLE movies ADD COLUMN library_folder_id TEXT
          REFERENCES library_folders(id) ON DELETE SET NULL;
        ALTER TABLE series ADD COLUMN library_folder_id TEXT
          REFERENCES library_folders(id) ON DELETE SET NULL;
      `);
    },
  },
  {
    // The carry-over: a remembered `library-root` becomes a Library folder
    // (unless already listed), every title with a Source folder but no folder
    // yet is linked to it, and the key goes — one place remembers folders.
    version: 7,
    up(db) {
      const row = db
        .prepare("SELECT value FROM settings WHERE key = 'library-root'")
        .get() as { value: string } | undefined;
      if (row === undefined) return;
      const listed = db
        .prepare('SELECT id FROM library_folders WHERE path = ?')
        .get(row.value) as { id: string } | undefined;
      const folderId = listed?.id ?? randomUUID();
      if (listed === undefined) {
        db.prepare(
          'INSERT INTO library_folders (id, path, added_at) VALUES (?, ?, ?)'
        ).run(folderId, row.value, new Date().toISOString());
      }
      for (const table of ['movies', 'series']) {
        db.prepare(
          `UPDATE ${table} SET library_folder_id = ?
           WHERE source_folder IS NOT NULL AND library_folder_id IS NULL`
        ).run(folderId);
      }
      db.prepare("DELETE FROM settings WHERE key = 'library-root'").run();
    },
  },
  {
    // An episode's Source file: the video's path relative to its series'
    // Source folder, with forward slashes. Additive and nullable: nothing is
    // backfilled.
    version: 8,
    up(db) {
      db.exec('ALTER TABLE episodes ADD COLUMN source_file TEXT;');
    },
  },
  {
    // A Collection folder film's Source file: the video's path relative to
    // its Source folder. Additive and nullable: a film in a folder of its own
    // never has one, and nothing is backfilled.
    version: 9,
    up(db) {
      db.exec('ALTER TABLE movies ADD COLUMN source_file TEXT;');
    },
  },
  {
    // The Season poster: one row per season that has a poster, keyed on the
    // series and the season's number — a season stays a number, no `seasons`
    // table. Cascades away with its series; nothing is backfilled.
    version: 10,
    up(db) {
      db.exec(`
        CREATE TABLE season_posters (
          series_id     TEXT NOT NULL REFERENCES series(id) ON DELETE CASCADE,
          season_number INTEGER NOT NULL,
          poster_path   TEXT NOT NULL,
          PRIMARY KEY (series_id, season_number)
        );
      `);
    },
  },
  {
    // The Media folder: each title's managed folder, relative to the Managed
    // media directory — the one way `Media` finds it. Backfilled: a film's off
    // its video's directory, a series' off any episode's path two directories
    // up (a seeded show keeps its seed prefix), else off its
    // poster's directory, else `NULL` rather than a guess.
    version: 11,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN media_folder TEXT;
        ALTER TABLE series ADD COLUMN media_folder TEXT;
      `);
      const parent = (path: string, levels: number): string | null => {
        const segments = path.split('/');
        return segments.length > levels
          ? segments.slice(0, -levels).join('/')
          : null;
      };
      const movies = db
        .prepare('SELECT id, video_path FROM movies')
        .all() as Array<{ id: string; video_path: string }>;
      const setMovie = db.prepare(
        'UPDATE movies SET media_folder = ? WHERE id = ?'
      );
      for (const movie of movies) {
        setMovie.run(parent(movie.video_path, 1), movie.id);
      }
      const series = db
        .prepare(
          `SELECT s.id, s.poster_path,
             (SELECT e.video_path FROM episodes e WHERE e.series_id = s.id
              ORDER BY e.season_number, e.episode_number LIMIT 1) AS video_path
           FROM series s`
        )
        .all() as Array<{
        id: string;
        poster_path: string | null;
        video_path: string | null;
      }>;
      const setSeries = db.prepare(
        'UPDATE series SET media_folder = ? WHERE id = ?'
      );
      for (const show of series) {
        const folder =
          (show.video_path === null ? null : parent(show.video_path, 2)) ??
          (show.poster_path === null ? null : parent(show.poster_path, 1));
        setSeries.run(folder, show.id);
      }
    },
  },
  {
    // The Linked video: `video_folder_id` on movies and episodes, the Library
    // folder a video is linked into, with no `ON DELETE` — the database
    // refuses to forget a folder a video plays from. `NULL` means `video_path`
    // is a Stored path, which every existing row is; nothing is backfilled.
    version: 12,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN video_folder_id TEXT REFERENCES library_folders(id);
        ALTER TABLE episodes ADD COLUMN video_folder_id TEXT REFERENCES library_folders(id);
      `);
    },
  },
  {
    // A score of 0 is no score: TMDB answers `vote_average: 0` for a title
    // nobody has voted on, and past fetches stored it. Each zero goes back to
    // `NULL`, so the title draws Unrated and sorts as one with no score.
    version: 13,
    up(db) {
      db.exec(`
        UPDATE movies SET tmdb_score = NULL WHERE tmdb_score = 0;
        UPDATE series SET tmdb_score = NULL WHERE tmdb_score = 0;
      `);
    },
  },
  {
    // The Still source: where an episode's still came from — `'tmdb'`,
    // `'frame'` or `'picked'` — `NULL` exactly when `still_path` is. No frame
    // exists before it, so a held still is backfilled by name: the series
    // form's `-still.` is `'picked'`, any other `'tmdb'`.
    version: 14,
    up(db) {
      db.exec(`
        ALTER TABLE episodes ADD COLUMN still_source TEXT;
        UPDATE episodes SET still_source = CASE
          WHEN still_path LIKE '%-still.%' THEN 'picked'
          ELSE 'tmdb'
        END
        WHERE still_path IS NOT NULL;
      `);
    },
  },
  {
    // The Left-out video: a video a keep-files Delete took out of the
    // library, or an episode removed in the Series edit job, which a Folder
    // scan and a sheet run then skip. Its path is
    // relative to its Library folder with forward slashes, spelled as a
    // Linked video's `video_path`; listing the folder again starts afresh.
    version: 15,
    up(db) {
      db.exec(`
        CREATE TABLE left_out_videos (
          library_folder_id TEXT NOT NULL REFERENCES library_folders(id) ON DELETE CASCADE,
          video_path TEXT NOT NULL,
          PRIMARY KEY (library_folder_id, video_path)
        );
      `);
    },
  },
  {
    // A folder's `scanned_at`: the ISO moment a run last read it, `NULL` for
    // a New folder. A folder already holding a movie or a series was read
    // before the column existed, so it is backfilled with its `added_at`.
    version: 16,
    up(db) {
      db.exec(`
        ALTER TABLE library_folders ADD COLUMN scanned_at TEXT;
        UPDATE library_folders SET scanned_at = added_at
        WHERE EXISTS (SELECT 1 FROM movies m WHERE m.library_folder_id = library_folders.id)
          OR EXISTS (SELECT 1 FROM series s WHERE s.library_folder_id = library_folders.id);
      `);
    },
  },
  {
    // A video's **Video quality**: its rung of the Quality ladder, measured
    // from its picture, `NULL` until measured. Nothing is backfilled.
    version: 17,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN video_quality TEXT;
        ALTER TABLE episodes ADD COLUMN video_quality TEXT;
      `);
    },
  },
  {
    // The Fill record: an art file the Layout fill wrote, by its path
    // relative to its Library folder, `/`-joined, with the Stored path it
    // was copied from and two File stamps, the source's at the write and the
    // written file's right after it. Listing the folder again starts afresh.
    version: 18,
    up(db) {
      db.exec(`
        CREATE TABLE fill_records (
          library_folder_id TEXT NOT NULL REFERENCES library_folders(id) ON DELETE CASCADE,
          path TEXT NOT NULL,
          stored_path TEXT NOT NULL,
          stored_size INTEGER NOT NULL,
          stored_mtime_ms REAL NOT NULL,
          size INTEGER NOT NULL,
          mtime_ms REAL NOT NULL,
          PRIMARY KEY (library_folder_id, path)
        );
      `);
    },
  },
  {
    // When a title was **Removed from Continue**, an ISO string from the
    // clock **Last watched at** is stamped by, `NULL` when it never was.
    // Nothing is backfilled.
    version: 19,
    up(db) {
      db.exec(`
        ALTER TABLE movies ADD COLUMN continue_removed_at TEXT;
        ALTER TABLE series ADD COLUMN continue_removed_at TEXT;
      `);
    },
  },
  {
    // The **Playlist** and its items. An item is exactly one of a movie and a
    // series, a season only of a series, and goes with its playlist and with
    // its title. The cursor has no foreign key: one the library no longer
    // holds simply isn't in the queue.
    version: 20,
    up(db) {
      db.exec(`
        CREATE TABLE playlists (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          loop INTEGER NOT NULL DEFAULT 0,
          cursor_item_key TEXT,
          cursor_episode_id TEXT,
          last_played_at TEXT,
          continue_removed_at TEXT,
          created_at TEXT NOT NULL
        );
        CREATE TABLE playlist_items (
          playlist_id TEXT NOT NULL REFERENCES playlists(id) ON DELETE CASCADE,
          position INTEGER NOT NULL,
          movie_id TEXT REFERENCES movies(id) ON DELETE CASCADE,
          series_id TEXT REFERENCES series(id) ON DELETE CASCADE,
          season_number INTEGER,
          PRIMARY KEY (playlist_id, position),
          CHECK ((movie_id IS NULL) <> (series_id IS NULL)),
          CHECK (season_number IS NULL OR series_id IS NOT NULL)
        );
      `);
    },
  },
  {
    // A folder's `sheet_hash`: the SHA-256, in hex, of its Library sheet as
    // this library last wrote or read it, `NULL` until it has. Nothing is
    // backfilled.
    version: 21,
    up(db) {
      db.exec('ALTER TABLE library_folders ADD COLUMN sheet_hash TEXT');
    },
  },
  {
    // The **Backdrop clip**: exactly one of a movie and a series, at most one
    // each, its **Stored path** and the video it was cut from. It goes with
    // its title. The video's folder is only ever compared, so it has no
    // foreign key.
    version: 22,
    up(db) {
      db.exec(`
        CREATE TABLE backdrop_clips (
          movie_id TEXT UNIQUE REFERENCES movies(id) ON DELETE CASCADE,
          series_id TEXT UNIQUE REFERENCES series(id) ON DELETE CASCADE,
          path TEXT NOT NULL,
          video_path TEXT NOT NULL,
          video_folder_id TEXT,
          CHECK ((movie_id IS NULL) <> (series_id IS NULL))
        );
      `);
    },
  },
  {
    // The **Last sync**: one row, `kept` the JSON `lastSyncRow` reads and
    // writes. A library in use gets one with nothing to settle, dated by its
    // newest folder stamp; one never scanned gets none.
    version: 23,
    up(db) {
      db.exec(`
        CREATE TABLE last_sync (
          id INTEGER PRIMARY KEY CHECK (id = 1),
          kept TEXT NOT NULL
        );
      `);
      const { newest, folders } = db
        .prepare(
          `SELECT MAX(scanned_at) AS newest, COUNT(scanned_at) AS folders
           FROM library_folders`
        )
        .get() as { newest: string | null; folders: number };
      if (newest === null) {
        return;
      }
      const run = {
        id: randomUUID(),
        source: 'folders',
        phase: 'finished',
        cancelledIn: null,
        startedAt: newest,
        finishedAt: newest,
        done: 0,
        total: null,
        currentItem: '',
        folderId: null,
        added: 0,
        foldersChecked: folders,
        unreachable: [],
        detailsSkipped: null,
        raised: 0,
        problems: [],
      };
      const filed = {
        mode: 'link',
        sheetRoot: null,
        sources: {},
        differing: {},
      };
      db.prepare('INSERT INTO last_sync (id, kept) VALUES (1, ?)').run(
        JSON.stringify({ shape: 1, run, filed })
      );
    },
  },
];
