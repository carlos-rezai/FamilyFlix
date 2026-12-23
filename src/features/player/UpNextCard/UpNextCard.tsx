import { Artwork } from '@/primitives';
import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { gradientFromId, imageUrl } from '@/utils';
import type { Neighbour } from '../usePlaylistQueue/usePlaylistQueue';
import {
  Actions,
  Body,
  Cancel,
  Card,
  Code,
  Label,
  PlayNow,
  Thumb,
  Title,
} from './UpNextCard.styles';

export interface UpNextCardProps {
  /** The **Neighbour** after this title, an episode or a movie. */
  next: Neighbour;
  /** The whole seconds left in this file, already rounded up by the caller. */
  secondsLeft: number;
  onPlayNow: () => void;
  onCancel: () => void;
}

/**
 * The **Up next card**, drawn 1:1 from the `showNextEp` block of
 * `feat.PlayerControls.dc.html`.
 *
 * Presentational: it is told what follows and the seconds left, and hands the
 * two presses back. The thumbnail is the **Neighbour**'s art, an episode's
 * **Still** or a movie's backdrop, drawn as an image edge to edge over its
 * gradient, and the gradient alone when it has none. When it is shown, and what a press does, are the `Player`'s.
 */
export function UpNextCard({
  next,
  secondsLeft,
  onPlayNow,
  onCancel,
}: UpNextCardProps) {
  const { g1, g2 } = gradientFromId(next.gradientId);
  const { url: artUrl, onError } = useImageFallback(imageUrl(next.artPath));

  return (
    <Card>
      <Thumb $g1={g1} $g2={g2} aria-hidden="true">
        {artUrl ? (
          <Artwork image url={artUrl} g1={g1} g2={g2} onError={onError} />
        ) : null}
      </Thumb>
      <Body>
        <Label>{`Up next · in ${secondsLeft}s`}</Label>
        <Code>{next.code}</Code>
        {next.title === null ? null : <Title>{next.title}</Title>}
        <Actions>
          <PlayNow type="button" onClick={onPlayNow}>
            Play now
          </PlayNow>
          <Cancel type="button" onClick={onCancel}>
            Cancel
          </Cancel>
        </Actions>
      </Body>
    </Card>
  );
}
