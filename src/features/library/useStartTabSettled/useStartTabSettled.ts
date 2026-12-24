import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

import { fetchSettings } from '@/api/fetchSettings/fetchSettings';
import type { LibraryTab } from '@/types';
import { isLaunchEntry, playlistsTabPath, seriesTabPath } from '@/utils';

/**
 * Where each **Start tab** sends the **Launch entry**. Movies is `null`: it is
 * bare `/` already.
 */
const START_PATH: Record<LibraryTab, string | null> = {
  movies: null,
  series: seriesTabPath(),
  playlists: playlistsTabPath(),
};

/**
 * Whether the **Launch entry** is settled: `true` once it has been read and,
 * for a Series or Playlists **Start tab**, replaced, or at once when there is
 * none to settle. The browse home draws only then.
 *
 * Off the **Launch entry** (a deep link, a named tab, a search query, any
 * location the history put there) it answers `true` at once and reads nothing.
 * On it (bare `/`, no query, the router's `default` key) it reads the settings
 * route itself, once per mount, and answers `false` until that read settles:
 * Series or Playlists replaces the entry with its tab, so no Movies frame is
 * drawn and Back has nothing behind it; Movies, or a refused read, leaves `/`
 * alone.
 *
 * It reads the route rather than the provider's value because it must tell a
 * refusal from a value still on its way (log 49 Q13), as `useOpeningReads`
 * does.
 *
 * On a **Cold start** this settling is what the **Welcome splash** waits on:
 * the home is **Ready** once the gate opens and the header wordmark mounts.
 */
export function useStartTabSettled(): boolean {
  const location = useLocation();
  const navigate = useNavigate();

  // Decided once, from where the mount began: the replace onto another tab
  // moves the location, and that must not reopen the question.
  const [onLaunchEntry] = useState(() => isLaunchEntry(location));
  const [settled, setSettled] = useState(!onLaunchEntry);

  useEffect(() => {
    if (!onLaunchEntry) {
      return;
    }
    let cancelled = false;

    void fetchSettings()
      .then((settings) => {
        const path = START_PATH[settings.startTab];
        if (!cancelled && path !== null) {
          navigate(path, { replace: true });
        }
      })
      // A refusal is no preference: the browse home opens where it is.
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) {
          setSettled(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [onLaunchEntry, navigate]);

  return settled;
}
