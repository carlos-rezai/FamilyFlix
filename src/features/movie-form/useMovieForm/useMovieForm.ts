import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { useReadSyncAgain } from '@/App/useSync/useSync';
import { dismissProblem } from '@/api/dismissProblem/dismissProblem';
import { dismissSyncProblems } from '@/api/dismissSyncProblems/dismissSyncProblems';
import { useQueryParamWriter } from '@/hooks/useQueryParamWriter/useQueryParamWriter';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import type {
  BusyPhase,
  EpisodeFormRow,
  FilmFolderRead,
  FolderArt,
  FormKind,
  ImportMode,
  MovieFormFile,
  MovieFormValues,
  SeasonPosterSlot,
} from '@/types';
import {
  addLeaving,
  formJob,
  formLanding,
  KIND_PARAM,
} from '../formJob/formJob';
import {
  loadFormRecord,
  type ResolvingProblem,
} from '../loadFormRecord/loadFormRecord';
import { titleFromFilename } from '../titleFromFilename/titleFromFilename';
import {
  useEpisodeList,
  type EpisodeRefusal,
} from '../useEpisodeList/useEpisodeList';
import { useImportMode } from '../useImportMode/useImportMode';
import { useSeasonPosters } from '../useSeasonPosters/useSeasonPosters';
import { useShowFolderPick } from '../useShowFolderPick/useShowFolderPick';
import { useFilmFolderPick } from '../useFilmFolderPick/useFilmFolderPick';
import {
  createMovie,
  createSeries,
  ProblemGoneError,
  resolveProblem,
  resolveSeriesProblem,
  SaveRefusedError,
  updateMovie,
  updateSeries,
} from '../api/api';
import {
  filmFolderValues,
  folderArtValues,
  folderKeyValues,
  movieAddValues,
  pickedFile,
  pickedSubtitle,
  type PickedKey,
  withFoundVideo,
} from '../formValues/formValues';

/** The most digits a year can have. */
const YEAR_LENGTH = 4;

/**
 * The most characters a series' **Year range** can have — `2019–2023`: two
 * years and the one dash between them.
 */
const YEAR_RANGE_LENGTH = 9;

/**
 * A series' year as typed: digits and one dash, en dash or hyphen, at most
 * nine characters. Anything else is dropped, and so is a second dash.
 */
function yearRange(typed: string): string {
  const kept = typed.replace(/[^\d–-]/g, '');
  const dash = kept.search(/[–-]/);
  const once =
    dash === -1
      ? kept
      : kept.slice(0, dash + 1) + kept.slice(dash + 1).replace(/[–-]/g, '');
  return once.slice(0, YEAR_RANGE_LENGTH);
}

/** An empty form: what the **Add context** opens on. */
const EMPTY: MovieFormValues = {
  title: '',
  year: '',
  director: '',
  cast: '',
  description: '',
  genres: [],
  // **Unrated**, which is a state the form holds rather than the absence of
  // one — and never `0`, which is a score.
  rating: null,
  // An empty **File slot**, and the half of the gate a title cannot satisfy.
  video: null,
  // The other empty slot, and no part of the gate at all: a film with no
  // artwork to hand still belongs in the library.
  poster: null,
  // The **Backdrop**, the poster's word for word.
  backdrop: null,
  // No tracks, which is a complete answer rather than a slot left empty: a film
  // in the family's own language needs none.
  subtitles: [],
};

