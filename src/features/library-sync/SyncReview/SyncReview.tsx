import { useState } from 'react';

import { Accordion, PillTabs } from '@/components';
import {
  AllDone,
  AllDoneHeading,
  AllDoneLine,
  BulkActions,
  BulkButton,
  BulkSkipAllButton,
  FilterScroll,
  KindMark,
  List,
  SkipAllButton,
} from '@/features/import-export/ImportReview/ImportReview.styles';
import {
  PROBLEM_KIND_LABELS,
  reviewGroups,
} from '@/features/import-export/importView/importView';
import { ProblemRow } from '@/features/import-export/ProblemRow/ProblemRow';
import { DOT_TONE } from '@/features/import-export/ProblemRow/ProblemRow.styles';
import { StatTile } from '@/features/import-export/StatTile/StatTile';
import { Button } from '@/primitives';
import {
  PROBLEM_KINDS,
  type CurrentSync,
  type ImportProblem,
  type ProblemKind,
} from '@/types';
import { kindFilter, spellCount } from '@/utils';
import { NoteAction } from '../SyncRun/SyncRun.styles';
import { doneView, offersKey } from '../syncView/syncView';
import { useSyncReview } from '../useSyncReview/useSyncReview';
import {
  Actions,
  FilterRow,
  ListHeading,
  Refusal,
  ReviewNote,
  SectionCount,
  SectionHead,
  SectionHint,
  SectionSkipAll,
  SectionTitle,
  Tiles,
} from './SyncReview.styles';

const IN_FOLDERS = 'In your folders';

/** The names of the _Skip all_ buttons, so only the one pressed is busy. */
const KIND_SKIP = 'kind';
const SECTION_SKIP = 'section';
const groupSkip = (title: string): string => `group:${title}`;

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
 * left, the quiet line, then _Needs attention_ with what is to be put right in
 * the folders, a row or a **Review group** each, and _All done_ once nothing
 * is left. No row draws _Resolve_, and there are no TMDB matches yet.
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
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  const filter = kindFilter(
    problems,
    PROBLEM_KINDS,
    PROBLEM_KIND_LABELS,
    chosen
  );
  const shownIds = problems
    .filter(({ kind }) => filter.value === 'all' || kind === filter.value)
    .map(({ id }) => id);

  const toggle = (title: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(title)) next.add(title);
      return next;
    });

  const row = (problem: ImportProblem) => (
    <ProblemRow
      key={problem.id}
      problem={problem}
      busy={review.rowPhase(problem.id)}
      canResolve={false}
      refusal={review.rowRefusal(problem.id)}
      onSkip={() => review.skip(problem.id)}
      onApply={(choices) => review.apply(problem.id, choices)}
      onPick={(folder) => review.pick(problem.id, folder)}
      onImportAs={() => review.importAs(problem.id)}
      onTakeOut={() => review.takeOut(problem.id)}
    />
  );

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
        <ReviewNote>
          {note}
          {offersKey(run) ? (
            <>
              {' '}
              <NoteAction type="button" onClick={onAddKey}>
                Add a key
              </NoteAction>
            </>
          ) : null}
        </ReviewNote>
      )}

      {problems.length === 0 ? (
        <AllDone>
          <AllDoneHeading role="status">✓ All done</AllDoneHeading>
          <AllDoneLine>Everything has been settled.</AllDoneLine>
        </AllDone>
      ) : (
        <>
          <ListHeading as="h2">Needs attention</ListHeading>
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
          <section aria-label={IN_FOLDERS}>
            <SectionHead>
              <SectionTitle>{IN_FOLDERS}</SectionTitle>
              <SectionCount>{spellCount(shownIds.length, 'item')}</SectionCount>
              {shownIds.length > 1 ? (
                <SectionSkipAll
                  label="Skip all"
                  ariaLabel={`Skip all in ${IN_FOLDERS}`}
                  variant="ghost"
                  size="sm"
                  onClick={() => review.skipMany(SECTION_SKIP, shownIds)}
                  busy={review.skipPhase(SECTION_SKIP)}
                  busyLabel="Skipping…"
                />
              ) : null}
            </SectionHead>
            <SectionHint>
              Fix these in your folders, then sync again. Or skip them for now.
            </SectionHint>
            <List>
              {reviewGroups(problems, filter.value).map((group) =>
                group.problems.length === 1 ? (
                  row(group.problems[0])
                ) : (
                  <Accordion
                    key={groupSkip(group.title)}
                    label={group.title}
                    count={group.problems.length}
                    expanded={open.has(group.title)}
                    onToggle={() => toggle(group.title)}
                    actions={
                      <SkipAllButton
                        label="Skip all"
                        ariaLabel={`Skip all for ${group.title}`}
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          review.skipMany(
                            groupSkip(group.title),
                            group.problems.map(({ id }) => id)
                          )
                        }
                        busy={review.skipPhase(groupSkip(group.title))}
                        busyLabel="Skipping…"
                      />
                    }
                    marks={group.kinds.map((kind) => (
                      <KindMark
                        key={kind}
                        aria-hidden="true"
                        $tone={DOT_TONE[kind]}
                      />
                    ))}
                  >
                    {group.problems.map(row)}
                  </Accordion>
                )
              )}
            </List>
          </section>
        </>
      )}

      <Actions>
        <Button label="Done" onClick={onDone} />
        {offersLibrary ? (
          <Button
            label="View library"
            variant="secondary"
            onClick={onViewLibrary}
          />
        ) : null}
      </Actions>
    </>
  );
}
