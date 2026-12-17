import { describe, it, expect } from 'vitest';

import { clearView, deleteView } from './libraryTitleView';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 85 — Library tree, Phase 6: "Select and the Bulk bar" (issue #799).
 *
 * `deleteView` and `clearView` take one title or several (log 85 Q20). A
 * list of one reads exactly as that title alone. Several read in the plural:
 *
 * - Delete: _Delete 3 titles?_ over _This takes them out of FamilyFlix. It
 *   can’t be undone from here._; **What goes** their details and history,
 *   then _FamilyFlix’s copies of N titles_ when any is copied; **What stays**
 *   _The files of N linked titles, where they lie_ when any is linked, then
 *   _Everything else in your Library folders_; the confirm _Delete 3
 *   titles_ and the **Dialog loader** _Deleting 3 titles_.
 * - Clear: _Clear details of 3 titles?_ over _They stay in your library
 *   under their titles, with no details, until you edit them or sync them
 *   with TMDB._; the same **What goes**, and **What stays** _Their titles and
 *   files_, _Watch history, rating and heart_. One title's heading stays
 *   _Clear details?_.
 */

const COPIED_FILM = makeLibraryMovie({ id: 'm1', title: 'Coco' });
const COPIED_SHOW = makeLibrarySeries({ id: 's1', title: 'Bluey' });
const LINKED_FILM = makeLibraryMovie({
  id: 'm2',
  title: 'Heat',
  linkedFiles: 'folder',
  path: 'D:\\Movies\\Heat (1995)',
});
const LINKED_SHOW = makeLibrarySeries({
  id: 's2',
  title: 'Arcane',
  linkedFiles: 'videos',
  path: 'E:\\Series\\Arcane',
});
const UNREACHABLE_FILM = makeLibraryMovie({
  id: 'm3',
  title: 'Up',
  linkedFiles: 'unreachable',
  path: 'F:\\Films\\Up (2009)',
});

describe('deleteView — a list of one', () => {
  it('reads exactly as the title alone', () => {
    expect(deleteView([LINKED_FILM])).toEqual(deleteView(LINKED_FILM));
    expect(deleteView([COPIED_SHOW])).toEqual(deleteView(COPIED_SHOW));
  });
});

describe('deleteView — several titles', () => {
  const MIXED = [COPIED_FILM, LINKED_FILM, COPIED_SHOW];

  it('counts them in the heading', () => {
    expect(deleteView(MIXED).heading).toBe('Delete 3 titles?');
  });

  it('says they leave FamilyFlix and can’t be undone from here', () => {
    expect(deleteView(MIXED).subtitle).toBe(
      'This takes them out of FamilyFlix. It can’t be undone from here.'
    );
  });

  it('counts them in the confirm', () => {
    expect(deleteView(MIXED).confirm).toBe('Delete 3 titles');
  });

  it('counts them in the loader', () => {
    expect(deleteView(MIXED).loader).toBe('Deleting 3 titles');
  });
});

describe('deleteView — several titles, What goes', () => {
  it('lists their details and history, then FamilyFlix’s copies by count', () => {
    expect(deleteView([COPIED_FILM, LINKED_FILM, COPIED_SHOW]).goes).toEqual([
      'Their details, poster and artwork',
      'Their watch history, rating and heart',
      'FamilyFlix’s copies of 2 titles',
    ]);
  });

  it('counts one copied title in the singular', () => {
    expect(deleteView([COPIED_FILM, LINKED_FILM]).goes).toEqual([
      'Their details, poster and artwork',
      'Their watch history, rating and heart',
      'FamilyFlix’s copies of 1 title',
    ]);
  });

  it('lists no copies when every title is linked', () => {
    expect(deleteView([LINKED_FILM, LINKED_SHOW]).goes).toEqual([
      'Their details, poster and artwork',
      'Their watch history, rating and heart',
    ]);
  });
});

describe('deleteView — several titles, What stays', () => {
  it('keeps the linked titles’ files by count, then everything else', () => {
    expect(
      deleteView([COPIED_FILM, LINKED_FILM, LINKED_SHOW, UNREACHABLE_FILM])
        .stays
    ).toEqual([
      'The files of 3 linked titles, where they lie',
      'Everything else in your Library folders',
    ]);
  });

  it('counts one linked title in the singular', () => {
    expect(deleteView([COPIED_FILM, LINKED_FILM]).stays).toEqual([
      'The files of 1 linked title, where they lie',
      'Everything else in your Library folders',
    ]);
  });

  it('keeps everything else alone when every title is copied', () => {
    expect(deleteView([COPIED_FILM, COPIED_SHOW]).stays).toEqual([
      'Everything else in your Library folders',
    ]);
  });
});

describe('clearView — one title', () => {
  it('heads a film’s dialog Clear details?', () => {
    expect(clearView(COPIED_FILM).heading).toBe('Clear details?');
  });

  it('reads a list of one exactly as the title alone', () => {
    expect(clearView([COPIED_FILM])).toEqual(clearView(COPIED_FILM));
  });
});

describe('clearView — several titles', () => {
  const SEVERAL = [COPIED_FILM, LINKED_SHOW, LINKED_FILM];

  it('counts them in the heading', () => {
    expect(clearView(SEVERAL).heading).toBe('Clear details of 3 titles?');
  });

  it('says they stay under their titles, in the plural', () => {
    expect(clearView(SEVERAL).subtitle).toBe(
      'They stay in your library under their titles, with no details, until you edit them or sync them with TMDB.'
    );
  });

  it('lists What stays in the plural', () => {
    expect(clearView(SEVERAL).stays).toEqual([
      'Their titles and files',
      'Watch history, rating and heart',
    ]);
  });
});
