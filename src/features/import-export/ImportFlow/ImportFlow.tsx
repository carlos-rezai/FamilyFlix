import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';

import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { PageHeader } from '@/components';
import { enrichPath } from '@/utils';
import type { SheetChoices } from '@/types';
import { ImportProgress } from '../ImportProgress/ImportProgress';
import { ImportReview } from '../ImportReview/ImportReview';
import { useImportRun } from '../useImportRun/useImportRun';

/**
 * The header's words, by what the run reads: a sheet, or the Library folders.
 */
const WORDING = {
  sheet: {
    heading: 'Import library',
    lede: 'Bulk-migrate your spreadsheet and movie folders in one pass.',
  },
  folders: {
    heading: 'Scan library folders',
    lede: 'Finding new movies and series in your library folders.',
  },
} as const;

/**
 * The **Import flow** organism, from `feat.ImportFlow.dc.html`: the header row
 * — the back pill to Settings, the heading and the lede — and one of two steps
 * under it, driven by the **Run hook**.
 *
 * A run scanning or importing is the **Running step**; a run in review is the
 * **Review step**, reached by the hook's own polling and never by a snapshot
 * handed in. With no run, and until the hook's read on arrival answers,
 * nothing is under the header: since 94 (issue #924) an import is set up and
 * started from `library-sync`'s `ImportSetup`, and this screen has no caller.
 *
 * Back is the app's one **Back rule** — a **History step**, with Settings as
 * the **Landing** for an Import nothing opened, because the hub is the one
 * route into this screen. Finish is not: it pushes `/`, the **Fresh home**
 * where the films the run just added are on their shelves, at the top and
 * unfiltered, which is the one thing a step back could never be. In review,
 * _Skip_ goes through the hook, which takes the row off the snapshot once the
 * route has answered, and _Resolve_ is the row's own link to the form.
 *
 * _Finish_ reads `enrich` off the run, and on a run carrying it
 * **replaces** `/import` with `/enrich?added=<startedAt>`: setup with _Just
 * what was added_ chosen, nothing started, and Back from there stepping to
 * Settings.
 */
/** Finish on a run carrying `enrich`: it hands on to the Sync, not home. */
const FINISH_TO_SYNC = 'Continue to TMDB sync';

/** Finish on any other run: the **Fresh home**. */
const FINISH_TO_LIBRARY = 'Finish and go to library';

export function ImportFlow() {
  const navigate = useNavigate();
  const {
    run,
    attaching,
    cancel,
    skip,
    skipMany,
    skippingAll,
    importManyAsGuessed,
    importingAll,
    apply,
    pick,
    importAsGuessed,
    takeOut,
    rowPhase,
  } = useImportRun();

  // Leaving is a step, not a push at Settings: the hub's own Back then steps
  // onto the screen the gear was pressed from, rather than onto the duplicate
  // `/settings` entry a push left behind. A Back mid-run cancels nothing — the
  // run is the server's, and the next visit re-attaches to it.
  const goBack = useGoBack('/settings');
  // `run.source` chooses the header's words and nothing else.
  const wording = WORDING[run?.source ?? 'sheet'];

  const onCancel = useCallback(() => {
    void cancel().catch(() => {
      // A cancel that did not land leaves the run where it is, still polled;
      // the button is still there to press again.
    });
  }, [cancel]);

  // _Finish_ ends the run as well as the screen: a run left in review would
  // stay the **Current run**, and the next visit to `/import` — from either
  // entry — would re-attach to it (#327). A run in review has nothing left to
  // roll back, so the cancel only lets it go. Not awaited: the navigation is
  // not held on it, and a let-go that fails leaves the run where it was.
  const onFinish = useCallback(
    (enrichNext: boolean, startedAt: string) => {
      onCancel();
      if (enrichNext) {
        navigate(enrichPath({ added: startedAt }), { replace: true });
      } else {
        navigate('/');
      }
    },
    [onCancel, navigate]
  );

  const onSkip = useCallback(
    (id: string) => {
      void skip(id).catch(() => {
        // A skip that did not land leaves the row where it is, and the button
        // is still there to press again.
      });
    },
    [skip]
  );

  const onSkipMany = useCallback(
    (ids: string[]) => {
      void skipMany(ids).catch(() => {
        // A bulk dismiss that did not land leaves every row where it is, and
        // the button is still there to press again.
      });
    },
    [skipMany]
  );

  const onImportManyAsGuessed = useCallback(
    (ids: string[]) => {
      void importManyAsGuessed(ids).catch(() => {
        // A bulk import that did not land leaves every row where it is, and
        // the button is still there to press again.
      });
    },
    [importManyAsGuessed]
  );

  const onApply = useCallback(
    (id: string, choices: SheetChoices) => {
      void apply(id, choices).catch(() => {
        // An apply that did not land leaves the row where it is, its choices
        // still there to apply again.
      });
    },
    [apply]
  );

  const onPick = useCallback(
    (id: string, folder: string) => {
      void pick(id, folder).catch(() => {
        // A pick that did not land leaves the row where it is, its folders
        // still there to press again.
      });
    },
    [pick]
  );

  const onImportAs = useCallback(
    (id: string) => {
      void importAsGuessed(id).catch(() => {
        // An import that did not land leaves the row where it is, to press
        // again or settle another way.
      });
    },
    [importAsGuessed]
  );

  const onTakeOut = useCallback(
    (id: string) => {
      void takeOut(id).catch(() => {
        // A take-out that did not land leaves the row where it is, to press
        // again or skip.
      });
    },
    [takeOut]
  );

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading={wording.heading}
        lede={wording.lede}
      />

      {attaching || run === null ? null : run.phase === 'review' ? (
        <ImportReview
          run={run}
          onSkip={onSkip}
          onApply={onApply}
          onPick={onPick}
          onImportAs={onImportAs}
          onTakeOut={onTakeOut}
          rowPhase={rowPhase}
          onSkipMany={onSkipMany}
          onImportManyAsGuessed={onImportManyAsGuessed}
          skippingAll={skippingAll}
          importingAll={importingAll}
          finishLabel={run.enrich ? FINISH_TO_SYNC : FINISH_TO_LIBRARY}
          onFinish={() => onFinish(run.enrich, run.startedAt)}
        />
      ) : (
        <ImportProgress run={run} onCancel={onCancel} />
      )}
    </>
  );
}
