import { PlaylistIcon } from '@/primitives';
import { Pill } from './PlaylistTag.styles';

/**
 * The **Playlist tag**: the _PLAYLIST_ pill that keeps a playlist from being
 * taken for a film. The card it stands on places it.
 */
export function PlaylistTag() {
  return (
    <Pill>
      <PlaylistIcon size={14} />
      <span>Playlist</span>
    </Pill>
  );
}