export interface UseMovieFormResult {
  /**
   * The **Form kind** on screen: `movie` for the Edit job and a film Resolve,
   * `series` for the two series jobs — and on an add, whichever the tabs say.
   */
  kind: FormKind;
  /**
   * Whether the job names a record whose read has not answered yet: the
   * **Form skeleton** is drawn in the form's place until it has.
   */
  loading: boolean;
  /** Whether the **Kind tabs** are drawn: on a plain add, and only there. */
  showKindTabs: boolean;
  /** Switch the kind, writing `?kind=` as a `replace`. */
  setKind: (kind: FormKind) => void;
  /**
   * Whether the `EnrichCheckCard` is drawn: on a plain add of either kind,
   * and only there — **Add and sync**.
   */
  showEnrich: boolean;
  /** Whether _Also fetch metadata and posters from TMDB_ is ticked. */
  enrich: boolean;
  /**
   * Whether the **Import mode** is drawn: on a plain add of either kind in the
   * shell, and only there — never on an edit, a Resolve or in a browser.
   */
  showImportMode: boolean;
  /** The Import mode chosen: Link on every visit, Copy while Link can't be. */
  importMode: ImportMode;
  /** Choose a mode; a press on the disabled Link changes nothing. */
  setImportMode: (mode: ImportMode) => void;
  /**
   * Whether Link can't be chosen: the picked **Show folder**, or the movie's
   * picked video, lies under no **Library folder**.
   */
  linkDisabled: boolean;
  /** Tick the box, or untick it. */
  toggleEnrich: () => void;
  /** What is in the fields right now. */
  values: MovieFormValues;
  setTitle: (title: string) => void;
  setYear: (year: string) => void;
  setDirector: (director: string) => void;
  /** The **Cast** line as typed, commas and all — never the names in it. */
  setCast: (cast: string) => void;
  setDescription: (description: string) => void;
  /** Pick the named genre, or unpick it if it is already picked. */
  toggleGenre: (name: string) => void;
  /** Score the movie, as a percent, or `null` to put it back to **Unrated**. */
  setRating: (rating: number | null) => void;
  /** Put a film the maintainer chose off their own disk into the video slot. */
  pickVideo: (file: File) => void;
  /** Empty the video slot again. */
  removeVideo: () => void;
  /**
   * A film Resolve's found videos, one slot each, when its folder holds two or
   * more — the **Found-file choice** — else none.
   */
  foundVideos: MovieFormFile[];
  /** Put the found video chosen into the video slot. */
  chooseVideo: (video: MovieFormFile) => void;
  /** Put artwork the maintainer chose off their own disk into the poster slot. */
  pickPoster: (file: File) => void;
  /** Empty the poster slot again. */
  removePoster: () => void;
  /** Put artwork chosen off the disk into the backdrop slot. */
  pickBackdrop: (file: File) => void;
  /** Empty the backdrop slot again; a held backdrop goes on save. */
  removeBackdrop: () => void;
  /**
   * The series kind's _Season posters_: one slot per **Season** the episode
   * rows hold, in season order — none outside a series add or edit.
   */
  seasonPosters: SeasonPosterSlot[];
  /** Put artwork chosen off the disk into a season's poster slot. */
  pickSeasonPoster: (season: number, file: File) => void;
  /** Empty a season's poster slot; a held poster goes on save. */
  removeSeasonPoster: (season: number) => void;
  /** Append a row for a track the maintainer chose off their own disk. */
  addSubtitle: (file: File) => void;
  /** Put the row holding `key` into another language. */
  changeSubtitleLanguage: (key: string, language: string) => void;
  /** Take the row holding `key` off the movie. */
  removeSubtitle: (key: string) => void;
  /** The series kind's **Episode file rows**, in the order they landed. */
  episodes: EpisodeFormRow[];
  /** Each row the series' **Save gate** refuses, by its key, with why. */
  episodeRefusals: Readonly<Record<string, EpisodeRefusal>>;
  /** Append a pick of episode videos; the first fills an empty title. */
  addEpisodeFiles: (files: readonly File[]) => void;
  /**
   * Opens the **Folder bridge**'s one-folder dialog for a **Show folder
   * pick** — `null` where there is no bridge, or beside a plain add, and no
   * _＋ Add show folder_ is drawn.
   */
  addShowFolder: (() => void) | null;
  /** The picked **Show folder**, absolute, for its row — or `null`. */
  showFolder: string | null;
  /** The Show folder row's ✕: its rows go, the rows added by hand stay. */
  removeShowFolder: () => void;
  /** The sentence a refused Show folder read is drawn as, or `null`. */
  showFolderRefusal: string | null;
  /** The **Show folder pick**'s read on the **Loader timing**. */
  readingShowFolder: BusyPhase;
  /** The sentence the route refused the last save with, or `null`. */
  saveRefusal: string | null;
  /** How many subtitles the picked Show folder matched to no episode. */
  straySubtitles: number;
  /** The season of the row holding `key`, as typed. */
  setSeason: (key: string, season: string) => void;
  /** The episode number of the row holding `key`, as typed. */
  setNumber: (key: string, number: string) => void;
  /** The episode title of the row holding `key`, held exactly as typed. */
  setEpisodeTitle: (key: string, title: string) => void;
  /** Take the row holding `key` off the series. */
  removeEpisode: (key: string) => void;
  /**
   * Whether each **Episode file row** draws a **Still** slot — a series add
   * or edit, never a Series Resolve.
   */
  episodeStills: boolean;
  /** Put a **Still** chosen off the disk into the row holding `key`. */
  pickEpisodeStill: (key: string, file: File) => void;
  /** Empty the row's still slot; a held still goes on save. */
  removeEpisodeStill: (key: string) => void;
  /** Append a picked track to the row holding `rowKey`, in English. */
  addEpisodeSubtitle: (rowKey: string, file: File) => void;
  /** Put a row's track holding `subtitleKey` into another language. */
  changeEpisodeSubtitleLanguage: (
    rowKey: string,
    subtitleKey: string,
    language: string
  ) => void;
  /** Take the track holding `subtitleKey` off its row. */
  removeEpisodeSubtitle: (rowKey: string, subtitleKey: string) => void;
  /** Whether Save can be pressed — the gate, not a validation message. */
  canSave: boolean;
  /** The write's **Busy phase**, on the **Loader timing**. */
  saving: BusyPhase;
  /**
   * Whether this screen is amending a title — a movie or a series — rather
   * than creating one: what the heading and the Save button are named from,
   * and where a finished save lands.
   */
  editing: boolean;
  /**
   * The **Problem** this screen is resolving, for the accent banner — or
   * `null` outside the **Import context**. What the labels, the save's route
   * and every exit's destination are decided from.
   */
  resolving: ResolvingProblem | null;
  /** Write the title, and leave for the screen it is now visible on. */
  save: () => void;
  /**
   * The back pill: the app's one Back rule, in every context this screen has.
   * Writes nothing, dismisses nothing.
   */
  back: () => void;
  /**
   * The secondary button: Cancel, which is {@link back} — or, in the **Import
   * context**, _Skip this one_: dismiss the problem, then step back.
   */
  cancel: () => void;
}

