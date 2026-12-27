// @vitest-environment node
//
// `takenVideos`: the **Left-out videos** an edit forgets (issue #927). What
// `titleVideos` records is `leftOut.test.ts`' and the Delete routes'.

import { describe, expect, it } from 'vitest';

import { takenVideos } from './titleVideos';

describe('takenVideos', () => {
  it('names each Linked video, and none for a copied one', () => {
    expect(
      takenVideos([
        { videoFolderId: 'films', videoPath: 'Heat (1995)/Heat.mkv' },
        { videoFolderId: null, videoPath: 'coco-2017/Coco.mkv' },
      ])
    ).toEqual([{ folderId: 'films', videoPath: 'Heat (1995)/Heat.mkv' }]);
  });
});
