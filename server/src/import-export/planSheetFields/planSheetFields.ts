import type { SheetDifference, SheetField, WatchStatus } from '@/types';
import { spellYearSpan } from '../../library/series/yearSpan/yearSpan';
import type { HeldValues } from '../heldValues/heldValues';
import type { SheetRow } from '../readSheet/readSheet';

/**
 * The **Sheet fills**: each empty held field the row fills, in the row's
 * values. A series' `year` brings its `endYear` with it — `null` an open run,
 * which a proposal carries so _Apply choices_ clears a held end year; `watched`
 * is only ever a mark on an unwatched film, `favorite` only ever a heart. The
 * TMDB id, TMDB rating and Runtime are fills alone, never a difference.
 */
export interface SheetFill {
  synopsis?: string;
  year?: number;
  endYear?: number | null;
  genres?: string[];
  director?: string;
  cast?: string[];
  rating?: number;
  watched?: true;
  /** The **Sheet resume point**, only ever on an unwatched film with none. */
  inProgress?: true;
  tmdbId?: number;
  tmdbScore?: number;
  runtime?: number;
  favorite?: true;
}

/**
 * What a **Sheet row** does to a held title: its **Sheet fills**, its **Sheet
 * differences** spelled for display, and `proposed` — the sheet's side of each
 * difference in the fill's shape, normalised as a fill is, which is what
 * _Apply choices_ writes for a field chosen `sheet`.
 */
export interface SheetPlan {
  fill: SheetFill;
  differences: SheetDifference[];
  proposed: SheetFill;
}

/**
 * The fields a row only ever fills, never raises as a **Sheet difference**, in
 * the sheet's column order: a differing TMDB id is a Sync's business, not a
 * choice for the family in review (log 59 Q9).
 */
export const FILL_ONLY_FIELDS = ['runtime', 'tmdbScore', 'tmdbId'] as const;

const LABELS: Readonly<Record<SheetField, string>> = {
  synopsis: 'Synopsis',
  year: 'Year',
  genres: 'Genres',
  director: 'Director',
  cast: 'Cast',
  rating: 'Rating',
};

/**
 * A rating in half-star units spelled for reading, as the amended prototype
 * spells it — the stars' number, then a star: `7` → `3½ ★`, `8` → `4 ★`,
 * `1` → `½ ★`, and `0` in words, since no stars is not a number of them.
 */
const stars = (units: number): string => {
  if (units <= 0) {
    return 'No stars';
  }
  const whole = Math.floor(units / 2);
  return `${whole > 0 ? whole : ''}${units % 2 === 1 ? '½' : ''} ★`;
};

/** Text as it is compared: trimmed and case-blind. */
const norm = (text: string): string => text.trim().toLowerCase();

/** A text value, or `null` when blank. */
const text = (value: string | null): string | null =>
  value === null || value.trim() === '' ? null : value.trim();

/** A list's members trimmed, the blank ones dropped. */
const members = (values: readonly string[]): string[] =>
  values.map((value) => value.trim()).filter((value) => value !== '');

const sameSet = (a: string[], b: string[]): boolean => {
  const left = new Set(a.map(norm));
  const right = new Set(b.map(norm));
  return (
    left.size === right.size && [...left].every((value) => right.has(value))
  );
};

/**
 * A row's Watched marks a title only when the title is unwatched: Watched
 * only marks, never unmarks, and a watched or in-progress title is left as it
 * is. A film's plan reads it, and so does a held episode, whose Watched is the
 * one sheet value it can take.
 */
export function marksWatched(
  status: WatchStatus,
  row: Pick<SheetRow, 'watched'>
): boolean {
  return row.watched && status === 'unwatched';
}

/**
 * The **Sheet resume point**: the resume position, in seconds, a row's
 * `In progress` imports as, so the title derives In progress; no
 * `last_watched_at` is invented with it.
 */
export const SHEET_RESUME_POINT_SECONDS = 1;

/**
 * A row's In progress takes a title only when the title is Unwatched, so has
 * no resume position: the fill only adds, so a Watched title or one already
 * part watched keeps what it has.
 */
