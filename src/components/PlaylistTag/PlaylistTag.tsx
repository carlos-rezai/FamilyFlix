import { PlaylistIcon, RepeatIcon } from '@/primitives';
import { Pill } from './PlaylistTag.styles';

export interface PlaylistTagProps {
  /** The playlist's **Loop** is on: a loop mark follows the word. */
  loop?: boolean;
}

/**
 * The **Playlist tag**: the _PLAYLIST_ pill that keeps a playlist from being
 * taken for a film. The card it stands on places it.
 */
export function PlaylistTag({ loop = false }: PlaylistTagProps) {
  return (
    <Pill>
      <PlaylistIcon size={14} />
      <span>Playlist</span>
      {loop ? <RepeatIcon size={14} /> : null}
    </Pill>
  );
}
