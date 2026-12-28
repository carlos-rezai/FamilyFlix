import { useState } from 'react';

import { PillTabs } from '@/components';
import {
  PROBLEM_KINDS,
  type CurrentSync,
  type ProblemKind,
  type SyncProblem,
  type SyncSource,
} from '@/types';
import { isMatchKind, kindFilter } from '@/utils';
import { EndActions } from '../EndActions/EndActions';
import { QuietNote } from '../QuietNote/QuietNote';
import { ReviewSection } from '../ReviewSection/ReviewSection';
import { PROBLEM_KIND_LABELS } from '../reviewView/reviewView';
import { StatTile } from '../StatTile/StatTile';
import { doneView, offersKey } from '../syncView/syncView';
import { useSyncReview } from '../useSyncReview/useSyncReview';
import {
  ActionsSlot,
  AllDone,
  AllDoneHeading,
  AllDoneLine,
  BulkActions,
  BulkButton,
  BulkSkipAllButton,
  FilterRow,
  FilterScroll,
  ListHeading,
  NoteSlot,
  Refusal,
  Sections,
  Tiles,
} from './SyncReview.styles';

/** One section of the list, and which Problems it holds. */
interface Section {
  title: string;
  hint: string;
  holds: (problem: SyncProblem) => boolean;
}

/** A sync's two, in order; an import, which asks TMDB nothing, has one. */
const SECTIONS: Record<SyncSource, Section[]> = {
  folders: [
    {
      title: 'In your folders',
      hint: 'Fix these in your folders, then sync again. Or skip them for now.',
      holds: ({ kind }) => !isMatchKind(kind),
    },
    {
      title: 'Matches on TMDB',
      hint: 'Pick the right match. A title you skip stays in your library without details.',
      holds: ({ kind }) => isMatchKind(kind),
    },
  ],
  sheet: [
    {
      title: 'In your spreadsheet and folders',
      hint: 'Rows and folders FamilyFlix could not place on its own.',
      holds: () => true,
    },
  ],
};

/** What the presses know the **Kind filter**'s bulk skip by. */
const KIND_SKIP = 'kind';

export interface SyncReviewProps {
  /** A finished run that raised **Problems**, some perhaps settled since. */
  run: CurrentSync;
  onDone: () => void;
  /** To Settings, where the TMDB key is. */
  onAddKey: () => void;
  onViewLibrary: () => void;
}

/**
 * The review face of `feat.SyncRun.dc.html`: what the run added and what is
 * left, the quiet line, then _Needs attention_ in two sections, what is to be
 * put right in the folders and what is to be matched on TMDB (or an import's
 * one), and _All done_ once nothing is left.
 */
export function SyncReview({
  run,
  onDone,
  onAddKey,
  onViewLibrary,
}: SyncReviewProps) {
  const { problems } = run;
  const { note, offersLibrary } = doneView(run);
  const review = useSyncReview();
  const [chosen, setChosen] = useState<ProblemKind | 'all'>('all');
  const filter = kindFilter(
    problems,
    PROBLEM_KINDS,
    PROBLEM_KIND_LABELS,
    chosen
  );
  const shown = problems.filter(
    ({ kind }) => filter.value === 'all' || kind === filter.value
  );
  const shownIds = shown.map(({ id }) => id);

  return (
    <>
      <Tiles>
        <StatTile
          value={run.added}
          tone="watched"
          label={run.added === 1 ? 'title added' : 'titles added'}
        />
        <StatTile
          value={problems.length}
          tone="accent"
          live
          label={
            problems.length === 1
              ? 'needs your attention'
              : 'need your attention'
          }
        />
      </Tiles>
      {note === null ? null : (
        <NoteSlot>
          <QuietNote
            note={note}
            offersKey={offersKey(run)}
            onAddKey={onAddKey}
          />
        </NoteSlot>
      )}

      {problems.length === 0 ? (
        <AllDone>
          <AllDoneHeading role="status">✓ All done</AllDoneHeading>
          <AllDoneLine>Everything has been settled.</AllDoneLine>
        </AllDone>
      ) : (
        <>
          <ListHeading>Needs attention</ListHeading>
          {filter.options.length === 0 ? null : (
            <FilterRow>
              <FilterScroll>
                <PillTabs
                  label="Problem kinds"
                  options={filter.options}
                  value={filter.value}
                  onChange={setChosen}
                />
              </FilterScroll>
              <BulkActions>
                {filter.value === 'no-row' ? (
                  <BulkButton
                    label="Import all as guessed"
                    variant="secondary"
                    size="sm"
                    onClick={() => review.importMany(shownIds)}
                    busy={review.importPhase}
                    busyLabel="Importing…"
                  />
                ) : null}
                {filter.value === 'differs' ? (
                  <BulkButton
                    label="Keep all mine"
                    variant="secondary"
                    size="sm"
                    onClick={() => review.skipMany(KIND_SKIP, shownIds)}
                    busy={review.skipPhase(KIND_SKIP)}
                    busyLabel="Skipping…"
                  />
                ) : filter.value === 'all' ? null : (
                  <BulkSkipAllButton
                    label="Skip all"
                    variant="ghost"
                    size="sm"
                    onClick={() => review.skipMany(KIND_SKIP, shownIds)}
                    busy={review.skipPhase(KIND_SKIP)}
                    busyLabel="Skipping…"
                  />
                )}
              </BulkActions>
            </FilterRow>
          )}
          {review.bulkRefusal === null ? null : (
            <Refusal role="alert">{review.bulkRefusal}</Refusal>
          )}
          <Sections>
            {SECTIONS[run.source].map(({ title, hint, holds }) => (
              <ReviewSection
                key={title}
                title={title}
                hint={hint}
                problems={shown.filter(holds)}
                review={review}
              />
            ))}
          </Sections>
        </>
      )}

      <ActionsSlot>
        <EndActions
          offersLibrary={offersLibrary}
          onDone={onDone}
          onViewLibrary={onViewLibrary}
        />
      </ActionsSlot>
    </>
  );
}