export function marksResumePoint(
  status: WatchStatus,
  row: Pick<SheetRow, 'inProgress'>
): boolean {
  return row.inProgress && status === 'unwatched';
}

/**
 * Plan what a **Sheet row** does to a title the library already holds: an
 * empty field the row fills is a **Sheet fill**; a field filled on both sides
 * that differs is a **Sheet difference**, never a fill. Text is compared
 * trimmed and case-blind, cast and genres as sets, the rating as a number,
 * a series' year as its spelled **Year range**. A film's year never differs,
 * the title is never in play, and Watched only marks an unwatched film
 * ({@link marksWatched}). The TMDB id, TMDB rating and Runtime only fill where
 * none is held, and Favorite only hearts. The row's genres arrive already read onto the **Genre pool**. Each difference's
 * sheet side is also `proposed`, normalised exactly as a fill would be.
 * Every column a row carries plans here, so a title the **Round trip** scans
 * back from its sheet needs no second Sync.
 */
export function planSheetFields(
  current: HeldValues,
  row: SheetRow,
  kind: 'movie' | 'series'
): SheetPlan {
  const fill: SheetFill = {};
  const differences: SheetDifference[] = [];
  const proposed: SheetFill = {};
  const differ = (field: SheetField, mine: string, sheet: string): void => {
    differences.push({
      field,
      label:
        field === 'director' && kind === 'series'
          ? 'Created by'
          : LABELS[field],
      mine,
      sheet,
    });
  };

  const textField = (
    field: 'synopsis' | 'director',
    mine: string | null,
    theirs: string | null
  ): void => {
    const held = text(mine);
    const sheet = text(theirs);
    if (sheet === null) {
      return;
    }
    if (held === null) {
      fill[field] = sheet;
    } else if (norm(held) !== norm(sheet)) {
      differ(field, held, sheet);
      proposed[field] = sheet;
    }
  };

  const setField = (
    field: 'genres' | 'cast',
    mine: readonly string[],
    theirs: readonly string[]
  ): void => {
    const held = members(mine);
    const sheet = members(theirs);
    if (sheet.length === 0) {
      return;
    }
    if (held.length === 0) {
      fill[field] = sheet;
    } else if (!sameSet(held, sheet)) {
      differ(field, held.join(', '), sheet.join(', '));
      proposed[field] = sheet;
    }
  };

  textField('synopsis', current.synopsis, row.synopsis);

  if (row.year !== null) {
    if (current.year === null) {
      fill.year = row.year;
      if (kind === 'series' && row.endYear !== null) {
        fill.endYear = row.endYear;
      }
    } else if (kind === 'series') {
      const mine = spellYearSpan(current.year, current.endYear) ?? '';
      const sheet = spellYearSpan(row.year, row.endYear) ?? '';
      if (mine !== sheet) {
        differ('year', mine, sheet);
        proposed.year = row.year;
        proposed.endYear = row.endYear;
      }
    }
  }

  setField('genres', current.genres, row.genres);
  textField('director', current.director, row.director);
  setField('cast', current.cast, row.cast);

  if (row.rating !== null) {
    if (current.rating === null) {
      fill.rating = row.rating;
    } else if (current.rating !== row.rating) {
      differ('rating', stars(current.rating), stars(row.rating));
      proposed.rating = row.rating;
    }
  }

  if (kind === 'movie' && marksWatched(current.status, row)) {
    fill.watched = true;
  }
  if (kind === 'movie' && marksResumePoint(current.status, row)) {
    fill.inProgress = true;
  }

  if (row.tmdbId !== null && current.tmdbId === null) {
    fill.tmdbId = row.tmdbId;
  }
  if (row.tmdbScore !== null && current.tmdbScore === null) {
    fill.tmdbScore = row.tmdbScore;
  }
  if (kind === 'movie' && row.runtime !== null && current.runtime === null) {
    fill.runtime = row.runtime;
  }
  if (row.favorite && !current.favorite) {
    fill.favorite = true;
  }

  return { fill, differences, proposed };
}
