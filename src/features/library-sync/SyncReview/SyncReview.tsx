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
  type ProblemKind,
  type SyncProblem,
  type SyncSource,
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
  Sections,
  Tiles,
} from './SyncReview.styles';

/** Whether a **Problem** is settled by a TMDB match, not in the folders. */
const onTmdb = ({ kind }: SyncProblem): boolean =>
  kind === 'several' || kind === 'none';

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
      holds: (problem) => !onTmdb(problem),
    },
    {
      title: 'Matches on TMDB',
      hint: 'Pick the right match. A title you skip stays in your library without details.',
      holds: onTmdb,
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

/** The names of the _Skip all_ buttons, so only the one pressed is busy. */
const KIND_SKIP = 'kind';
const sectionSkip = (section: string): string => `section:${section}`;
/** A **Review group**'s, which both sections may hold one of by one title. */
const groupKey = (section: string, title: string): string =>
  `group:${section}:${title}`;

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
 * one), a row or a
 * **Review group** each, and _All done_ once nothing is left.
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
  const shown = problems.filter(
    ({ kind }) => filter.value === 'all' || kind === filter.value
  );
  const shownIds = shown.map(({ id }) => id);

  const toggle = (group: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(group)) next.add(group);
      return next;
    });

  const row = (problem: SyncProblem) => (
    <ProblemRow
      key={problem.id}
      problem={problem}
      busy={review.rowPhase(problem.id)}
      review="sync"
      refusal={review.rowRefusal(problem.id)}
      onSkip={() => review.skip(problem.id)}
      onApply={(choices) => review.apply(problem.id, choices)}
      onPick={(folder) => review.pick(problem.id, folder)}
      onImportAs={() => review.importAs(problem.id)}
      onTakeOut={() => review.takeOut(problem.id)}
      match={{
        onPick: (tmdbId) => review.pickMatch(problem.id, tmdbId),
        onSearch: (query) => review.search(problem.id, query),
        nothingFound: review.foundNothing(problem.id),
        onEdit: () => review.editSearch(problem.id),
      }}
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
          <Sections>
            {SECTIONS[run.source].map(({ title, hint, holds }) => {
              const held = shown.filter(holds);
              if (held.length === 0) return null;
              const skip = sectionSkip(title);
              return (
                <section key={title} aria-label={title}>
                  <SectionHead>
                    <SectionTitle>{title}</SectionTitle>
                    <SectionCount>
                      {spellCount(held.length, 'item')}
                    </SectionCount>
                    {held.length > 1 ? (
                      <SectionSkipAll
                        label="Skip all"
                        ariaLabel={`Skip all in ${title}`}
                        variant="ghost"
                        size="sm"
                        onClick={() =>
                          review.skipMany(
                            skip,
                            held.map(({ id }) => id)
                          )
                        }
                        busy={review.skipPhase(skip)}
                        busyLabel="Skipping…"
                      />
                    ) : null}
                  </SectionHead>
                  <SectionHint>{hint}</SectionHint>
                  <List>
                    {reviewGroups(held, 'all').map((group) => {
                      if (group.problems.length === 1) {
                        return row(group.problems[0]);
                      }
                      const key = groupKey(title, group.title);
                      return (
                        <Accordion
                          key={key}
                          label={group.title}
                          count={group.problems.length}
                          expanded={open.has(key)}
                          onToggle={() => toggle(key)}
                          actions={
                            <SkipAllButton
                              label="Skip all"
                              ariaLabel={`Skip all for ${group.title}`}
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                review.skipMany(
                                  key,
                                  group.problems.map(({ id }) => id)
                                )
                              }
                              busy={review.skipPhase(key)}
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
                      );
                    })}
                  </List>
                </section>
              );
            })}
          </Sections>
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
