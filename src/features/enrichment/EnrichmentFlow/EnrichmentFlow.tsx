import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { useSnackbar } from '@/App/useSnackbar/useSnackbar';
import { fetchMovie } from '@/api/fetchMovie/fetchMovie';
import { fetchSeriesDetail } from '@/api/fetchSeriesDetail/fetchSeriesDetail';
import { useEnrichmentSummary } from '@/hooks/useEnrichmentSummary/useEnrichmentSummary';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { PageHeader } from '@/components';
import {
  ENRICH_FIELDS,
  type ConflictChoices,
  type EnrichField,
  type EnrichScope,
  type TitlePick,
  type TitleReference,
} from '@/types';
import { enrichPath, moviePath, parseEnrichQuery, seriesPath } from '@/utils';
import { EnrichmentProgress } from '../EnrichmentProgress/EnrichmentProgress';
import { EnrichmentReview } from '../EnrichmentReview/EnrichmentReview';
import { EnrichmentSetup } from '../EnrichmentSetup/EnrichmentSetup';
import { EnrichmentBusyError } from '../api/api';
import { finishLabel, letGoLine } from '../enrichmentView/enrichmentView';
import { useEnrichmentRun } from '../useEnrichmentRun/useEnrichmentRun';
import { KeyBadge } from './EnrichmentFlow.styles';

/** Every chip on — the setup's default. */
const ALL_FIELDS: EnrichField[] = [...ENRICH_FIELDS];

/** Nothing picked. */
const NO_PICK: TitlePick = { movieIds: [], seriesIds: [] };

const isIdList = (list: unknown): list is string[] =>
  Array.isArray(list) && list.every((id) => typeof id === 'string');

/** The **Pick** a location's state carries, the Bulk bar's hand-off. */
function pickIn(state: unknown): TitlePick {
  if (typeof state !== 'object' || state === null) return NO_PICK;
  const { movieIds, seriesIds } = state as Record<string, unknown>;
  return isIdList(movieIds) && isIdList(seriesIds)
    ? { movieIds, seriesIds }
    : NO_PICK;
}

/**
 * The **Enrichment flow** organism, from `feat.EnrichmentFlow.dc.html`: the
 * header row — Back, _Sync with TMDB_, the lede — over one of three steps,
 * `ImportFlow`'s shape.
 *
 * Opened with no movie it is a library-wide Sync: setup offers _Only what's
 * missing_ (the default) and _Everything_, Start reads _Start sync_, and Back
 * lands on Settings. _Stop_ and _Sync again_ both drop the run and show setup.
 *
 * Opened with `?added=<startedAt>` — the Import flow's _Finish_ on a run
 * carrying `enrich` — setup reads the summary with `since`, draws _Just what
 * was added_ beside the two, chosen, and still waits for _Start sync_, which
 * posts `scope: 'added'` and `since`; and review's _Done_ pushes `/`, the
 * **Fresh home** the import's own Finish would have been. Back still steps to
 * Settings.
 *
 * Opened with `?movie=<id>` it is the `single` **Enrichment scope**: setup
 * names the film under _Just this movie_, Start reads _Fetch details_, and
 * review's Finish is _Back to the movie_. It re-attaches only to that film's
 * own run: another's in review is the **Waiting run**, named by the let-go
 * line under Start, and a `409` over another's running Sync raises the
 * **busy notice**. Back and Finish both follow the **Back rule**, the movie
 * as the **Landing** — a **History step** when the movie is behind the
 * screen, the movie pushed on a deep link.
 *
 * Opened with `?series=<id>` it is the same `single` Sync over one series:
 * _Just this series_ names the show, Start posts its `seriesId`, review's
 * Finish is _Back to the series_, and the series page is the **Landing** —
 * the film's rules, read for a series.
 *
 * The setup reads the `EnrichmentSummary` and draws nothing of itself — no
 * key badge, no banner, no scope card, no Start — until it lands. Start is
 * the prototype's `startEnrich`: with no key it pushes `/settings` and raises
 * _Add your TMDB key here first._; offline it does nothing; else it runs.
 *
 * Opened with `start=1` beside `movie` or `series` it is **Started on
 * arrival**: once the summary and the arrival read have both landed it
 * decides once — never pressed over the title's own run or a **Let-go
 * line**, else its own Start with setup's defaults — and replaces the URL
 * without `start` first, so a Settings push lands on top of the clean URL and
 * a step back or a reload starts nothing.
 *
 * Opened with `picked=1`, the **Bulk bar**'s _Sync with TMDB_, setup opens
 * on _Pick titles_, chosen, its tree ticked from the **Pick** the location's
 * state carries; the flow holds the Pick, and _Sync N titles_ posts
 * `scope: 'picked'` with its `movieIds` and `seriesIds`.
 *
 * With `from=manage`, opened from a title's ⋯ or the Bulk bar on Manage
 * library, Back and review's Finish, _Back to Manage library_, go one step
 * back onto the tree.
 */
