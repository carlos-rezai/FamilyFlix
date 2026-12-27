import { ImportSetup } from '@/features/library-sync/ImportSetup/ImportSetup';
import { MaintainerLayout } from '@/layouts/MaintainerLayout/MaintainerLayout';

/**
 * `/import`, composition only: an **Import from spreadsheet**'s setup in the
 * **Maintainer surface**, at the one **Page measure**. Its run is `/sync`'s.
 */
export default function ImportPage() {
  return (
    <MaintainerLayout>
      <ImportSetup />
    </MaintainerLayout>
  );
}
