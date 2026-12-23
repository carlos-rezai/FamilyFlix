import { useRef, useState } from 'react';
import { useLocation, useSearchParams } from 'react-router-dom';

import type { Playable } from '@/types';
import { parsePlaylistPlace } from '@/utils';
import { Player } from '../Player/Player';
import {
  usePlaylistQueue,
  type PlaylistMoveState,
} from '../usePlaylistQueue/usePlaylistQueue';
import { Surface } from './PlayerScreen.styles';

interface PlayerScreenProps {
  playable: Playable;
}

/**
 * The player screen: a **Fullscreen surface** that outlives the player inside
 * it.
 *
 * The `Player` is keyed on what it plays and on the history entry, so a
 * **Sideways move** is a fresh player rather than the last one's state carried
 * over, even onto the same title again. But
 * a browser leaves fullscreen the moment the element filling the screen leaves
 * the document, so a player that sent its own stage up took the family out of
 * fullscreen at every episode. What goes up is this surface instead — unkeyed,
 * so the route changing its `:id` keeps it — and a run of episodes watched in
 * fullscreen stays there. Leaving the player unmounts it, and fullscreen ends
 * with it, as before.
 *
 * It holds the **Audio choice** for the same reason: the language of the track
 * last picked by hand, handed to each player it keys so the next episode opens
 * on its own track in that language. Beside it sits the **Subtitle choice**:
 * the showing Subtitle's language after a hand action, or `null` for off, so
 * the next episode opens its subtitles on in that language, or off. An episode
 * with no Subtitles reports nothing, so the choice passes through it. Leaving
 * the player forgets both; neither is persisted or posted.
 *
 * It holds the **Playlist queue** too, read once however many titles are
 * played. A move onto the title already playing says `fromStart`, which counts
 * only for a move made in this sitting: the browser keeps the state over a
 * reload, so the one the screen first mounts with is ignored.
 */
export function PlayerScreen({ playable }: PlayerScreenProps) {
  const surfaceRef = useRef<HTMLDivElement>(null);
  const [audioChoice, setAudioChoice] = useState<string | null>(null);
  const [subtitleChoice, setSubtitleChoice] = useState<string | null>(null);

  const queue = usePlaylistQueue(playable);
  const [params] = useSearchParams();
  const { key, state } = useLocation();
  const [openedOn] = useState(key);
  const fromStart =
    key !== openedOn && (state as PlaylistMoveState | null)?.fromStart === true;

  return (
    <Surface ref={surfaceRef}>
      <Player
        key={`${key}:${playable.kind}:${playable.id}`}
        playable={playable}
        queue={queue}
        openedInPlaylist={parsePlaylistPlace(params) !== null}
        fromStart={fromStart}
        surfaceRef={surfaceRef}
        audioChoice={audioChoice}
        onAudioChoice={setAudioChoice}
        subtitleChoice={subtitleChoice}
        onSubtitleChoice={setSubtitleChoice}
      />
    </Surface>
  );
}
