// @vitest-environment node
//
// 90, Drive handover, Phase 1 (issue #863): the prototype's `addFolder` learns
// a **Relocate**. Adding an **Unreachable** sample folder's path under another
// drive letter re-points that row in place, its id and its count kept, and no
// row is added; a path that is none of theirs is still a new folder.
//
// The prototype is the spec, so its own class is run here: the script is read
// out of the HTML, over a `DCLogic` that only holds state.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { describe, expect, it } from 'vitest';

const PROTOTYPE = fileURLToPath(
  new URL('../../../../docs/handoff/FamilyFlix.dc.html', import.meta.url)
);

interface SampleFolder {
  id: string;
  path: string;
  titleCount: number;
  reachable: boolean;
  scannedAt: string | null;
}

interface Prototype {
  state: {
    libraryFolders: SampleFolder[];
    folderTyped: string;
    folderRefusal: string | null;
  };
  addFolder(path: string): void;
  finishSync(): void;
}

/** The prototype as it opens, its `setState` landing at once. */
function openPrototype(): Prototype {
  const html = readFileSync(PROTOTYPE, 'utf8');
  const script = /<script\s+type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/.exec(
    html
  )?.[1];
  if (script === undefined) {
    throw new Error('the prototype holds no script');
  }
  return runInNewContext(`
    class DCLogic {
      props = {};
      setState(change, done) {
        const next = typeof change === 'function' ? change(this.state) : change;
        this.state = { ...this.state, ...next };
        if (done) done();
      }
    }
    ${script}
    new Component();
  `) as Prototype;
}

/** The sample's one Unreachable folder, and where it stands in the list. */
function unreachableSample(prototype: Prototype): {
  folder: SampleFolder;
  index: number;
} {
  const { libraryFolders } = prototype.state;
  const index = libraryFolders.findIndex((folder) => !folder.reachable);
  expect(index).toBeGreaterThanOrEqual(0);
  return { folder: libraryFolders[index], index };
}

/** The same path under a drive letter no sample folder uses. */
const underNewDrive = (path: string): string => path.replace(/^[A-Z]/, 'H');

describe('the prototype’s addFolder: an Unreachable sample folder', () => {
  it('is re-pointed in place, its id and count kept', () => {
    const prototype = openPrototype();
    const before = prototype.state.libraryFolders;
    const { folder, index } = unreachableSample(prototype);
    const path = underNewDrive(folder.path);

    prototype.addFolder(path);

    const after = prototype.state.libraryFolders;
    expect(after.map(({ id }) => id)).toEqual(before.map(({ id }) => id));
    expect(after[index]).toMatchObject({
      id: folder.id,
      path,
      titleCount: folder.titleCount,
      reachable: true,
      scannedAt: folder.scannedAt,
    });
    expect(prototype.state.folderTyped).toBe('');
    expect(prototype.state.folderRefusal).toBeNull();
  });

  it('leaves the next new folder to be added below it', () => {
    const prototype = openPrototype();
    const count = prototype.state.libraryFolders.length;
    const { folder } = unreachableSample(prototype);
    prototype.addFolder(underNewDrive(folder.path));
    // A Relocate starts a sync (log 94), and an add is refused until it ends.
    prototype.finishSync();

    prototype.addFolder('D:\\Films');

    const after = prototype.state.libraryFolders;
    expect(after).toHaveLength(count + 1);
    expect(after[count]).toMatchObject({
      path: 'D:\\Films',
      titleCount: 0,
      scannedAt: null,
    });
  });
});
