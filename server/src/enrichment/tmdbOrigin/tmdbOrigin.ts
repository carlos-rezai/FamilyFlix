/**
 * The **TMDB origin** the client asks: where its API requests go, and the
 * base its art is fetched under, at TMDB's `original` size.
 */
export interface TmdbOrigin {
  api: string;
  image: string;
}

/** The variable a **TMDB origin** is read from, named by every refusal. */
const VARIABLE = 'FAMILYFLIX_TMDB_ORIGIN';

/** Art at TMDB's `original` size, under whichever origin is asked. */
const ORIGINAL_ART = '/t/p/original';

/** TMDB's own hosts: what an unset or empty variable reads as. */
export const TMDB_OWN_ORIGIN: TmdbOrigin = {
  api: 'https://api.themoviedb.org',
  image: `https://image.tmdb.org${ORIGINAL_ART}`,
};

/** The only hosts a **TMDB origin** may name: this machine. */
const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);

/**
 * Pure: what `FAMILYFLIX_TMDB_ORIGIN` reads as. Unset or empty is TMDB's own;
 * an `http:` origin on a loopback host, with a port and nothing after it, is
 * that origin. Anything else throws, naming the variable, so a bad value
 * fails the server's start.
 */
export function tmdbOrigin(value: string | undefined): TmdbOrigin {
  if (value === undefined || value === '') return TMDB_OWN_ORIGIN;
  const refused = new Error(
    `${VARIABLE} must be an http: origin on 127.0.0.1, localhost or [::1] with a port, nothing after it; got "${value}".`
  );
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw refused;
  }
  const bare = value.replace(/\/$/, '') === url.origin;
  if (
    url.protocol !== 'http:' ||
    !LOOPBACK_HOSTS.has(url.hostname) ||
    url.port === '' ||
    !bare
  ) {
    throw refused;
  }
  return { api: url.origin, image: `${url.origin}${ORIGINAL_ART}` };
}
