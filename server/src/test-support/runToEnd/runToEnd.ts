import type {
  Importer,
  ScanEnd,
  SheetWatch,
} from '../../import-backup/createImporter/createImporter';
import type { StoredLibraryFolder } from '../../library';

/** What a run came to, as its watcher is told it. */
export type EndedRun = Omit<ScanEnd, 'recordDiffering'>;

export interface RunToEndOptions {
  /** What a suite listens to as the run goes. */
  watch?: Partial<Omit<SheetWatch, 'ended'>>;
  /** How long the run may take, in milliseconds. */
  within?: number;
}

/**
 * One whole run of the importer over a spreadsheet, or a scan of the folders
 * handed, watched as a **Library sync** watches it: at the end the folders
 * whose sheet raised a `differs` are recorded, as `createSync` does, and
 * nothing more. Answers what the run came to; rejects as the start does, when
 * the run is cancelled, and when no end comes.
 */
export function runToEnd(
  importer: Pick<Importer, 'scan' | 'start'>,
  source: string | StoredLibraryFolder[],
  { watch, within = 10_000 }: RunToEndOptions = {}
): Promise<EndedRun> {
  return new Promise((resolve, reject) => {
    const late = setTimeout(
      () => reject(new Error(`The run did not end within ${within} ms.`)),
      within
    );
    const watched: SheetWatch = {
      skipped: () => undefined,
      reading: () => undefined,
      counted: () => undefined,
      settled: () => undefined,
      opened: () => undefined,
      rowsRead: () => undefined,
      adding: () => undefined,
      title: () => undefined,
      titleAdded: () => undefined,
      ...watch,
      ended: (end) => {
        clearTimeout(late);
        if (end === null) {
          reject(new Error('The run was cancelled.'));
          return;
        }
        const { recordDiffering, ...run } = end;
        recordDiffering();
        resolve(run);
      },
    };
    const started =
      typeof source === 'string'
        ? importer.start(source, watched)
        : importer.scan(source, watched);
    started.catch((error: unknown) => {
      clearTimeout(late);
      reject(error);
    });
  });
}
