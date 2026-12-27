import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { BackupModal } from '@/features/import-backup/BackupModal/BackupModal';
import { FoldersAndSync } from '@/features/library-sync/FoldersAndSync/FoldersAndSync';
import { ActionRow } from '../ActionRow/ActionRow';
import { GroupHeading } from '../section.styles';
import { Blocks, Rows } from './LibrarySection.styles';

/**
 * The Settings hub's **Library section**, from `feat.LibrarySettings.dc.html`:
 * the **Linked folders** and the **Sync card**, then the rows _Manage library_,
 * _Import from spreadsheet_ and _Back up library_.
 *
 * The section owns where its rows lead, since a page is composition only: two
 * are routes and the third the **Backup dialog**, mounted here so closing it
 * leaves the page where it was, focus back on the row.
 */
export function LibrarySection() {
  const navigate = useNavigate();
  const [backupOpen, setBackupOpen] = useState(false);

  return (
    <>
      <GroupHeading>Library</GroupHeading>
      <Blocks>
        <FoldersAndSync />
        <Rows>
          <ActionRow
            glyph="☰"
            label="Manage library"
            desc="Edit, clear or delete any title in your library."
            onClick={() => navigate('/settings/library')}
          />
          <ActionRow
            glyph="⇪"
            label="Import from spreadsheet"
            desc="Bulk-migrate a spreadsheet + movie folders in one pass."
            onClick={() => navigate('/import')}
          />
          <ActionRow
            glyph="⬇"
            label="Back up library"
            desc="Save your whole library out as a spreadsheet."
            onClick={() => setBackupOpen(true)}
          />
        </Rows>
      </Blocks>
      <BackupModal open={backupOpen} onClose={() => setBackupOpen(false)} />
    </>
  );
}
