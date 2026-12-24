import { describe, it, expect } from 'vitest';

import { compareTitles } from './compareTitles';

/**
 * 89, Playlists, the refactor (issue #860): A to Z as the stored lists have it
 * (`COLLATE NOCASE`), one rule for the **Library tree** and the **Add titles
 * dialog**.
 */
describe('compareTitles', () => {
  const sorted = (...titles: string[]) => titles.sort(compareTitles);

  it('reads ASCII letters whatever their case', () => {
    expect(sorted('heat', 'Zodiac', 'Alien', 'comet')).toEqual([
      'Alien',
      'comet',
      'heat',
      'Zodiac',
    ]);
  });

  it('leaves an accented letter after every ASCII one, as NOCASE does', () => {
    expect(sorted('Élan', 'Zodiac', 'elan')).toEqual([
      'elan',
      'Zodiac',
      'Élan',
    ]);
  });

  it('does not fold an accented letter', () => {
    expect(compareTitles('Élan', 'élan')).toBeLessThan(0);
  });

  it('is 0 for the same title in other capitals', () => {
    expect(compareTitles('HEAT', 'heat')).toBe(0);
  });
});
