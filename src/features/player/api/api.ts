import type { PostOptions } from '@/api/postJson/postJson';
import { postValue } from '@/api/postValue/postValue';
import type {
  Cue,
  EpisodeRead,
  PlaybackRead,
  Playable,
  PlaylistCursor,
} from '@/types';

/**
 * The route a Playable's reads and writes hang off — `/api/movies/<id>` or
 * `/api/episodes/<id>`, the two sharing the server's handlers. The id is
 * encoded: it has to arrive as one path segment however it is spelled.
 */
function routeOf({ kind, id }: Playable): string {
  return `/api/${kind}s/${encodeURIComponent(id)}`;
}

/** Where one playable's playback read is fetched from. */
const playbackEndpoint = (target: Playable) => `${routeOf(target)}/playback`;

/** Where one playable's **Resume position** is saved. */
const resumeEndpoint = (target: Playable) => `${routeOf(target)}/resume`;

/**
 * Where one **Subtitle**'s **Cue list** is fetched from. Both ids are encoded:
 * the pair is the address, and neither half may change the URL's shape.
 */
const cuesEndpoint = (target: Playable, subtitleId: string) =>
  `${routeOf(target)}/subtitles/${encodeURIComponent(subtitleId)}`;

/**
 * What the resume route accepts as an echo of what it stored — a number, and
 * not the one that was sent: the route stores whole seconds and the player
 * reports the **Absolute position** with the fraction the element gave it.
 */
function isResumeEcho(echoed: unknown): echoed is number {
  return typeof echoed === 'number';
}

/**
 * What the **Playback read** answered — the server's `VideoFile` read back:
 * the read itself; `missing`, the `404` of a row with no file behind it; or
 * `unreachable`, the `503` of a **Linked video** whose **Library folder** is
 * out of reach — most likely a drive that isn't plugged in — rather than its
 * file gone.
 */
export type PlaybackAnswer =
  | { kind: 'read'; read: PlaybackRead }
  | { kind: 'missing' }
  | { kind: 'unreachable' };

/**
 * The **Playback read** for one film: which **Playback path** its bytes take,
 * and how long it runs. Fetched once when the player opens, and the one place
 * the scrubber's duration comes from — never the record's rounded
 * `runtimeMinutes`, and never the element's `duration`, which is a lie on a
 * live transcode.
 *
 * Answers a {@link PlaybackAnswer}: `missing` for the 404 and `unreachable`
 * for the 503 are answers, not failures — a film with no file behind it has
 * no duration to report, and a folder that is away may come back — and the
 * screen draws each rather than reporting a failure, exactly as `fetchMovie`'s
 * `null` keeps `not-found` apart from `error`. Any other status is not an
 * answer, so it rejects — collapsing a 500 into `missing` would tell the
 * family their film is missing every time the server hiccups.
 *
 * It stays with the player rather than moving up to `src/api/`: this is the one
 * feature that asks, which is the same rule read the other way round.
 */
export async function fetchPlayback(
  playable: Playable
): Promise<PlaybackAnswer> {
  const endpoint = playbackEndpoint(playable);
  const response = await fetch(endpoint);

  if (response.status === 404) {
    return { kind: 'missing' };
  }
  if (response.status === 503) {
    return { kind: 'unreachable' };
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }

  return { kind: 'read', read: (await response.json()) as PlaybackRead };
}

/**
 * Saves where the film had got to — one **Watch tick** on the wire — and
 * answers with the second the route says it stored. The same contract
 * `saveFavorite` and `saveWatched` keep, with one addition nothing else needs:
 * the caller may ask for `keepalive`, so the write the player makes on its way
 * out survives the screen being torn down around it.
 *
 * It stays here rather than moving up beside `saveWatched`: the player is the
 * only thing in the app that can know where a film is, which is CLAUDE.md's
 * `api/` rule read the other way round.
 *
 * Rejects if the save did not succeed. Nothing above it acts on that — a
 * backend hiccup must never interrupt the film — but a save that quietly
 * resolved would make a broken write indistinguishable from a stored one.
 */
export function saveResume(
  playable: Playable,
  seconds: number,
  options?: PostOptions
): Promise<number> {
  return postValue(resumeEndpoint(playable), seconds, isResumeEcho, options);
}

/**
 * What the cursor route echoes: a **Playlist cursor**, or `null` once cleared.
 */
function isCursorEcho(echoed: unknown): echoed is PlaylistCursor | null {
  return typeof echoed === 'object';
}

/**
 * Puts a playlist's **Playlist cursor** on an entry, or clears it with `null`,
 * and answers with what the route stored. Rejects if the save did not succeed.
 * On the way out it asks for `keepalive`, as `saveResume` does.
 */
export function savePlaylistCursor(
  playlistId: string,
  cursor: PlaylistCursor | null,
  options?: PostOptions
): Promise<PlaylistCursor | null> {
  return postValue(
    `/api/playlists/${encodeURIComponent(playlistId)}/cursor`,
    cursor,
    isCursorEcho,
    options
  );
}

/**
 * The **Cue list** for one **Subtitle**, fetched once when subtitles are
 * switched on and held for the session — the film does not re-ask on a seek,
 * because the cues are stamped in **Absolute position** and there is nothing
 * about a seek for them to be re-stamped against.
 *
 * A 404 resolves as an empty list rather than rejecting: a subtitle row whose
 * file has gone is a film that plays on without subtitles, which is the
 * acceptance criterion in one sentence. Swallowing it here rather than in the
 * screen leaves the screen with one path for "no cues" and no error state to
 * draw. A 500 still rejects, exactly as `fetchPlayback` treats one — a backend
 * hiccup is not a missing track, and collapsing them would hide a server
 * falling over behind a film that quietly has no subtitles.
 */
export async function fetchSubtitleCues(
  playable: Playable,
  subtitleId: string
): Promise<Cue[]> {
  const endpoint = cuesEndpoint(playable, subtitleId);
  const response = await fetch(endpoint);

  if (response.status === 404) {
    return [];
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }

  return (await response.json()) as Cue[];
}

/**
 * The `EpisodeRead` the player opens an episode with — the episode, its
 * series' id and title, and the episodes before and after it. `fetchMovie`'s
 * contract: a 404 resolves `null`, anything else not ok rejects. It stays with
 * the player, its one caller.
 */
export async function fetchEpisode(id: string): Promise<EpisodeRead | null> {
  const endpoint = routeOf({ kind: 'episode', id });
  const response = await fetch(endpoint);

  if (response.status === 404) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`GET ${endpoint} failed: ${response.status}`);
  }

  return (await response.json()) as EpisodeRead;
}
