import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { ExportModal } from '@/features/import-export/ExportModal/ExportModal';
import { SyncButton } from '@/features/library-sync/SyncButton/SyncButton';
import { ActionRow } from '../ActionRow/ActionRow';
import { GroupHeading } from '../section.styles';
import { Rows } from './LibrarySection.styles';

/**
 * The Settings hub's **Library section**, from `page.SettingsPage.dc.html`:
 * the `Library` group heading over the `＋ Add a title`, `📁 Library
 * folders`, `☰ Manage library`, `⇪ Import from spreadsheet` and `⬇ Export to
 * CSV` rows — the fourth's label kept as drawn, though the dialog it opens offers Excel too.
 * The **Library sync**'s one button, _Sync library_, sits over the rows.
 *
 * Like `SettingsHeader`, the section owns where its rows lead: the maintainer
 * surface's only doors are here, and a page is composition only. The first
 * four are routes; the fifth is an overlay — the section holds whether the
 * **Export dialog** is open and mounts it beside its rows, so closing it
 * leaves the page where it was, scroll and all, with focus back on the row.
 * An import of one feature's organism by another, as the button is: a section
 * composing a dialog is fine; a feature importing another's hook or wire
 * would not be. The **Group heading** is the feature's shared furniture in
 * `section.styles.ts`, so the four groups' headings are one styled component;
 * this one draws rows under it where Playback, Storage and About draw a
 * **Section card**.
 */
export function LibrarySection() {
  const navigate = useNavigate();
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <>
      <GroupHeading>Library</GroupHeading>
      <SyncButton />
      <Rows>
        <ActionRow
          glyph="＋"
          label="Add a title"
          desc="A movie or a series, with its files."
          onClick={() => navigate('/add')}
        />
        <ActionRow
          glyph="📁"
          label="Library folders"
          desc="The folders your movies and series are kept in."
          onClick={() => navigate('/settings/folders')}
        />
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
          label="Export to CSV"
          desc="Save your whole library out as a spreadsheet backup."
          onClick={() => setExportOpen(true)}
        />
      </Rows>
      <ExportModal open={exportOpen} onClose={() => setExportOpen(false)} />
    </>
  );
}
