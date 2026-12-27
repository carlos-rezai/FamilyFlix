import { useNavigate } from 'react-router-dom';

import { PageHeader } from '@/components';
import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import { titlePaths } from '@/features/library-tree/libraryTitleView/libraryTitleView';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { enrichPath, pickOf } from '@/utils';

/**
 * The **Manage library page**'s organism: the maintainer header (Back onto
 * Settings, _Manage library_ and the lede) over the **Library tree** in its
 * `manage` mode, which reads the library itself and is **Blank until it
 * lands**. A retired `?tab=` is read past.
 *
 * Where the tree's presses go, each a push: _Edit details_ the **Movie
 * form**'s edit, whose Save steps back onto the tree as left; _Fetch
 * details_ the **Enrichment flow** **Started on arrival** with `from=manage`,
 * no title page between; the **Bulk bar**'s _Fetch details_ the flow on _Pick
 * titles_, the **Pick** handed over as location state, nothing started;
 * _Library folders_ Settings, where the **Linked folders** are.
 */
export function ManageLibrary() {
  const goBack = useGoBack('/settings');
  const navigate = useNavigate();

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading="Manage library"
        lede="Every title in your library, folder by folder. Find one, then edit its details, clear them, or delete it. Pick several to do it to all of them."
      />
      <LibraryTree
        mode="manage"
        onEdit={(title) => navigate(titlePaths(title).edit)}
        onFetchDetails={(title) => navigate(titlePaths(title).fetchDetails)}
        onFetchDetailsMany={(titles) =>
          navigate(enrichPath({ picked: true, from: 'manage' }), {
            state: pickOf(titles),
          })
        }
        onOpenFolders={() => navigate('/settings')}
      />
    </>
  );
}