/**
 * Everything the **Movie form** does: what is typed, what may be typed, whether
 * Save can be pressed, and where the screen goes when it has been.
 *
 * **The gate is a disabled button, never a message.** `title` is `NOT NULL`, so
 * the only invalid state this form can reach is one where Save cannot be
 * pressed — which is a state the prototype's own `disabled` prop already draws,
 * rather than an error surface nothing designed. It lives here, in one place,
 * as one condition per **Form kind**: a title and a film for a movie, a title
 * and a complete episode list for a series — never two conditions in two
 * places — and it is a condition rather than a latch, so either half can be
 * taken back. **The poster is not a third half** of either: `poster_path` is
 * nullable, and a title the maintainer has no artwork for still belongs in the
 * library. Nor is a subtitle — a film with no track at all is a normal row, and
 * one attached to nothing else is still not a row this form can write.
 *
 * **Year is text, and cannot be a non-year.** Non-digits are dropped and the
 * field stops at four characters, so there is nothing to validate and nothing to
 * report — a half-typed `'19'` is a legitimate state of a field being filled in,
 * which is exactly why it is not held as a number.
 *
 * **Every field but the title is optional, so none of them is the gate.** A
 * director, a cast and a synopsis are all things a maintainer may not have to
 * hand, and `title` stays the only `NOT NULL` column this form can fill.
 *
 * **Genre is a set the maintainer orders.** A press adds a name to the end or
 * removes it, so the order held is the order picked rather than the pool's —
 * `genres[0]` is the primary tag the repository has preserved since #3, and
 * this is the first caller in the app that can decide what it is. It is no part
 * of the gate: a film may be saved unfiled, and a filed film with no title is
 * still not a row this form can write.
 *
 * **The rating is held as the percent the picker speaks**, and `null` when the
 * stars have not been touched — never `0`, which is a score. The conversion to
 * the units the column stores happens once, at the wire, so no second rating
 * representation exists between the strip and the row. It is no part of the
 * gate either: an unscored film is a normal row.
 *
 * **The subtitles are a list the maintainer orders**, and the only value here
 * held by key rather than by position: a picked file appends a row in English,
 * the language is changed on the row itself, and a removal leaves every
 * surviving row exactly as it was. The order is the track order — `position` is
 * what `preferredSubtitle` falls back through — so the order they were attached
 * in is the order the family gets.
 *
 * **The destination is here rather than in the component**, because leaving is
 * part of what saving means: the browse home is the one place the maintainer can
 * see that the film is really in the library, and a *correction* is only visible
 * on the detail page it was started from — so which screen a save lands on is
 * decided by which job the screen is doing. A *refused* save is the mirror of
 * both — the form stays put with everything still typed in it, which is the only
 * honest answer available until the snackbar system ships.
 *
 * **The screen has five jobs, and the URL alone says which** — `formJob`
 * reads it once, and `loadFormRecord` makes each job's reads: the add, the
 * **Edit job**, the film **Resolve**, the **Series edit job** and the **Series
 * Resolve**. What follows is each job in turn.
 *
 * **`?movie=<id>` is the whole of the difference between the add and the Edit
 * job.** With one, the record it names is read back into the fields and Save
 * amends it; with none, the fields open empty and Save creates a row. An id that names no movie
 * is not a record to amend, so the screen falls back to adding — which is also
 * the only state in which its Save could do anything at all.
 *
 * **`?problem=<id>` is the film Resolve — the Import context.** The
 * **Problem detail** it names is read into the fields and the **File slots**
 * as **Found files**; Save is _Save & continue_ and posts to the problem's own
 * resolve route, the secondary button is _Skip this one_ and dismisses, and
 * every exit lands on the review. A problem that is gone falls back to adding,
 * as a gone movie does — and so does a _Save & continue_ that finds it gone:
 * the run no longer knows the problem, so there is nothing
 * to resolve, and the form is the ordinary add, empty, with nothing dismissed
 * and nowhere landed. The gate is the same gate: a title and a film, and a
 * found film is a film.
 *
 * **`?movie=<id>&problem=<pid>` is the Import context over the Edit job**:
 * the one kind already in the library, `missing-meta`. The record
 * fills the fields, as any edit's does, and the detail fills nothing — only
 * the banner and the labels are its. _Save & continue_ is the edit's own
 * `PATCH`, then the dismiss, then the review; _Skip this one_ dismisses and
 * lands there too. A problem that is gone leaves the plain edit standing,
 * which is what the URL's other half names.
 *
 * **`?kind=series` is the add's Form kind**, read on a plain add: beside
 * `?movie=` it is ignored, and the kind is `movie`. On a series, Save is one
 * `POST /api/series` carrying every **Episode file row**, and a finished save
 * lands on the Series tab — the kind's own **Fresh home**, the shelf the show
 * has just joined. The rows themselves are `useEpisodeList`'s.
 *
 * **`?series=<id>` is the Series edit job**, the series ⋯ menu's _Edit
 * details_: the series fills the shared fields and the poster, its episodes
 * the rows as **Stored files**, and Save is `PATCH /api/series/:id`, stepping
 * back onto the series page. The kind is `series`, with no tabs to switch it.
 * A series that is gone leaves the series add standing.
 *
 * **`?kind=series&problem=<id>` is the Series Resolve**, an `unplaced` show's
 * _Resolve_: once the problem read back is `unplaced`, the kind is `series`,
 * the fields come from the sheet row, and each found video is an Episode file
 * row under the **Numbering guess**. With `&series=<id>` beside them the show
 * joins that held series — its fields fill the form, and the pairs it holds
 * are taken. _Save & continue_ posts to the problem's resolve route, and every
 * exit lands on the review, as the film Resolve's does. Beside any other kind
 * of problem the ask is ignored.
 *
 * **While a job's record is read, `loading` is true** (log 69): every job but
 * the plain add names a record, and until its read answers the screen draws
 * the **Form skeleton**, with no save and nothing to type into, at once and
 * with no Loader timing, since it is a read rather than an action. A record
 * that is gone ends `loading` on the add. `readingShowFolder` passes on the
 * **Show folder pick**'s `reading`.
 *
 * ---
 *
 * **Why this file has no `useMovieForm.test.ts`**, asked and settled in the
 * #109 refactor round rather than left unexamined. It is the largest unit in
 * `src/` without a test of its own, which is a fair thing to notice and the
 * wrong thing to fix here.
 *
 * Everything this hook returns is a thing a maintainer *presses*, and
 * `MovieForm.test.tsx` presses all of it: 266 tests over 62 blocks covering
 * every field and its save, the **Save gate** at each slot that could move it,
 * the rating picker, the three kinds of file, every job the screen does, both
 * **Form kinds** and the switch between them, the **Stored file** passthrough,
 * and a refused save leaving the form as it was — and `MovieForm.seriesEdit`
 * and `MovieForm.seriesResolve` press the two series jobs. There is no member
 * of {@link UseMovieFormResult} those do not reach. The series half's list
 * rules — the order rows land in, their numbers and the gate they make — are
 * `useEpisodeList`'s own suite's, because that hook is a unit of its own, and
 * its Season posters' slots are `useSeasonPosters`' for the same reason. So
 * are the **Import mode**'s availabilities and reads, `useImportMode`'s, and
 * the **Show folder pick**'s dialog, read and refusals, `useShowFolderPick`'s.
 *
 * The testable halves of the five jobs have left for units of their own:
 * `formJob`, which reads the URL into a job and its Landing, and
 * `loadFormRecord`, which makes the job's reads and answers what the form
 * opens on. Each has its suite. What stays here is the state and the writes.
 *
 * A test file here would have to drive the hook through `renderHook` and assert
 * on the record it returns — which is asserting the shape of the seam between
 * this file and one component, rather than anything the family or the
 * maintainer can observe. That is the coupled kind of test: it would break on a
 * rename that changed no behaviour, and it would not have caught anything the
 * component's tests do not already catch.
 *
 * The line to watch is not the length. **If a second component ever calls this
 * hook**, its behaviour stops being fully observable through `MovieForm` and it
 * has earned a test file of its own — and so it would if a branch appeared here
 * that no press can reach.
 */
