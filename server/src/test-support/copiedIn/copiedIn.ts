import { expect, vi } from 'vitest';

import type { Importer } from '../../import-export/createImporter/createImporter';
import type { LibraryStorage } from '../../library';

/**
 * Bring in every title of the listed folders as copies, waited out to the
 * run's review. A **Library sync** only links, so a suite about a copied title
 * asks the importer itself.
 */
export async function copiedIn(from: {
  importer: Importer;
  storage: LibraryStorage;
}): Promise<void> {
  const { importer, storage } = from;
  await importer.scan(storage.libraryFolders(), false, 'copy');
  await vi.waitFor(() => expect(importer.current()?.phase).toBe('review'), {
    timeout: 10_000,
    interval: 10,
  });
}