export function EnrichmentFlow() {
  const [params] = useSearchParams();
  // The flow's query, read once through `enrichPath`'s own reader.
  const query = useMemo(() => parseEnrichQuery(params), [params]);
  const movieId = query.movie ?? null;
  const seriesId = query.series ?? null;
  // The one title a `single` Sync is over, read once: `?movie=` before
  // `?series=`, and `null` for a library Sync.
  const single = useMemo<TitleReference | null>(
    () =>
      movieId !== null
        ? { kind: 'movie', id: movieId }
        : seriesId !== null
          ? { kind: 'series', id: seriesId }
          : null,
    [movieId, seriesId]
  );
  const goBack = useGoBack(
    query.from === 'manage'
      ? '/settings/library'
      : single === null
        ? '/settings'
        : single.kind === 'movie'
          ? moviePath(single.id)
          : seriesPath(single.id)
  );
  const {
    run,
    waiting,
    attaching,
    start,
    starting,
    cancel,
    search,
    pick,
    rowPhase,
    apply,
    dismiss,
    skipMany,
    skippingAll,
    chooseSeasonPoster,
    seasonPhase,
    seasonRefused,
  } = useEnrichmentRun(single);
  // `?added=` is set by the Import flow's Finish alone, and only a library
  // Sync reads it.
  const since = single === null ? query.added : undefined;
  const fromImport = since !== undefined;
  const { summary, retry } = useEnrichmentSummary(since);
  const navigate = useNavigate();
  const { notify } = useSnackbar();

  const [title, setTitle] = useState<string | null>(null);
  const [fields, setFields] = useState<EnrichField[]>(ALL_FIELDS);
  // `?added=` is where the Import flow's _Finish_ lands: _Just what was
  // added_ chosen, nothing started.
  const [libraryScope, setLibraryScope] = useState<EnrichScope>(() =>
    query.picked === true ? 'picked' : fromImport ? 'added' : 'missing'
  );
  // The **Pick** of _Pick titles_, seeded once from the Bulk bar's state.
  const { state } = useLocation();
  const [titlePick, setTitlePick] = useState<TitlePick>(() => pickIn(state));
  const scope: EnrichScope = single === null ? libraryScope : 'single';

  useEffect(() => {
    if (single === null) {
      return undefined;
    }
    const named =
      single.kind === 'movie'
        ? fetchMovie(single.id).then((movie) => movie?.title ?? null)
        : fetchSeriesDetail(single.id).then(
            (detail) => detail?.series.title ?? null
          );
    let left = false;
    named
      .then((name) => {
        if (!left) {
          setTitle(name);
        }
      })
      .catch(() => {
        // No title to name: the card still offers the one title.
      });
    return () => {
      left = true;
    };
  }, [single]);

  const onToggleField = useCallback((field: EnrichField) => {
    setFields((on) =>
      on.includes(field)
        ? on.filter((each) => each !== field)
        : ALL_FIELDS.filter((each) => each === field || on.includes(each))
    );
  }, []);

  const onSkip = useCallback(
    (id: string) => {
      dismiss(id).catch(() => {
        // A refused Skip leaves the row where it is, to press again.
      });
    },
    [dismiss]
  );

  const onSkipMany = useCallback(
    (ids: string[]) => {
      skipMany(ids).catch(() => {
        // A Skip all that did not land leaves every row where it is, and the
        // button is still there to press again.
      });
    },
    [skipMany]
  );

  const onPick = useCallback(
    (id: string, tmdbId: number) => {
      pick(id, tmdbId)
        .then(() => {
          notify({ variant: 'success', message: 'Match saved.' });
        })
        .catch(() => {
          // A refused pick leaves the row where it is, to pick again.
        });
    },
    [pick, notify]
  );

  const onApply = useCallback(
    (id: string, choices: ConflictChoices) => {
      apply(id, choices)
        .then(() => {
          notify({ variant: 'success', message: 'Details updated.' });
        })
        .catch(() => {
          // A refused apply leaves the row where it is, to apply again.
        });
    },
    [apply, notify]
  );

  const onSearch = useCallback(
    (id: string, query: string) => {
      notify({ variant: 'info', message: 'Searching TMDB…' });
      search(id, query).catch(() => {
        // A refused search leaves the row as it was, to search again.
      });
    },
    [search, notify]
  );

  const onChooseSeasonPoster = useCallback(
    (season: number, path: string) => {
      chooseSeasonPoster(season, path).catch(() => {
        // The card shows the refusal: the held poster drawn, to choose again.
      });
    },
    [chooseSeasonPoster]
  );

  const openSettings = useCallback(() => navigate('/settings'), [navigate]);

  const onStart = useCallback(() => {
    if (summary === null) {
      return;
    }
    if (!summary.keySet) {
      openSettings();
      notify({
        variant: 'info',
        message: 'Add your TMDB key here first.',
      });
      return;
    }
    if (!summary.online) {
      return;
    }
    void start({
      scope,
      ...(single === null
        ? {}
        : single.kind === 'movie'
          ? { movieId: single.id }
          : { seriesId: single.id }),
      ...(scope === 'added' && since !== undefined ? { since } : {}),
      ...(scope === 'picked' ? titlePick : {}),
      fields,
    }).catch((error: unknown) => {
      // A refused start leaves the setup where it is, to press again; one
      // refused over another's running Sync says so — the **busy notice**.
      if (error instanceof EnrichmentBusyError) {
        notify({ variant: 'warning', message: 'A sync is already running.' });
      }
    });
  }, [
    summary,
    openSettings,
    notify,
    start,
    scope,
    single,
    since,
    titlePick,
    fields,
  ]);

  const startOnArrival = single !== null && query.start === true;
  const decided = useRef(false);
  useEffect(() => {
    if (!startOnArrival || decided.current) return;
    if (summary === null || attaching) return;
    decided.current = true;
    // Never pressed over the title's own run, nor over a **Let-go line**.
    const press = run === null && letGoLine(waiting) === null;
    // The same route without `start`, written by its one writer.
    navigate(enrichPath({ ...query, start: undefined }), { replace: true });
    if (press) onStart();
  }, [
    startOnArrival,
    summary,
    attaching,
    run,
    waiting,
    query,
    navigate,
    onStart,
  ]);

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading="Sync with TMDB"
        end={
          summary === null ? null : (
            <KeyBadge $connected={summary.keySet}>
              {summary.keySet ? 'TMDB connected' : 'No key yet'}
            </KeyBadge>
          )
        }
        lede="Fetch synopses, artwork, and credits for movies already in your library. Your own ratings and watched marks are never touched."
      />

      {run === null ? (
        summary === null ? null : (
          <EnrichmentSetup
            scope={scope}
            summary={summary}
            title={title}
            titleKind={single?.kind}
            fields={fields}
            onChooseScope={setLibraryScope}
            onToggleField={onToggleField}
            onStart={onStart}
            starting={starting}
            letGo={letGoLine(waiting)}
            pick={titlePick}
            onPick={setTitlePick}
            onRetry={retry}
            onOpenKeySettings={openSettings}
          />
        )
      ) : run.phase === 'review' ? (
        <EnrichmentReview
          run={run}
          finishLabel={finishLabel(single, query.from)}
          onFinish={fromImport ? () => navigate('/') : goBack}
          onAgain={cancel}
          onSkip={onSkip}
          onSkipMany={onSkipMany}
          skippingAll={skippingAll}
          onPick={onPick}
          rowPhase={rowPhase}
          seasonPhase={seasonPhase}
          seasonRefused={seasonRefused}
          onSearch={onSearch}
          onApply={onApply}
          onChooseSeasonPoster={onChooseSeasonPoster}
        />
      ) : (
        <EnrichmentProgress run={run} onStop={cancel} />
      )}
    </>
  );
}
