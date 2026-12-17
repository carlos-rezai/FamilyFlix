import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import type { ImportMode, LibraryTitle, ScanScope } from '@/types';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { Button } from '@/primitives';
import { moviePath, seriesPath } from '@/utils';
import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import { EnrichCheckCard, ImportModeChoice, PageHeader } from '@/components';
import { FolderListEditor } from '../FolderListEditor/FolderListEditor';
import { FolderShapes } from '../FolderShapes/FolderShapes';
import { useFolderScan } from '../useFolderScan/useFolderScan';
import { useKeyStored } from '@/hooks/useKeyStored/useKeyStored';
import { useLibraryFolders } from '../useLibraryFolders/useLibraryFolders';
import {
  GroupHeading,
  Peek,
  ScanActions,
  ScanStack,
} from './LibraryFolders.styles';

/** The `EnrichCheckCard`'s keyed hint on the group Scan — the scan's own. */
const ENRICH_HINT =
  'Runs straight after the scan, over everything it brings in. Needs the internet.';

/** The peek's height, the prototype's: it scrolls within it. */
const PEEK_HEIGHT = 460;

/**
 * The **Library folders page**'s organism: the maintainer header — Back,
 * **Library folders** and the lede — over the group **Folders**, the
 * `FolderListEditor`: the Folder rows with their ✕, the add row, and
 * _Browse…_ in the desktop app. Then _Titles in these folders_: the
 * **Library tree** in `peek` mode, scrolling within 460px, a Title folder's
 * press pushing its movie or series page. Then
 * the group **Scan**: _What the scanner accepts_, the **Import mode** (Link on
 * every mount), the `EnrichCheckCard` with the scan's own keyed hint, and
 * two presses side by side: **Scan new folders** (`primary`, disabled with no
 * **New folder** listed) and **Scan all folders** (`secondary`, disabled with
 * no folder listed). Each posts the **Folder scan** with its **Scan scope**,
 * the box and the mode, and pushes `/import` (on a `409` too, so the run
 * already in flight is the one shown) once the loader's hold is out. The
 * pressed one reads _Scanning…_ past 300ms; the other is disabled meanwhile.
 *
 * **Blank until it lands**: nothing under the header is drawn while the list
 * is `null`. Back is the one **Back rule** with Settings as the **Landing**.
 */
export function LibraryFolders() {
  const library = useLibraryFolders();
  const { folders } = library;
  const goBack = useGoBack('/settings');
  const { scanning, scope, scan } = useFolderScan();
  const held = scanning !== 'idle';
  /** The pressed scan's own phase; the other press is only disabled. */
  const busyFor = (which: ScanScope) => (scope === which ? scanning : 'idle');
  const [enrich, setEnrich] = useState(false);
  const [mode, setMode] = useState<ImportMode>('link');
  const keySet = useKeyStored();
  const navigate = useNavigate();
  const openTitle = (title: LibraryTitle) =>
    navigate(
      title.kind === 'movie' ? moviePath(title.id) : seriesPath(title.id)
    );

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading="Library folders"
        lede="The folders your movies and series are kept in. FamilyFlix looks in each one for new titles."
      />

      {folders === null ? null : (
        <>
          <GroupHeading>Folders</GroupHeading>
          <FolderListEditor {...library} folders={folders} />

          <GroupHeading>Titles in these folders</GroupHeading>
          <Peek>
            <LibraryTree
              mode="peek"
              height={PEEK_HEIGHT}
              onOpenTitle={openTitle}
            />
          </Peek>

          <GroupHeading>Scan</GroupHeading>
          <ScanStack>
            <FolderShapes />
            <ImportModeChoice mode={mode} onChange={setMode} />
            <EnrichCheckCard
              checked={enrich}
              keySet={keySet}
              keyedHint={ENRICH_HINT}
              onToggle={() => setEnrich((ticked) => !ticked)}
            />
            <ScanActions>
              <Button
                label="Scan new folders"
                variant="primary"
                size="lg"
                busyLabel="Scanning…"
                busy={busyFor('new')}
                disabled={
                  held || !folders.some((folder) => folder.scannedAt === null)
                }
                onClick={() => void scan(enrich, mode, 'new')}
              />
              <Button
                label="Scan all folders"
                variant="secondary"
                size="lg"
                busyLabel="Scanning…"
                busy={busyFor('all')}
                disabled={held || folders.length === 0}
                onClick={() => void scan(enrich, mode, 'all')}
              />
            </ScanActions>
          </ScanStack>
        </>
      )}
    </>
  );
}
