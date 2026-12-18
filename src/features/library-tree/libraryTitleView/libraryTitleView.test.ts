import { describe, it, expect } from 'vitest';

import {
  clearView,
  deleteView,
  titlePaths,
  titleFolderView,
} from './libraryTitleView';
import {
  makeLibraryMovie,
  makeLibrarySeries,
} from '@/test-support/makeLibraryTitle/makeLibraryTitle';

/**
 * 47 — Manage library, Phase 1: "the list, read-only" (issue #407).
 *
 * `titleFolderView`, pure: a **Library title** → its **Title folder** row's
 * words, every sentence spelled once — `importView`'s and `enrichmentView`'s
 * precedent:
 *
 * - `year` — the film's year, a show's **Year range** as the series page
 *   spells it (`spellYearSpan`), `null` with none;
 * - `badge` — _Linked_ for a title with **Linked files** of any kind, else
 *   _Copied_, the **Import mode**'s words;
 * - `files` — _N files_ for a film (_1 file_), _N seasons · N episodes_ for
 *   a show, `SeriesMetaLine`'s counts;
 * - `dot` — the **Details state**'s tone and words: _Synced with TMDB_
 *   `success`, _Your own details_ `info`, _No details_ `warning`;
 * - `unreachable` — `folderLine`'s _Can’t be reached right now_ when the
 *   Linked files are `unreachable`, else `null`.
 */

describe('titleFolderView — the year', () => {
  it('spells a film’s year', () => {
    expect(titleFolderView(makeLibraryMovie({ year: 2017 })).year).toBe('2017');
  });

  it('draws no year for a film with none', () => {
    expect(titleFolderView(makeLibraryMovie({ year: null })).year).toBeNull();
  });

  it('spells a show’s Year range, closed', () => {
    expect(
      titleFolderView(makeLibrarySeries({ year: 2019, endYear: 2023 })).year
    ).toBe('2019–2023');
  });

  it('spells a show still running as an open range', () => {
    expect(
      titleFolderView(makeLibrarySeries({ year: 2021, endYear: null })).year
    ).toBe('2021–');
  });

  it('draws no year for a show with none', () => {
    expect(
      titleFolderView(makeLibrarySeries({ year: null, endYear: null })).year
    ).toBeNull();
  });
});

describe('titleFolderView — the badge', () => {
  it('badges a copied title Copied', () => {
    expect(titleFolderView(makeLibraryMovie({ linkedFiles: null })).badge).toBe(
      'Copied'
    );
  });

  it.each(['folder', 'videos', 'unreachable'] as const)(
    'badges a title whose Linked files are %s Linked',
    (linkedFiles) => {
      expect(titleFolderView(makeLibraryMovie({ linkedFiles })).badge).toBe(
        'Linked'
      );
      expect(titleFolderView(makeLibrarySeries({ linkedFiles })).badge).toBe(
        'Linked'
      );
    }
  );
});

describe('titleFolderView — the files', () => {
  it('counts a film’s files', () => {
    expect(titleFolderView(makeLibraryMovie({ files: 3 })).files).toBe(
      '3 files'
    );
  });

  it('counts one file in the singular', () => {
    expect(titleFolderView(makeLibraryMovie({ files: 1 })).files).toBe(
      '1 file'
    );
  });

  it('counts a show’s seasons and episodes', () => {
    expect(
      titleFolderView(makeLibrarySeries({ seasons: 3, episodes: 151 })).files
    ).toBe('3 seasons · 151 episodes');
  });

  it('counts one season and one episode in the singular', () => {
    expect(
      titleFolderView(makeLibrarySeries({ seasons: 1, episodes: 1 })).files
    ).toBe('1 season · 1 episode');
  });
});

describe('titleFolderView — the dot', () => {
  it('reads synced as Synced with TMDB, in success', () => {
    expect(
      titleFolderView(makeLibraryMovie({ details: 'synced' })).dot
    ).toEqual({
      tone: 'success',
      label: 'Synced with TMDB',
    });
  });

  it('reads own as Your own details, in info', () => {
    expect(titleFolderView(makeLibraryMovie({ details: 'own' })).dot).toEqual({
      tone: 'info',
      label: 'Your own details',
    });
  });

  it('reads none as No details, in warning', () => {
    expect(titleFolderView(makeLibrarySeries({ details: 'none' })).dot).toEqual(
      {
        tone: 'warning',
        label: 'No details',
      }
    );
  });
});

describe('titleFolderView — the unreachable line', () => {
  it('says an unreachable title can’t be reached right now', () => {
    expect(
      titleFolderView(makeLibraryMovie({ linkedFiles: 'unreachable' }))
        .unreachable
    ).toBe('Can’t be reached right now');
  });

  it.each([null, 'folder', 'videos'] as const)(
    'draws no line when the Linked files are %s',
    (linkedFiles) => {
      expect(
        titleFolderView(makeLibraryMovie({ linkedFiles })).unreachable
      ).toBeNull();
    }
  );
});

