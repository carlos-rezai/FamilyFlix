import { useEffect, useState } from 'react';

import { useMovingBackdrop } from '@/App/useMovingBackdrop/useMovingBackdrop';
import { prefersReducedMotion } from '@/utils';

/** How long a page shows its still before its clip is asked for. */
const STILL_MS = 1500;

/**
 * Which **Backdrop clip** a page draws now: `null` while **Moving backdrop**
 * is off or unread, under reduced motion, and until the clip's own 1.5 seconds
 * have passed; `clipUrl` after. A changed url waits again, and a page left
 * early asks for nothing.
 */
export function useBackdropClip(clipUrl: string | null): string | null {
  const moving = useMovingBackdrop();
  const wanted = moving && !prefersReducedMotion() ? clipUrl : null;
  const [due, setDue] = useState<string | null>(null);

  useEffect(() => {
    if (wanted === null) {
      return undefined;
    }
    const timer = setTimeout(() => setDue(wanted), STILL_MS);
    return () => {
      clearTimeout(timer);
      // Forgotten, so a clip come back to waits its 1.5 seconds again.
      setDue(null);
    };
  }, [wanted]);

  return due === wanted ? wanted : null;
}
