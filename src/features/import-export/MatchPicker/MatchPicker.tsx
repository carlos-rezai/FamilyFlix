import type { Candidate } from '@/types';
import { Picker } from '../FolderPicker/FolderPicker.styles';
import { MatchCard, MatchMeta, MatchTitle } from './MatchPicker.styles';

export interface MatchPickerProps {
  matches: readonly Candidate[];
  /** What each match is: a film, or a show. */
  kind: 'Movie' | 'Series';
  /** The group's accessible name: `Matches for <title>`. */
  label: string;
  /** A card pressed, by its TMDB id. */
  onPick: (tmdbId: number) => void;
}

/** _Movie · 1963 · Drama_, without what TMDB does not know. */
const metaOf = (
  kind: MatchPickerProps['kind'],
  { year, genre }: Candidate
): string => [kind, year, genre].filter((part) => part !== null).join(' · ');

/**
 * A `several` **Problem**'s face, from `mol.ProblemRow.dc.html`: one 200px card
 * per TMDB match, its title over its kind, year and genre. No poster is shown
 * before a pick. It reports a press and holds no state.
 */
export function MatchPicker({
  matches,
  kind,
  label,
  onPick,
}: MatchPickerProps) {
  return (
    <Picker role="group" aria-label={label}>
      {matches.map((match) => (
        <MatchCard
          key={match.tmdbId}
          type="button"
          onClick={() => onPick(match.tmdbId)}
        >
          <MatchTitle>{match.title}</MatchTitle>
          <MatchMeta>{metaOf(kind, match)}</MatchMeta>
        </MatchCard>
      ))}
    </Picker>
  );
}
