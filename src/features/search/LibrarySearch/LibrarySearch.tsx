import { SearchBar } from '@/components';
import type { LibraryTab } from '@/types';
import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import { useLibraryQuery } from '../useLibraryQuery/useLibraryQuery';
import { useSettledText } from '@/hooks/useSettledText/useSettledText';

/** The box names what it searches, so each **Library tab** has its caption. */
const PLACEHOLDERS: Record<LibraryTab, string> = {
  movies: 'Search your movies',
  series: 'Search your series',
  playlists: 'Search your playlists',
};

/**
 * The header's search control — the `headerStart` slot of `MainLayout`.
 *
 * The field follows every keystroke immediately, because a box that lags behind
 * the typing feels broken; the URL is written once the typing has stopped,
 * because everything downstream — the home request, the rows, the miss
 * message — treats the URL as the **settled query** and would otherwise re-run
 * on every letter. That holding-back is `useSettledText`, which is the app's
 * one debounce and lives nowhere else; this component is what wires it to the
 * home's query.
 *
 * The URL stays in charge of what the box shows: arriving on a shared or
 * bookmarked search fills it, and a navigation that changes the settled query
 * under it — Back out of a movie, the logo home — resets it to match.
 *
 * On the Playlists tab it looks at playlist names, which `PlaylistGrid` narrows
 * by itself: no request carries the term there.
 */
export function LibrarySearch() {
  const tab = useLibraryTab();
  const { query, setSearch } = useLibraryQuery();
  const [text, setText] = useSettledText(query.search ?? '', setSearch);

  return (
    <SearchBar
      value={text}
      placeholder={PLACEHOLDERS[tab]}
      onChange={setText}
    />
  );
}
