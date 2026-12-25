import { useImperativeHandle, useState } from 'react';

import { useClipPlayback } from '@/hooks/useClipPlayback/useClipPlayback';
import { Artwork } from '@/primitives';
import { ArtArea, Clip, Marker, Veil } from './DetailBackdrop.styles';

export interface DetailBackdropProps {
  /** The title's backdrop, or `null` for the **Gradient fallback** alone. */
  url: string | null;
  /** The **Gradient fallback**'s two stops, as `gradientFromId` derives them. */
  g1: string;
  g2: string;
  /** The **Backdrop clip** to play over the still; none draws no video. */
  clipUrl?: string | null;
}

/**
 * The clip, drawn as `useClipPlayback` answers. The hook watches the marker,
 * which lies outside the pinned layer this is in, so it is handed over.
 */
function ClipLayer({ url, marker }: { url: string; marker: HTMLDivElement }) {
  const { videoRef, markerRef, phase, onPlaying, onEnded } = useClipPlayback();
  useImperativeHandle(markerRef, () => marker, [marker]);

  return (
    <Clip
      ref={videoRef}
      muted
      autoPlay
      playsInline
      src={url}
      $phase={phase}
      onPlaying={onPlaying}
      onEnded={onEnded}
    />
  );
}

/**
 * The **Detail backdrop**: the one art layer the movie, series, season and
 * playlist pages draw: a backdrop filling the viewport and staying put while
 * the page scrolls over it, under the **Backdrop veil**. A `clipUrl`, which
 * only the movie and series pages hand it, plays twice between the two, the
 * still staying under it. Decorative, so hidden from assistive technology.
 */
export function DetailBackdrop({
  url,
  g1,
  g2,
  clipUrl = null,
}: DetailBackdropProps) {
  const [marker, setMarker] = useState<HTMLDivElement | null>(null);

  return (
    <>
      <ArtArea aria-hidden="true">
        <Artwork url={url} g1={g1} g2={g2} />
        {/* Keyed, so another clip starts from nothing. */}
        {clipUrl === null || marker === null ? null : (
          <ClipLayer key={clipUrl} url={clipUrl} marker={marker} />
        )}
        <Veil />
      </ArtArea>
      {clipUrl === null ? null : <Marker ref={setMarker} aria-hidden="true" />}
    </>
  );
}
