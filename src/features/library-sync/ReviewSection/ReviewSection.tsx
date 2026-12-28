import { useState } from 'react';

import { Accordion } from '@/components';
import type { SyncProblem } from '@/types';
import { spellCount } from '@/utils';
import { ProblemRow } from '../ProblemRow/ProblemRow';
import { DOT_TONE } from '../ProblemRow/ProblemRow.styles';
import { reviewGroups } from '../reviewView/reviewView';
import type { SyncReviewState } from '../useSyncReview/useSyncReview';
import {
  Count,
  Head,
  Hint,
  KindMark,
  List,
  SkipGroup,
  SkipSection,
  Title,
} from './ReviewSection.styles';

export interface ReviewSectionProps {
  title: string;
  /** How its **Problems** are settled. */
  hint: string;
  /** The ones it holds under the **Kind filter**. */
  problems: SyncProblem[];
  /** The review's presses, which every section shares. */
  review: SyncReviewState;
}

/**
 * One section of the review, from `feat.SyncRun.dc.html`: its title and count,
 * its hint, then a row for each **Problem** or a **Review group** for a title
 * with several, and a _Skip all_ for the section and for each group. It draws
 * nothing while it holds no Problem, and keeps which groups are open.
 */
export function ReviewSection({
  title,
  hint,
  problems,
  review,
}: ReviewSectionProps) {
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set());
  if (problems.length === 0) return null;

  const toggle = (group: string) =>
    setOpen((was) => {
      const next = new Set(was);
      if (!next.delete(group)) next.add(group);
      return next;
    });

  /** What the presses know each _Skip all_ by, so only the one pressed is busy. */
  const sectionSkip = `section:${title}`;
  // Two sections may each hold a group of one title.
  const groupSkip = (group: string): string => `group:${title}:${group}`;
  const idsOf = (held: SyncProblem[]) => held.map(({ id }) => id);

  const row = (problem: SyncProblem) => (
    <ProblemRow
      key={problem.id}
      problem={problem}
      busy={review.rowPhase(problem.id)}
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
    <section aria-label={title}>
      <Head>
        <Title>{title}</Title>
        <Count>{spellCount(problems.length, 'item')}</Count>
        {problems.length > 1 ? (
          <SkipSection
            label="Skip all"
            ariaLabel={`Skip all in ${title}`}
            variant="ghost"
            size="sm"
            onClick={() => review.skipMany(sectionSkip, idsOf(problems))}
            busy={review.skipPhase(sectionSkip)}
            busyLabel="Skipping…"
          />
        ) : null}
      </Head>
      <Hint>{hint}</Hint>
      <List>
        {reviewGroups(problems).map((group) =>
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
                <SkipGroup
                  label="Skip all"
                  ariaLabel={`Skip all for ${group.title}`}
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    review.skipMany(
                      groupSkip(group.title),
                      idsOf(group.problems)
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
  );
}