export function useMovieForm(): UseMovieFormResult {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState<MovieFormValues>(EMPTY);
  const { phase: saving, run } = useDelayedBusy();
  const [saveRefusal, setSaveRefusal] = useState<string | null>(null);
  const episodeList = useEpisodeList();
  const { episodes, episodesComplete, holdEpisodes } = episodeList;
  const addFiles = episodeList.addEpisodeFiles;

  /** The movie this screen is amending, once its record has been read back. */
  const [editing, setEditing] = useState<string | null>(null);

  /** The series this screen is amending, once its detail has been read. */
  const [editingSeries, setEditingSeries] = useState<string | null>(null);

  /** The problem this screen is resolving, once its detail has been read. */
  const [resolving, setResolving] = useState<
    (ResolvingProblem & { id: string }) | null
  >(null);

  /** The film Resolve's found videos, for the **Found-file choice**. */
  const [foundVideos, setFoundVideos] = useState<MovieFormFile[]>([]);

  // The series' Season posters, one slot per season the rows hold. A Series
  // Resolve's save has no Season poster to send, so it draws none.
  const {
    slots: seasonPosters,
    pick: pickSeasonPoster,
    remove: removeSeasonPoster,
    hold: holdSeasonPosters,
    prefillFolderArt: prefillSeasonPosters,
  } = useSeasonPosters(episodes, resolving === null);

  // The URL, read once: which of the five jobs this screen is doing.
  const search = searchParams.toString();
  const job = useMemo(() => formJob(new URLSearchParams(search)), [search]);

  const plainAdd = job.kind === 'add';

  // The job whose record read has answered, found or gone: until it is this
  // one, a job naming a record draws the **Form skeleton**. A plain add names
  // none, and never waits.
  const [answered, setAnswered] = useState<typeof job | null>(null);
  const loading = !plainAdd && answered !== job;

  // The kind is the URL's, on a plain add alone: beside a context there is
  // nothing to switch. A series edit is the series kind, with no tabs to
  // switch it.
  const showKindTabs = plainAdd;

  // **Add and sync**: drawn and read on a plain add of either kind, off on
  // every mount, kept across a switch of Form kind.
  const showEnrich = plainAdd;
  const [enrich, setEnrich] = useState(false);
  const toggleEnrich = useCallback(() => setEnrich((ticked) => !ticked), []);

  // The **Series Resolve**: an `unplaced` show's _Resolve_, and the held
  // series it joins. The kind is the series' once the problem read back is
  // `unplaced`: beside any other problem the ask is ignored.
  const askingSeries = job.kind === 'resolve' && job.asksSeries;
  const [unplaced, setUnplaced] = useState(false);
  const resolvingSeries = askingSeries && unplaced;
  const kind: FormKind =
    job.kind === 'seriesEdit' ||
    resolvingSeries ||
    (job.kind === 'add' && job.formKind === 'series')
      ? 'series'
      : 'movie';
  // The **Import mode** and its two availabilities, `useImportMode`'s: Link
  // on every visit, each kind answering for its own files.
  const {
    showImportMode,
    importMode,
    setImportMode,
    linkDisabled,
    videoPath,
    videoUnderFolder,
    readVideo,
    forgetVideo,
    setShowLink,
  } = useImportMode({ kind, plainAdd, resolve: job.kind === 'resolve' });
  const setParam = useQueryParamWriter();
  const setKind = useCallback(
    (next: FormKind) => setParam(KIND_PARAM, next, 'movie'),
    [setParam]
  );

  // The app's one **Back rule**, with this screen's own **Landing** behind it
  // for the deep-linked case. Built from the URL on the first render, before
  // either read above has answered — see {@link formLanding}.
  const goBack = useGoBack(formLanding(job));

  // A Resolve from the **Last sync**'s review goes over the sync's routes, and
  // leaves with both runs read again, so its row is gone as the review draws.
  const review = job.kind === 'resolve' ? job.review : undefined;
  const readSyncAgain = useReadSyncAgain();
  const leaveToReview = useCallback(async (): Promise<() => void> => {
    if (review === undefined) {
      return goBack;
    }
    const draw = await readSyncAgain();
    return () => {
      draw();
      goBack();
    };
  }, [review, readSyncAgain, goBack]);

  /**
   * A **Problem** a later sync no longer raises is not on the review to settle:
   * the form leaves for it, as a save does. Any other refusal goes on.
   */
  const leaveIfGone = useCallback(
    (error: unknown): Promise<() => void> =>
      error instanceof ProblemGoneError && review !== undefined
        ? leaveToReview()
        : Promise.reject(error),
    [review, leaveToReview]
  );

  /** **Dismiss** on the review it is on; one that failed leaves the row listed. */
  const dismissResolved = useCallback(
    (id: string): Promise<void> =>
      (review === undefined
        ? dismissProblem(id)
        : dismissSyncProblems([id])
      ).catch(() => undefined),
    [review]
  );

  // Read once per job, the way `useGenrePool` reads once per mount: the
  // record is what fills the fields, and asking again would overwrite
  // whatever the maintainer had typed since. A record that is gone or could
  // not be read leaves the add standing; a read that lands after the job
  // changed puts nothing back.
  useEffect(() => {
    setEditing(null);
    setEditingSeries(null);
    setResolving(null);
    setUnplaced(false);

    let current = true;

    const settle = () => {
      if (current) {
        setAnswered(job);
      }
    };

    void loadFormRecord(job).then((record) => {
      settle();
      if (!current || record === null) {
        return;
      }
      if (record.values !== null) {
        setValues(record.values);
      }
      if (record.episodes !== null) {
        holdEpisodes(record.episodes.rows, record.episodes.taken);
      }
      setFoundVideos(record.foundVideos);
      holdSeasonPosters(record.seasonPosters);
      setEditing(record.editing);
      setEditingSeries(record.editingSeries);
      setResolving(record.resolving);
      setUnplaced(record.unplaced);
    }, settle);

    return () => {
      current = false;
    };
  }, [job, holdEpisodes, holdSeasonPosters]);

  const setTitle = useCallback((title: string) => {
    setValues((current) => ({ ...current, title }));
  }, []);

  // The one field whose rule follows the kind: a movie's year is four digits,
  // a series' a **Year range**. A switch leaves what is held as it is — the
  // record is one, and only what is typed next is read by the other rule.
  const setYear = useCallback(
    (year: string) => {
      setValues((current) => ({
        ...current,
        year:
          kind === 'series'
            ? yearRange(year)
            : year.replace(/\D/g, '').slice(0, YEAR_LENGTH),
      }));
    },
    [kind]
  );

  // Held exactly as typed, all three. Only `year` is filtered on its way in,
  // because only `year` is a field that cannot hold a non-value — and the cast
  // in particular must keep the comma just pressed, or the field would delete
  // the separator while the next name is being typed.
  const setDirector = useCallback((director: string) => {
    setValues((current) => ({ ...current, director }));
  }, []);

  const setCast = useCallback((cast: string) => {
    setValues((current) => ({ ...current, cast }));
  }, []);

  const setDescription = useCallback((description: string) => {
    setValues((current) => ({ ...current, description }));
  }, []);

  const setRating = useCallback((rating: number | null) => {
    setValues((current) => ({ ...current, rating }));
  }, []);

  // The movie add's **Film folder read**, `useFilmFolderPick`'s: the picked
  // video's art and tracks, by `filmFolderValues`'s rule.
  const prefillFilmFolder = useCallback(
    (read: FilmFolderRead, picked: FilmFolderRead | null) => {
      setValues((current) => filmFolderValues(current, read, picked));
    },
    []
  );
  const { readFilm, forgetFilm } = useFilmFolderPick({
    plainAdd,
    prefillFilmFolder,
  });

  // A browser hands over a name and bytes and never a path, so the `File` is
  // the whole of what there is to hold — and its own name is what the slot
  // shows, because it is the only way to tell the right film from the one
  // beside it in the folder.
  //
  // **The title prefill**: a video picked into an empty title fills it with
  // its **Title guess** — a prefill, never a write, so a typed title stays.
  //
  // On a shell add the picked video is read by `useImportMode`, whose answer
  // says whether Link is available, and its folder by `useFilmFolderPick`.
  const pickVideo = useCallback(
    (file: File) => {
      setValues((current) => ({
        ...current,
        title:
          current.title.trim() === ''
            ? titleFromFilename(file.name)
            : current.title,
        video: pickedFile(file),
      }));
      readVideo(file);
      readFilm(file);
    },
    [readVideo, readFilm]
  );

  const removeVideo = useCallback(() => {
    forgetVideo();
    forgetFilm();
    setValues((current) => ({ ...current, video: null }));
  }, [forgetVideo, forgetFilm]);

  const chooseVideo = useCallback((video: MovieFormFile) => {
    setValues((current) => ({ ...current, video }));
  }, []);

  // The same two lines for the second slot, because a slot is a slot — what
  // differs between them is what the *route* does with the bytes, and neither
  // this hook nor the card it draws needs to know that.
  const pickPoster = useCallback((file: File) => {
    setValues((current) => ({
      ...current,
      poster: pickedFile(file),
    }));
  }, []);

  const removePoster = useCallback(() => {
    setValues((current) => ({ ...current, poster: null }));
  }, []);

  const pickBackdrop = useCallback((file: File) => {
    setValues((current) => ({ ...current, backdrop: pickedFile(file) }));
  }, []);

  const removeBackdrop = useCallback(() => {
    setValues((current) => ({ ...current, backdrop: null }));
  }, []);

  // The rows are held by a key of the form's own, handed out here and never
  // reused. Two files can share a name, a name can be picked again after the
  // wrong row was removed, and there is no subtitle id until the save lands —
  // so a counter is the only thing on this screen that is reliably unique.
  const nextKey = useRef(0);

  const addSubtitle = useCallback((file: File) => {
    nextKey.current += 1;
    const key = `subtitle-${nextKey.current}`;
    setValues((current) => ({
      ...current,
      subtitles: [...current.subtitles, pickedSubtitle(key, file)],
    }));
  }, []);

  const changeSubtitleLanguage = useCallback(
    (key: string, language: string) => {
      setValues((current) => ({
        ...current,
        subtitles: current.subtitles.map((subtitle) =>
          subtitle.key === key ? { ...subtitle, language } : subtitle
        ),
      }));
    },
    []
  );

  const removeSubtitle = useCallback((key: string) => {
    setValues((current) => ({
      ...current,
      subtitles: current.subtitles.filter((subtitle) => subtitle.key !== key),
    }));
  }, []);

  // The **Show folder pick**, `useShowFolderPick`'s: the title and year are
  // `folderKeyValues`'s rule, the Poster and Backdrop `folderArtValues`'s,
  // the Season posters `useSeasonPosters`'.
  // Its Library folder says whether Link can be.
  const prefillFolderKey = useCallback(
    (key: PickedKey, picked: PickedKey | null) => {
      setValues((current) => folderKeyValues(current, key, picked));
    },
    []
  );
  const prefillFolderArt = useCallback(
    (art: FolderArt, picked: FolderArt | null) => {
      setValues((current) => folderArtValues(current, art, picked));
      prefillSeasonPosters(art, picked);
    },
    [prefillSeasonPosters]
  );
  const showFolderPick = useShowFolderPick({
    plainAdd,
    holdShowFolder: episodeList.holdShowFolder,
    removeShowFolder: episodeList.removeShowFolder,
    prefillFolderKey,
    prefillFolderArt,
    setShowLink,
  });

  const addEpisodeFiles = useCallback(
    (files: readonly File[]) => {
      // The **Title guess** off the first file picked, into an empty title
      // only — the video slot's prefill, at the series' list.
      const first = files[0];
      if (first !== undefined) {
        setValues((current) =>
          current.title.trim() === ''
            ? { ...current, title: titleFromFilename(first.name) }
            : current
        );
      }
      addFiles(files);
    },
    [addFiles]
  );

  const toggleGenre = useCallback((name: string) => {
    setValues((current) => ({
      ...current,
      genres: current.genres.includes(name)
        ? current.genres.filter((genre) => genre !== name)
        : [...current.genres, name],
    }));
  }, []);

  // The **Save gate**, per kind: a title, and then a film for a movie or a
  // complete episode list for a series. The movie's video is still held while
  // Series is on screen — it is simply not the series kind's gate.
  const canSave =
    values.title.trim() !== '' &&
    (kind === 'series' ? episodesComplete : values.video !== null) &&
    saving === 'idle';

  const save = useCallback(() => {
    if (!canSave) {
      return;
    }

    setSaveRefusal(null);

    // The job as its reads left it: a record that turned out to be gone — a
    // movie, a series or a problem — leaves the add standing, and the add is
    // what saves.
    const standing =
      resolving !== null
        ? ({ kind: 'resolve', problem: resolving.id } as const)
        : editing !== null
          ? ({ kind: 'edit', movie: editing } as const)
          : editingSeries !== null
            ? ({ kind: 'seriesEdit', series: editingSeries } as const)
            : ({ kind: 'add' } as const);

    // The write answers with its leaving, which waits on `run`: a save whose
    // loader was drawn leaves only once the hold is out.
    const write = (): Promise<() => void> => {
      switch (standing.kind) {
        case 'resolve': {
          const problemId = standing.problem;
          if (kind === 'series') {
            // The **Series Resolve**: the problem's own resolve route, every
            // row as its found path, then the step back onto the review.
            return resolveSeriesProblem(
              problemId,
              values,
              episodes,
              review
            ).then(leaveToReview, leaveIfGone);
          }
          if (editing === null) {
            // _Save & continue_ is the resolve route's, and the route
            // dismisses the problem on its own `201` — nothing here does. The
            // review is where the save lands, one row shorter, and it lands
            // there by *stepping*: the review is the entry the form was
            // opened from, and the row it fixed is gone from the list anyway,
            // because the list is the **Current run**'s state rather than the
            // entry's.
            // A shell pick under a **Library folder** travels as its path, a
            // **Found file**, which the run's own Import mode places; any
            // other pick travels as bytes, to be copied.
            return resolveProblem(
              problemId,
              videoUnderFolder ? withFoundVideo(values, videoPath) : values,
              review
            ).then(leaveToReview, leaveIfGone);
          }
          // Over the **Edit job** it is the edit's own `PATCH` instead — the
          // film is in the library already, and a resolve would put it there
          // twice — and then the dismiss, in that order: a row leaves the list
          // only once the amendment is in. A dismiss that failed still lands on
          // the review, as _Skip this one_'s does — the row is still listed,
          // which is the honest picture.
          return updateMovie(editing, values)
            .then(() => dismissResolved(problemId))
            .then(leaveToReview);
        }
        case 'seriesEdit':
          // The series page is the entry the edit was opened from, so a step
          // lands there; the deep link reaches it through the Landing.
          return updateSeries(
            standing.series,
            values,
            episodes,
            seasonPosters
          ).then(() => goBack);
        case 'edit':
          // A correction is only visible on the film's page — which is the
          // entry the form was opened from, so a *step* is what lands there.
          // The push this used to be left a second copy of that page behind,
          // and the next Back walked into the form the correction had just
          // been finished in. The **Landing** is the same URL, for the
          // deep-linked edit that has no such entry to step onto.
          return updateMovie(standing.movie, values).then(() => goBack);
        case 'add': {
          // Where a finished add goes is `addLeaving`'s: the kind's **Fresh
          // home**, or with **Add and sync** the title's page in the form's
          // place and then the flow over it.
          const created =
            kind === 'series'
              ? createSeries(values, episodes, seasonPosters, importMode)
              : createMovie(
                  movieAddValues(values, importMode, videoPath),
                  importMode
                );
          return created.then(({ id }) => () => {
            const { replace, push } = addLeaving(
              kind,
              id,
              showEnrich && enrich
            );
            if (replace !== null) navigate(replace, { replace: true });
            navigate(push);
          });
        }
      }
    };

    // The form is still on screen with everything typed still in it, and Save
    // is offered again. Nothing else is said, but for a save the route refused
    // in a sentence of its own, which is drawn. The one exception is a
    // problem gone from the import's review: nothing is left to resolve, so the form
    // falls back to the plain add — and empty, because a found file is a path
    // under the run's root, which the plain add can never send.
    run(write)
      .then((leave) => leave())
      .catch((error: unknown) => {
        if (error instanceof SaveRefusedError) {
          setSaveRefusal(error.sentence);
        }
        if (error instanceof ProblemGoneError) {
          setResolving(null);
          setValues(EMPTY);
        }
      });
  }, [
    canSave,
    run,
    kind,
    values,
    episodes,
    seasonPosters,
    showEnrich,
    enrich,
    importMode,
    videoPath,
    videoUnderFolder,
    navigate,
    goBack,
    review,
    leaveToReview,
    leaveIfGone,
    dismissResolved,
    editing,
    editingSeries,
    resolving,
  ]);

  // _Skip this one_ is the review row's own Skip, from the form: dismiss, then
  // the step back onto the review. A dismiss that failed still lands there —
  // the row is still listed, which is the honest picture — and there is
  // nothing yet to say it with.
  const cancel = useCallback(() => {
    if (resolving === null) {
      goBack();
      return;
    }
    void dismissResolved(resolving.id)
      .then(leaveToReview)
      .then((leave) => leave());
  }, [resolving, goBack, dismissResolved, leaveToReview]);

  return {
    loading,
    kind,
    showKindTabs,
    setKind,
    showEnrich,
    enrich,
    toggleEnrich,
    showImportMode,
    importMode,
    setImportMode,
    linkDisabled,
    values,
    setTitle,
    setYear,
    setDirector,
    setCast,
    setDescription,
    toggleGenre,
    setRating,
    pickVideo,
    removeVideo,
    foundVideos,
    chooseVideo,
    pickPoster,
    removePoster,
    pickBackdrop,
    removeBackdrop,
    seasonPosters,
    pickSeasonPoster,
    removeSeasonPoster,
    addSubtitle,
    changeSubtitleLanguage,
    removeSubtitle,
    episodes,
    episodeRefusals: episodeList.refusals,
    addEpisodeFiles,
    addShowFolder: showFolderPick.addShowFolder,
    showFolder: showFolderPick.showFolder,
    removeShowFolder: showFolderPick.removeShowFolder,
    showFolderRefusal: showFolderPick.refusal,
    readingShowFolder: showFolderPick.reading,
    saveRefusal,
    straySubtitles: showFolderPick.straySubtitles,
    setSeason: episodeList.setSeason,
    setNumber: episodeList.setNumber,
    setEpisodeTitle: episodeList.setEpisodeTitle,
    removeEpisode: episodeList.removeEpisode,
    // A Series Resolve's save has no Still to send, so it draws none.
    episodeStills: resolving === null,
    pickEpisodeStill: episodeList.pickEpisodeStill,
    removeEpisodeStill: episodeList.removeEpisodeStill,
    addEpisodeSubtitle: episodeList.addEpisodeSubtitle,
    changeEpisodeSubtitleLanguage: episodeList.changeEpisodeSubtitleLanguage,
    removeEpisodeSubtitle: episodeList.removeEpisodeSubtitle,
    canSave,
    saving,
    editing: editing !== null || editingSeries !== null,
    resolving:
      resolving === null
        ? null
        : { title: resolving.title, alsoMatched: resolving.alsoMatched },
    save,
    // Back never writes and never dismisses: a maintainer stepping back from a
    // half-fixed row finds it still in the list. The **Import context** is no
    // exception to the app's one Back rule — _Resolve_ is a link from the
    // review, so the entry behind the form *is* the list, and a step reaches it
    // without leaving a second copy for Import's own Back to walk into. The
    // deep link, which has no such entry, reaches the same place through the
    // **Landing**.
    back: goBack,
    cancel,
  };
}
