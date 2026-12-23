import { SearchBar } from '@/components';
import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import { useLibraryQuery } from '../useLibraryQuery/useLibraryQuery';
import { useSettledText } from '@/hooks/useSettledText/useSettledText';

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
 * It is not drawn on the Playlists tab, which has no search yet.
 */
export function LibrarySearch() {
  const tab = useLibraryTab();
  const { query, setSearch } = useLibraryQuery();
  const [text, setText] = useSettledText(query.search ?? '', setSearch);
  // The box names what it searches: the Series tab's caption is its own.
  const placeholder =
    tab === 'series' ? 'Search your series' : 'Search your movies';

  if (tab === 'playlists') {
    return null;
  }

  return (
    <SearchBar value={text} placeholder={placeholder} onChange={setText} />
  );
}
