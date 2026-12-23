import { useLibraryTab } from '@/hooks/useLibraryTab/useLibraryTab';
import type { TitleTab } from '@/types';

/**
 * The **Title tab** the URL names: the **Library tab** where it is a kind of
 * title, else Movies. For what only a kind of title has: a **Genre page**, a
 * genre list, a **Row view**.
 */
export function useTitleTab(): TitleTab {
  const tab = useLibraryTab();
  return tab === 'playlists' ? 'movies' : tab;
}
