import { LibraryBody } from '@/features/library/LibraryBody/LibraryBody';
import { LibraryTabs } from '@/features/library/LibraryTabs/LibraryTabs';
import { StartTabGate } from '@/features/library/StartTabGate/StartTabGate';
import { LibraryFilters } from '@/features/search/LibraryFilters/LibraryFilters';
import { LibrarySearch } from '@/features/search/LibrarySearch/LibrarySearch';
import { MainLayout } from '@/layouts/MainLayout/MainLayout';

/**
 * The browse home (`/`) — the screen the family lands on. Composition only:
 * the **Start tab** gate around the page chrome from `MainLayout`, the Movies /
 * Series / Playlists switch and the search box in the start slot, the three filter pills
 * in the end slot (the Genre pill also choosing the **Row view**; none on
 * Playlists), which the
 * layout holds with Settings as the **Header end**, and the body the library
 * feature picks off `tab`. Nothing here knows how the header fits the window.
 *
 * It holds no query of its own. The header controls only write the URL and the
 * rows only read it, so the two subtrees never speak to each other and there
 * is nothing here to lift.
 */
export default function LibraryPage() {
  return (
    <StartTabGate>
      <MainLayout
        headerStart={
          <>
            <LibraryTabs />
            <LibrarySearch />
          </>
        }
        headerEnd={<LibraryFilters />}
      >
        <LibraryBody />
      </MainLayout>
    </StartTabGate>
  );
}
