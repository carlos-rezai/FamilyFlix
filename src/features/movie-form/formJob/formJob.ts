import { moviePath, seriesPath, syncPath } from '@/utils';

/** The movie being amended: the **Edit job**, `/edit?movie=<id>`. */
const MOVIE_PARAM = 'movie';

/**
 * The **Problem** being resolved, `/edit?problem=<id>`: the review's
 * _Resolve_. It wins over every other parameter.
 */
const PROBLEM_PARAM = 'problem';

/**
 * The series being amended: the **Series edit job**, `/edit?series=<id>`.
 * `?problem=` and `?movie=` win over it; beside a `?problem=` with
 * `?kind=series` it names the held series a **Series Resolve** joins.
 */
const SERIES_PARAM = 'series';

/**
 * Beside a `?problem=` with no `?movie=`, `?kind=series` asks for the
 * **Series Resolve**; anywhere else it is ignored.
 */
const KIND_PARAM = 'kind';

/** Where `/edit` leaves for with no job named: there is nothing to edit. */
const NO_JOB_LANDING = '/settings';

/**
 * The **Import context**'s **Landing**: the **Review step**, where the rest of
 * the list still is.
 *
 * Every leaving from this context — _Save & continue_, _Skip this one_ and
 * Back alike — is a **History step** onto the review the form was opened from,
 * because _Resolve_ is a link from that review and nothing else opens this
 * URL. Only the deep link, which has no such entry behind it, arrives here.
 */
const REVIEW_LANDING = syncPath();

/**
 * Which of its four jobs the **Movie form** is doing, read off the URL alone;
 * the two Resolves are one arm:
 *
 * - `edit` — the **Edit job**, over the movie `?movie=` names;
 * - `resolve` — a **Resolve**, over the problem `?problem=` names: over the
 *   Edit job when `?movie=` is beside it (`missing-meta`), asking for the
 *   **Series Resolve** when `?kind=series` is instead, and joining the held
 *   series `?series=` names beside that;
 * - `seriesEdit` — the **Series edit job**, over the series `?series=` names.
 */
export type FormJob =
  | { kind: 'edit'; movie: string }
  | {
      kind: 'resolve';
      problem: string;
      /** The movie the Resolve is over, or `null` for one not yet held. */
      movie: string | null;
      /**
       * Whether the Series Resolve was asked for. It is the series kind only
       * once the problem read back is `unplaced`.
       */
      asksSeries: boolean;
      /** The held series the show would join, or `null`. */
      joining: string | null;
    }
  | { kind: 'seriesEdit'; series: string };

/**
 * The job a URL opens, or `null` with none named. `?problem=` wins over
 * `?movie=`, which wins over `?series=`; `?kind=` is read beside a problem with
 * no movie, and ignored everywhere else.
 */
export function formJob(params: URLSearchParams): FormJob | null {
  const problem = params.get(PROBLEM_PARAM);
  const movie = params.get(MOVIE_PARAM);
  const series = params.get(SERIES_PARAM);
  const asksSeries = params.get(KIND_PARAM) === 'series';

  if (problem !== null) {
    const seriesResolve = movie === null && asksSeries;
    return {
      kind: 'resolve',
      problem,
      movie,
      asksSeries: seriesResolve,
      joining: seriesResolve ? series : null,
    };
  }
  if (movie !== null) {
    return { kind: 'edit', movie };
  }
  if (series !== null) {
    return { kind: 'seriesEdit', series };
  }
  return null;
}

/**
 * The **Landing** of each job: the review for a Resolve, the movie's
 * page for an edit, the series page for a series edit, Settings for none.
 *
 * **It is the URL's and nothing else.** Reading it off a record would be
 * reading it off a fetch, which has not answered yet on the first render, and
 * answers nothing for a record that is gone, whose Landing the form steps to.
 *
 * A Resolve over the Edit job lands on the review rather than the movie,
 * because the pair is one kind — the **Import context** over the **Edit job**
 * — and the review is where that maintainer was.
 */
export function formLanding(job: FormJob | null): string {
  if (job === null) {
    return NO_JOB_LANDING;
  }
  switch (job.kind) {
    case 'resolve':
      return REVIEW_LANDING;
    case 'edit':
      // The page a correction is visible on — the **Edit context**'s Landing.
      return moviePath(job.movie);
    case 'seriesEdit':
      // The series page, the **Series edit job**'s Landing.
      return seriesPath(job.series);
  }
}