/**
 * 47 — Manage library, Phase 4: "delete a copied title" (issue #410).
 *
 * `deleteView`, pure: a copied **Library title** → the **Delete dialog**'s
 * words (log 47 Q12), spelled once beside the row's:
 *
 * - `heading` — _Delete “Coco”?_;
 * - `subtitle` — _This takes the movie out of FamilyFlix. It can’t be undone
 *   from here._, _the series_ for a show;
 * - `goes` — _Its details, poster and artwork_; _Its watch history, rating
 *   and heart_; _FamilyFlix’s copy of its video and subtitles_;
 * - `stays` — with an original in a Library folder, _Your original in its
 *   library folder — Scan all folders would bring it back_; without, _Nothing_;
 * - `confirm` — _Delete movie_ / _Delete series_.
 */
const COPIED_GOES = [
  'Its details, poster and artwork',
  'Its watch history, rating and heart',
  'FamilyFlix’s copy of its video and subtitles',
];
const ORIGINAL_STAYS = [
  'Your original in its library folder — Scan all folders would bring it back',
];

describe('deleteView — the heading and subtitle', () => {
  it('names the title in the heading', () => {
    expect(deleteView(makeLibraryMovie({ title: 'Coco' })).heading).toBe(
      'Delete “Coco”?'
    );
  });

  it('says the movie leaves FamilyFlix and can’t be undone from here', () => {
    expect(deleteView(makeLibraryMovie()).subtitle).toBe(
      'This takes the movie out of FamilyFlix. It can’t be undone from here.'
    );
  });

  it('says the series, for a show', () => {
    expect(deleteView(makeLibrarySeries({ title: 'Bluey' }))).toMatchObject({
      heading: 'Delete “Bluey”?',
      subtitle:
        'This takes the series out of FamilyFlix. It can’t be undone from here.',
    });
  });
});

describe('deleteView — What goes', () => {
  it('lists a copied film’s details, history and FamilyFlix’s copy', () => {
    expect(deleteView(makeLibraryMovie()).goes).toEqual(COPIED_GOES);
  });

  it('lists the same for a copied show', () => {
    expect(deleteView(makeLibrarySeries()).goes).toEqual(COPIED_GOES);
  });

  it('lists the same whether or not there is an original', () => {
    expect(
      deleteView(makeLibraryMovie({ originalPath: 'E:\\Movies\\Coco (2017)' }))
        .goes
    ).toEqual(COPIED_GOES);
  });
});

describe('deleteView — What stays', () => {
  it('keeps the original in its Library folder, which a scan would bring back', () => {
    expect(
      deleteView(makeLibraryMovie({ originalPath: 'E:\\Movies\\Coco (2017)' }))
        .stays
    ).toEqual(ORIGINAL_STAYS);
  });

  it('keeps a show’s original the same way', () => {
    expect(
      deleteView(makeLibrarySeries({ originalPath: 'E:\\Series\\Bluey' })).stays
    ).toEqual(ORIGINAL_STAYS);
  });

  it('keeps Nothing for a title added by hand, with no original', () => {
    expect(deleteView(makeLibraryMovie({ originalPath: null })).stays).toEqual([
      'Nothing',
    ]);
  });
});

describe('deleteView — the confirm', () => {
  it('reads Delete movie for a film', () => {
    expect(deleteView(makeLibraryMovie()).confirm).toBe('Delete movie');
  });

  it('reads Delete series for a show', () => {
    expect(deleteView(makeLibrarySeries()).confirm).toBe('Delete series');
  });
});

/**
 * 52, Keep originals, Phase 4 (issue #477).
 *
 * A Delete keeps originals, so `deleteView(title)` takes the title alone and
 * words every **Linked files** kind as it did for keeping (log 52 Q4, Q8):
 * What goes is the details and history only; What stays is _Its folder, in
 * your library folder_ (`folder`), _Its video file(s), in your library
 * folder_ (`videos`), _Its video file(s), which another title plays_
 * (`shared`), or _Its files on <path> — they can’t be reached right now_
 * (`unreachable`). No view carries a callout any more, a copied one neither.
 */
const SHARED_GOES = [
  'Its details, poster and artwork',
  'Its watch history, rating and heart',
];
const COCO_WORDS = {
  heading: 'Delete “Coco”?',
  subtitle:
    'This takes the movie out of FamilyFlix. It can’t be undone from here.',
  confirm: 'Delete movie',
  loader: 'Deleting “Coco”',
  failure: 'Couldn’t delete “Coco”. Try again.',
};

