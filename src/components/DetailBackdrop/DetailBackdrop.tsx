import { useState } from 'react';

import { Artwork } from '@/primitives';
import { ArtArea, Clip, Veil } from './DetailBackdrop.styles';

export interface DetailBackdropProps {
  /** The title's backdrop, or `null` for the **Gradient fallback** alone. */
  url: string | null;
  /** The **Gradient fallback**'s two stops, as `gradientFromId` derives them. */
  g1: string;
  g2: string;
  /** The **Backdrop clip** to play over the still; none draws no video. */
  clipUrl?: string | null;
}

/** The clip, unseen until it is `playing`: one that won't play never shows. */
function ClipLayer({ url }: { url: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <Clip
      muted
      loop
      autoPlay
      playsInline
      src={url}
      $playing={playing}
      onPlaying={() => setPlaying(true)}
    />
  );
}

/**
 * The **Detail backdrop**: the one art layer the movie, series, season and
 * playlist pages draw: a backdrop filling the viewport and staying put while
 * the page scrolls over it, under the **Backdrop veil**. A `clipUrl`, which
 * only the movie and series pages hand it, plays between the two, the still
 * staying under it. Decorative, so hidden from assistive technology.
 */
export function DetailBackdrop({
  url,
  g1,
  g2,
  clipUrl = null,
}: DetailBackdropProps) {
  return (
    <ArtArea aria-hidden="true">
      <Artwork url={url} g1={g1} g2={g2} />
      {/* Keyed, so another clip starts unseen. */}
      {clipUrl === null ? null : <ClipLayer key={clipUrl} url={clipUrl} />}
      <Veil />
    </ArtArea>
  );
}
