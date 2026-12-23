import { PlaylistDetail } from '@/features/playlists/PlaylistDetail/PlaylistDetail';
import { useRestoredScroll } from '@/hooks/useRestoredScroll/useRestoredScroll';
import { Scroller } from './PlaylistPage.styles';

/**
 * `/playlist/:id`: one playlist. Composition only, `SeasonPage`'s precedent:
 * its own scroll container over the `PlaylistDetail` organism, which owns Back
 * and its **Landing**, the Playlists tab.
 */
export default function PlaylistPage() {
  const scroller = useRestoredScroll<HTMLDivElement>();

  return (
    <Scroller ref={scroller}>
      <PlaylistDetail />
    </Scroller>
  );
}
