import { episodePlayPath } from '@/utils';

/** The router's navigate, as a **Sideways move** uses it: always a `replace`. */
export type SidewaysNavigate = (to: string, options: { replace: true }) => void;

/**
 * Plays another **Episode** in this one's place: the player's one **Sideways
 * move**, made by **Up next**, by **Episode skip** and by a row of the
 * **Player list**. It is a `replace`, so a run of episodes leaves one entry
 * behind and Back is still one step to the season page.
 */
export function moveToEpisode(navigate: SidewaysNavigate, id: string): void {
  navigate(episodePlayPath(id), { replace: true });
}
