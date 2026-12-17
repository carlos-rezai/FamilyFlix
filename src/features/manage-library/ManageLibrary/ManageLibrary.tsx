import { PageHeader } from '@/components';
import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';

/**
 * The **Manage library page**'s organism: the maintainer header (Back onto
 * Settings, _Manage library_ and the lede) over the **Library tree** in its
 * `manage` mode, which reads the library itself and is **Blank until it
 * lands**. A retired `?tab=` is read past.
 */
export function ManageLibrary() {
  const goBack = useGoBack('/settings');

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading="Manage library"
        lede="Every title in your library, folder by folder. Find one, then edit its details, clear them, or delete it. Pick several to do it to all of them."
      />
      <LibraryTree mode="manage" />
    </>
  );
}
