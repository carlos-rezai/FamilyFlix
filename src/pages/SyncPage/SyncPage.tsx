import { SyncRun } from '@/features/library-sync/SyncRun/SyncRun';
import { MaintainerLayout } from '@/layouts/MaintainerLayout/MaintainerLayout';

/**
 * `/sync`, composition only: the **Library sync**'s run in the **Maintainer
 * surface**, at the one **Page measure**.
 */
export default function SyncPage() {
  return (
    <MaintainerLayout>
      <SyncRun />
    </MaintainerLayout>
  );
}
