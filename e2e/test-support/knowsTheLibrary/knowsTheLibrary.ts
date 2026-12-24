import {
  fakeTmdbServer,
  type FakeTmdbServer,
} from '../fakeTmdbServer/fakeTmdbServer';

const DIE_HARD_ID = 562;
const AMELIE_ID = 194;
const HARBOR_ID = 9101;
export const TIDEWATER_ID = 9001;
const TIDEWATER_OTHER_ID = 9002;
const HEAT_ID = 949;

const movieResult = (
  id: number,
  title: string,
  year: number,
  language = 'en'
) => ({
  id,
  title,
  original_title: title,
  release_date: `${year}-07-15`,
  genre_ids: [18],
  original_language: language,
  poster_path: `/movie-${id}.jpg`,
  vote_average: 7.5,
});

const movieDetail = (id: number, title: string, year: number) => ({
  id,
  title,
  original_title: title,
  overview: `${title}, as TMDB tells it.`,
  release_date: `${year}-07-15`,
  runtime: 120,
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 7.5,
  poster_path: `/movie-${id}.jpg`,
  backdrop_path: `/movie-${id}-backdrop.jpg`,
  credits: {
    cast: [{ name: 'A. Lead', order: 0 }],
    crew: [{ name: 'A. Director', job: 'Director' }],
  },
});

const tvResult = (
  id: number,
  name: string,
  year: number,
  language: string,
  genre: number
) => ({
  id,
  name,
  original_name: name,
  first_air_date: `${year}-03-01`,
  genre_ids: [genre],
  original_language: language,
  poster_path: `/tv-${id}.jpg`,
  vote_average: 8,
});

const tvDetail = (id: number, name: string, year: number) => ({
  id,
  name,
  original_name: name,
  overview: `${name}, as TMDB tells it.`,
  first_air_date: `${year}-03-01`,
  last_air_date: `${year}-05-01`,
  genres: [{ id: 18, name: 'Drama' }],
  vote_average: 8,
  poster_path: `/tv-${id}.jpg`,
  backdrop_path: `/tv-${id}-backdrop.jpg`,
  created_by: [{ name: 'A. Creator' }],
  credits: {
    cast: [{ name: 'A. Lead', order: 0 }],
    crew: [{ name: 'A. Director', job: 'Director' }],
  },
});

const seasonOne = (id: number, year: number, names: string[]) => ({
  season_number: 1,
  poster_path: `/tv-${id}-s01.jpg`,
  episodes: names.map((name, index) => ({
    episode_number: index + 1,
    name,
    air_date: `${year}-03-0${index + 1}`,
    runtime: 50,
    still_path: `/tv-${id}-s01e0${index + 1}.jpg`,
  })),
});

const ART_PATHS = [
  `/movie-${DIE_HARD_ID}.jpg`,
  `/movie-${DIE_HARD_ID}-backdrop.jpg`,
  `/movie-${AMELIE_ID}.jpg`,
  `/movie-${AMELIE_ID}-backdrop.jpg`,
  `/movie-${HEAT_ID}.jpg`,
  `/movie-${HEAT_ID}-backdrop.jpg`,
  ...[HARBOR_ID, TIDEWATER_ID, TIDEWATER_OTHER_ID].flatMap((id) => [
    `/tv-${id}.jpg`,
    `/tv-${id}-backdrop.jpg`,
    `/tv-${id}-s01.jpg`,
    `/tv-${id}-s01e01.jpg`,
    `/tv-${id}-s01e02.jpg`,
  ]),
];

/**
 * The TMDB this library meets: Die Hard, Amelie and Harbor & Vine Confident,
 * one result each of the same name and year; Tidewater two shows of the same
 * name and year, told apart only by their language, so it is a Decision. Heat
 * is no fixture's: it is there for a spec that adds it to the library later.
 */
export function knowsTheLibrary(jpeg: Buffer): Promise<FakeTmdbServer> {
  return fakeTmdbServer({
    searchMovie: {
      'Die Hard': { results: [movieResult(DIE_HARD_ID, 'Die Hard', 1988)] },
      Amelie: { results: [movieResult(AMELIE_ID, 'Amelie', 2001, 'fr')] },
      Heat: { results: [movieResult(HEAT_ID, 'Heat', 1995)] },
    },
    searchTv: {
      'Harbor & Vine': {
        results: [tvResult(HARBOR_ID, 'Harbor & Vine', 2021, 'en', 18)],
      },
      Tidewater: {
        results: [
          tvResult(TIDEWATER_ID, 'Tidewater', 2018, 'en', 18),
          tvResult(TIDEWATER_OTHER_ID, 'Tidewater', 2018, 'da', 99),
        ],
      },
    },
    movie: {
      [DIE_HARD_ID]: movieDetail(DIE_HARD_ID, 'Die Hard', 1988),
      [AMELIE_ID]: movieDetail(AMELIE_ID, 'Amelie', 2001),
      [HEAT_ID]: movieDetail(HEAT_ID, 'Heat', 1995),
    },
    tv: {
      [HARBOR_ID]: tvDetail(HARBOR_ID, 'Harbor & Vine', 2021),
      [TIDEWATER_ID]: tvDetail(TIDEWATER_ID, 'Tidewater', 2018),
      [TIDEWATER_OTHER_ID]: tvDetail(TIDEWATER_OTHER_ID, 'Tidewater', 2018),
    },
    season: {
      [`${HARBOR_ID}/1`]: seasonOne(HARBOR_ID, 2021, [
        'Pilot',
        'The Night Market',
      ]),
      [`${TIDEWATER_ID}/1`]: seasonOne(TIDEWATER_ID, 2018, [
        'Low Water',
        'The Crossing',
      ]),
      [`${TIDEWATER_OTHER_ID}/1`]: seasonOne(TIDEWATER_OTHER_ID, 2018, [
        'Low Water',
        'The Crossing',
      ]),
    },
    art: Object.fromEntries(ART_PATHS.map((path) => [path, jpeg])),
  });
}
