/**
 * The **Playlist page**, as a route: `/playlist/<id>`, `moviePath`'s
 * precedent. The id is encoded, so a `/` in one can never read as a second
 * path segment.
 */
export function playlistPath(id: string): string {
  return `/playlist/${encodeURIComponent(id)}`;
}
