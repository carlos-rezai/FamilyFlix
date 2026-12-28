// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';

import { runToEnd } from './runToEnd';
import type {
  Importer,
  ScanEnd,
  SheetWatch,
} from '../../import-backup/createImporter/createImporter';
import type { StoredLibraryFolder } from '../../library';

const FOLDERS: StoredLibraryFolder[] = [];

const endOf = (recordDiffering = vi.fn()): ScanEnd => ({
  added: [{ kind: 'movie', id: 'm1' }],
  foldersRead: 1,
  problems: [],
  filed: { sheetRoot: null, problems: [], sources: {}, differing: {} },
  recordDiffering,
});

/** An importer whose run does only what `run` does with its watcher. */
function importerOf(run: (watch: SheetWatch) => void) {
  const start = vi.fn((_from: unknown, watch?: unknown) => {
    run(watch as SheetWatch);
    return Promise.resolve({} as never);
  });
  const importer: Pick<Importer, 'scan' | 'start'> = { start, scan: start };
  return { importer, start };
}

describe('runToEnd', () => {
  it.each([
    ['a sheet', 'library.csv'],
    ['the folders', FOLDERS],
  ])('answers what a run of %s came to', async (_name, source) => {
    const end = endOf();
    const { importer, start } = importerOf((watch) => watch.ended(end));

    const { added, foldersRead, problems, filed } = end;
    await expect(runToEnd(importer, source)).resolves.toEqual({
      added,
      foldersRead,
      problems,
      filed,
    });
    expect(start.mock.calls[0][0]).toBe(source);
  });

  it('records the folders still differing, as the sync does at a run’s end', async () => {
    const recordDiffering = vi.fn();
    const { importer } = importerOf((watch) =>
      watch.ended(endOf(recordDiffering))
    );

    await runToEnd(importer, FOLDERS);

    expect(recordDiffering).toHaveBeenCalledTimes(1);
  });

  it('tells a suite’s own watcher how the run goes', async () => {
    const counted = vi.fn();
    const { importer } = importerOf((watch) => {
      watch.counted(4);
      watch.ended(endOf());
    });

    await runToEnd(importer, FOLDERS, { watch: { counted } });

    expect(counted).toHaveBeenCalledWith(4);
  });

  it('rejects as the start does', async () => {
    const importer = {
      scan: () => Promise.reject(new Error('busy')),
      start: () => Promise.reject(new Error('busy')),
    };

    await expect(runToEnd(importer, FOLDERS)).rejects.toThrow('busy');
  });

  it('rejects when the run is cancelled', async () => {
    const { importer } = importerOf((watch) => watch.ended(null));

    await expect(runToEnd(importer, FOLDERS)).rejects.toThrow(
      'The run was cancelled.'
    );
  });

  it('says so when no end comes', async () => {
    const { importer } = importerOf(() => undefined);

    await expect(runToEnd(importer, FOLDERS, { within: 20 })).rejects.toThrow(
      'The run did not end within 20 ms.'
    );
  });
});
