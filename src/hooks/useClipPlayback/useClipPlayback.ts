import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from 'react';

/** How many times a **Backdrop clip** plays in one visit. */
const PLAYS = 2;

/** How much of the page's first screenful counts as seen. */
const SEEN_RATIO = 0.15;

export interface ClipPlayback {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** The page's first screenful, which scrolls away under a pinned backdrop. */
  markerRef: RefObject<HTMLDivElement | null>;
  /** `waiting` until it plays, `settled` after its second end. */
  phase: 'waiting' | 'shown' | 'settled';
  onPlaying: () => void;
  onEnded: () => void;
}

/**
 * How a **Backdrop clip** plays: twice, then it is a **Settled clip**, which
 * nothing starts again. It is paused while the window is hidden or less than
 * 15% of the page's first screenful is in view, and goes on from the same
 * frame; a pause is no play. One that comes due unseen waits, and is shown
 * only once it plays in sight.
 *
 * Both elements are read once, as the caller mounts: a caller that draws
 * another clip mounts afresh for it.
 */
export function useClipPlayback(): ClipPlayback {
  const videoRef = useRef<HTMLVideoElement>(null);
  const markerRef = useRef<HTMLDivElement>(null);
  const ends = useRef(0);
  // Out of view until the observer answers, a frame after it is asked.
  const inView = useRef(false);
  const [phase, setPhase] = useState<ClipPlayback['phase']>('waiting');

  /** Plays or pauses the clip, by whether it can be seen now. */
  const follow = useCallback(() => {
    const video = videoRef.current;
    if (video === null || ends.current >= PLAYS) {
      return;
    }
    if (inView.current && !document.hidden) {
      // Refused, or cut short by a pause: the still is under it either way.
      video.play().catch(() => undefined);
    } else {
      // Even when it reads as paused: this is what calls its autoplay off.
      video.pause();
    }
  }, []);

  useEffect(() => {
    const marker = markerRef.current;
    if (marker === null) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        inView.current =
          entries[entries.length - 1].intersectionRatio >= SEEN_RATIO;
        follow();
      },
      { threshold: SEEN_RATIO }
    );
    observer.observe(marker);
    document.addEventListener('visibilitychange', follow);
    follow();
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', follow);
    };
  }, [follow]);

  const onPlaying = useCallback(() => {
    // One already on its way when the clip was paused shows nothing.
    if (inView.current && !document.hidden) {
      setPhase((now) => (now === 'waiting' ? 'shown' : now));
    }
  }, []);

  const onEnded = useCallback(() => {
    ends.current += 1;
    if (ends.current >= PLAYS) {
      setPhase('settled');
    } else {
      follow();
    }
  }, [follow]);

  return { videoRef, markerRef, phase, onPlaying, onEnded };
}
