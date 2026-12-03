import { FilterDropdown } from '@/components';
import {
  ANY_GENRE,
  nextGenreOptions,
} from '../nextGenreOptions/nextGenreOptions';
import type { UseNextGenresResult } from '../useNextGenres/useNextGenres';

export interface ThenPillProps {
  /** The pill's caption and accessible name: `Horror with` or `and`. */
  caption: string;
  /** The pill's read of the **Next genres** after the chain before it. */
  read: UseNextGenresResult;
  /** The genre picked on this pill, from the URL; none while _Any_. */
  picked: string | undefined;
  /** Writes a pick, or takes it off with the empty string. */
  onPick: (genre: string) => void;
}

/**
 * Whether a **Then pill** is drawn: once its read lands with something to
 * offer, or after a failed read when its pick is in the URL, so the pick can
 * always be taken off. Nothing otherwise.
 */
export function thenPillDrawn(
  read: UseNextGenresResult,
  picked: string | undefined
): boolean {
  return (
    read.landed &&
    (read.list.genres.length > 0 || (read.failed && picked !== undefined))
  );
}

/**
 * A **Then pill** (design log 80): captioned by its caller (_Horror with_ on
 * the first, _and_ on the second, issue #760), valued at its pick or _Any_,
 * offering _Any_ and the **Next genres** of the chain before it. Drawn by
 * {@link thenPillDrawn}'s rule; after a failed read it offers _Any_ alone.
 */
export function ThenPill({ caption, read, picked, onPick }: ThenPillProps) {
  if (!thenPillDrawn(read, picked)) {
    return null;
  }
  return (
    <FilterDropdown
      label={caption}
      value={picked ?? ANY_GENRE}
      options={nextGenreOptions(read.list, picked, onPick)}
      menuWidth={220}
    />
  );
}