describe('deleteView: a linked title keeps its files', () => {
  it('keeps a linked folder in its library folder', () => {
    const coco = makeLibraryMovie({
      title: 'Coco',
      linkedFiles: 'folder',
      path: 'E:\\Movies\\Coco (2017)',
    });

    expect(deleteView(coco)).toEqual({
      ...COCO_WORDS,
      goes: SHARED_GOES,
      stays: ['Its folder, in your library folder'],
    });
  });

  it('keeps linked videos in their library folder', () => {
    const coco = makeLibraryMovie({
      title: 'Coco',
      linkedFiles: 'videos',
      path: 'E:\\Movies\\Collection\\Coco.mkv',
    });

    expect(deleteView(coco)).toEqual({
      ...COCO_WORDS,
      goes: SHARED_GOES,
      stays: ['Its video file(s), in your library folder'],
    });
  });

  it('keeps video files another title plays', () => {
    const coco = makeLibraryMovie({
      title: 'Coco',
      linkedFiles: 'shared',
      path: 'E:\\Movies\\Collection\\Coco.mkv',
    });

    expect(deleteView(coco)).toEqual({
      ...COCO_WORDS,
      goes: SHARED_GOES,
      stays: ['Its video file(s), which another title plays'],
    });
  });

  it('keeps an unreachable title’s files on their path', () => {
    const coco = makeLibraryMovie({
      title: 'Coco',
      linkedFiles: 'unreachable',
      path: 'F:\\Movies\\Coco (2017)',
    });

    expect(deleteView(coco)).toEqual({
      ...COCO_WORDS,
      goes: SHARED_GOES,
      stays: [
        'Its files on F:\\Movies\\Coco (2017) — they can’t be reached right now',
      ],
    });
  });

  it('words a linked show the same way', () => {
    expect(
      deleteView(makeLibrarySeries({ title: 'Bluey', linkedFiles: 'folder' }))
    ).toEqual({
      heading: 'Delete “Bluey”?',
      subtitle:
        'This takes the series out of FamilyFlix. It can’t be undone from here.',
      goes: SHARED_GOES,
      stays: ['Its folder, in your library folder'],
      confirm: 'Delete series',
      loader: 'Deleting “Bluey”',
      failure: 'Couldn’t delete “Bluey”. Try again.',
    });
  });
});

/**
 * 53, Loading states (issue #490).
 *
 * `deleteView` words the two lines the **Busy phase** adds: the **Dialog
 * loader**'s label once **Shown**, _Deleting “Coco”_, and a failed delete's
 * line, _Couldn’t delete “Coco”. Try again._
 */
describe('deleteView: the loader and the failure', () => {
  it('names the title in the loader', () => {
    expect(deleteView(makeLibraryMovie({ title: 'Coco' })).loader).toBe(
      'Deleting “Coco”'
    );
  });

  it('names the title in the failure', () => {
    expect(deleteView(makeLibraryMovie({ title: 'Coco' })).failure).toBe(
      'Couldn’t delete “Coco”. Try again.'
    );
  });

  it('words a show the same way', () => {
    expect(deleteView(makeLibrarySeries({ title: 'Bluey' }))).toMatchObject({
      loader: 'Deleting “Bluey”',
      failure: 'Couldn’t delete “Bluey”. Try again.',
    });
  });
});

describe('deleteView: no callout', () => {
  it.each(['folder', 'videos', 'shared', 'unreachable', null] as const)(
    'carries none for linked files %s',
    (linkedFiles) => {
      expect(deleteView(makeLibraryMovie({ linkedFiles }))).not.toHaveProperty(
        'callout'
      );
    }
  );
});

describe('clearView', () => {
  it('names a film in its sentence', () => {
    expect(clearView(makeLibraryMovie()).subtitle).toBe(
      'The movie stays in your library under its title, with no details, until you edit it or sync it with TMDB.'
    );
  });

  it('names a show in its sentence', () => {
    expect(clearView(makeLibrarySeries()).subtitle).toBe(
      'The series stays in your library under its title, with no details, until you edit it or sync it with TMDB.'
    );
  });

  it('lists What goes in order', () => {
    expect(clearView(makeLibraryMovie()).goes).toEqual([
      'Year, synopsis, credits and genres',
      'Poster, backdrop and artwork',
      'Its TMDB match and score',
    ]);
  });

  it('lists What stays in order', () => {
    expect(clearView(makeLibrarySeries()).stays).toEqual([
      'Its title and files',
      'Watch history, rating and heart',
    ]);
  });
});

/**
 * 85, Library tree, the refactor (issue #804): `titlePaths` is where the
 * tree's presses go: `edit` the **Movie form**'s edit, `page` the title's own
 * page (the peek's press), `sync` the Sync from the tree, **Started on
 * arrival** with `from=manage`, so its _Finish_ goes back onto the tree.
 */
describe('titlePaths', () => {
  it('answers a film’s edit, page and Sync from the tree', () => {
    expect(titlePaths(makeLibraryMovie({ id: 'm 7' }))).toEqual({
      edit: '/add?movie=m+7',
      page: '/movie/m%207',
      sync: '/enrich?movie=m+7&start=1&from=manage',
    });
  });

  it('answers a show’s edit, page and Sync from the tree', () => {
    expect(titlePaths(makeLibrarySeries({ id: 's1' }))).toEqual({
      edit: '/add?series=s1',
      page: '/series/s1',
      sync: '/enrich?series=s1&start=1&from=manage',
    });
  });
});
