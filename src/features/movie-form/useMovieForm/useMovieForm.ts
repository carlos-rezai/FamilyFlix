import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { useReadSyncAgain } from '@/App/useSync/useSync';
import { dismissSyncProblems } from '@/api/dismissSyncProblems/dismissSyncProblems';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { useDelayedBusy } from '@/hooks/useDelayedBusy/useDelayedBusy';
import type {
  BusyPhase,
  EpisodeFormRow,
  FormKind,
  MovieFormValues,
  MovieFormVideo,
  SeasonPosterSlot,
} from '@/types';
import { formJob, formLanding } from '../formJob/formJob';
import {
  loadFormRecord,
  type ResolvingProblem,
} from '../loadFormRecord/loadFormRecord';
import { nextRowKey } from '../nextRowKey/nextRowKey';
import { titleFromFilename } from '../titleFromFilename/titleFromFilename';
import {
  useEpisodeList,
  type EpisodeRefusal,
} from '../useEpisodeList/useEpisodeList';
import { useEpisodesUnderFolder } from '../useEpisodesUnderFolder/useEpisodesUnderFolder';
import { useFormMemory } from '../useFormMemory/useFormMemory';
import { useSeasonPosters } from '../useSeasonPosters/useSeasonPosters';
import { useVideoUnderFolder } from '../useVideoUnderFolder/useVideoUnderFolder';
import {
  ProblemGoneError,
  resolveProblem,
  resolveSeriesProblem,
  SaveRefusedError,
  updateMovie,
  updateSeries,
} from '../api/api';
import {
  foundFile,
  pickedFile,
  pickedSubtitle,
} from '../formValues/formValues';

/** Settings, its path field focused. */
const LINK_A_FOLDER = '/settings?add=folder';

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

/** An empty form: what is held until the job's record lands. */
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
   * `series` for the two series jobs.
   */
  kind: FormKind;
  /**
   * Whether the job's record is not here: its read has not answered yet, or
   * it is gone and the form is leaving. The **Form skeleton** is drawn in the
   * form's place meanwhile.
   */
  loading: boolean;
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
  /**
   * Whether a video can be picked at all: only the shell reads the path of a
   * picked file, so a browser shows what the title holds.
   */
  videoPicks: boolean;
  /**
   * Take a film chosen off the disk into the video slot, by its path, when it
   * lies under a **Library folder**; any other is refused.
   */
  pickVideo: (file: File) => void;
  /** The last video picked was refused; the slot is as it was before it. */
  videoRefused: boolean;
  /** Empty the video slot again. */
  removeVideo: () => void;
  /**
   * A film Resolve's found videos, one slot each, when its folder holds two or
   * more — the **Found-file choice** — else none.
   */
  foundVideos: MovieFormVideo[];
  /** Put the found video chosen into the video slot. */
  chooseVideo: (video: MovieFormVideo) => void;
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
   * rows hold, in season order — none outside a series edit.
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
  /**
   * Append those of a pick of episode videos that lie under a **Library
   * folder**; the first of them fills an empty title.
   */
  addEpisodeFiles: (files: readonly File[]) => void;
  /** The last pick held an episode video that was refused. */
  episodeRefused: boolean;
  /**
   * A refusal's _Link a folder in Settings_: a way there and Back, which finds
   * the form as it was left.
   */
  openSettings: () => void;
  /** The sentence the route refused the last save with, or `null`. */
  saveRefusal: string | null;
  /** The season of the row holding `key`, as typed. */
  setSeason: (key: string, season: string) => void;
  /** The episode number of the row holding `key`, as typed. */
  setNumber: (key: string, number: string) => void;
  /** The episode title of the row holding `key`, held exactly as typed. */
  setEpisodeTitle: (key: string, title: string) => void;
  /** Take the row holding `key` off the series. */
  removeEpisode: (key: string) => void;
  /**
   * Whether each **Episode file row** draws a **Still** slot — a series
   * edit, never a Series Resolve.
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
   * Whether this screen is amending a title the library holds, a movie or a
   * series, rather than writing a Resolve's: what the heading is named from.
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
 * part of what saving means: a *correction* is only visible on the detail page
 * it was started from, and a *Resolve* leaves the rest of its list to settle, so
 * which screen a save lands on is decided by which job the screen is doing. A *refused* save is the mirror of
 * both — the form stays put with everything still typed in it, which is the only
 * honest answer available until the snackbar system ships.
 *
 * **The screen has four jobs, and the URL alone says which**: `formJob` reads
 * it once, and `loadFormRecord` makes each job's reads: the **Edit job**, the
 * **Series edit job**, the film **Resolve** and the **Series Resolve**. What
 * follows is each job in turn. A record that is gone, and a URL that names no
 * job, step to the job's **Landing** by themselves: there is nothing here to
 * write.
 *
 * **`?movie=<id>` is the Edit job.** The record it names is read back into the
 * fields and Save amends it, stepping back onto the film's page.
 *
 * **`?problem=<id>` is the film Resolve — the Import context.** The
 * **Problem detail** it names is read into the fields and the **File slots**
 * as **Found files**; Save is _Save & continue_ and posts to the problem's own
 * resolve route, the secondary button is _Skip this one_ and dismisses, and
 * every exit lands on the review, a _Save & continue_ that finds the problem
 * gone included. The gate is the same gate: a title and a film, and a found
 * film is a film.
 *
 * **`?movie=<id>&problem=<pid>` is the Import context over the Edit job**:
 * the one kind already in the library, `missing-meta`. The record
 * fills the fields, as any edit's does, and the detail fills nothing — only
 * the banner and the labels are its. _Save & continue_ is the edit's own
 * `PATCH`, then the dismiss, then the review; _Skip this one_ dismisses and
 * lands there too. A problem that is gone leaves the plain edit standing,
 * which is what the URL's other half names.
 *
 * **`?series=<id>` is the Series edit job**, the series ⋯ menu's _Edit
 * details_: the series fills the shared fields and the poster, its episodes
 * the rows as **Stored files**, and Save is `PATCH /api/series/:id`, stepping
 * back onto the series page.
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
 * **While a job's record is read, `loading` is true** (log 69): until its read
 * answers the screen draws the **Form skeleton**, with no save and nothing to
 * type into, at once and with no Loader timing, since it is a read rather than
 * an action.
 *
 * **What is unsaved outlives a trip to Settings**: everything typed and picked
 * is kept in the **Form memory** as it changes, and a form come back to fills
 * itself from there rather than from its record. The record is read all the
 * same, for what the form is not the author of, and so that a **Problem** gone
 * meanwhile still leaves for the review. A save, a cancel, _Skip this one_ and
 * Back out of the form forget it.
 *
 * ---
 *
 * **Why this file has no `useMovieForm.test.ts`**, asked and settled in the
 * #109 refactor round rather than left unexamined. It is the largest unit in
 * `src/` without a test of its own, which is a fair thing to notice and the
 * wrong thing to fix here.
 *
 * Everything this hook returns is a thing a maintainer *presses*, and
 * `MovieForm.test.tsx` presses all of it, covering
 * every field and its save, the **Save gate** at each slot that could move it,
 * the rating picker, the three kinds of file, every job the screen does, both
 * **Form kinds**, the **Stored file** passthrough,
 * and a refused save leaving the form as it was — and `MovieForm.seriesEdit`
 * and `MovieForm.seriesResolve` press the two series jobs. There is no member
 * of {@link UseMovieFormResult} those do not reach. The series half's list
 * rules — the order rows land in, their numbers and the gate they make — are
 * `useEpisodeList`'s own suite's, because that hook is a unit of its own, and
 * its Season posters' slots are `useSeasonPosters`' for the same reason. So
 * is whether a picked video can be linked, `useVideoUnderFolder`'s and, for a
 * show's, `useEpisodesUnderFolder`'s.
 *
 * The testable halves of the four jobs have left for units of their own:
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
  const [searchParams] = useSearchParams();
  const [values, setValues] = useState<MovieFormValues>(EMPTY);
  const navigate = useNavigate();
  const { held, keep, forget } = useFormMemory();
  const { phase: saving, run } = useDelayedBusy();
  const [saveRefusal, setSaveRefusal] = useState<string | null>(null);
  const episodeList = useEpisodeList();
  const { episodes, episodesComplete, holdEpisodes } = episodeList;
  const addFound = episodeList.addEpisodeFiles;
  const dropEpisode = episodeList.removeEpisode;

  /** The movie this screen is amending, once its record has been read back. */
  const [editing, setEditing] = useState<string | null>(null);

  /** The series this screen is amending, once its detail has been read. */
  const [editingSeries, setEditingSeries] = useState<string | null>(null);

  /** The problem this screen is resolving, once its detail has been read. */
  const [resolving, setResolving] = useState<
    (ResolvingProblem & { id: string }) | null
  >(null);

  /** The film Resolve's found videos, for the **Found-file choice**. */
  const [foundVideos, setFoundVideos] = useState<MovieFormVideo[]>([]);

  // The series' Season posters, one slot per season the rows hold. A Series
  // Resolve's save has no Season poster to send, so it draws none.
  const {
    slots: seasonPosters,
    pick: pickSeasonPoster,
    remove: removeSeasonPoster,
    hold: holdSeasonPosters,
    contents: seasonPosterContents,
    restore: restoreSeasonPosters,
  } = useSeasonPosters(episodes, resolving === null);

  // The URL, read once: which of the four jobs this screen is doing.
  const search = searchParams.toString();
  const job = useMemo(() => formJob(new URLSearchParams(search)), [search]);

  // The job whose record has landed: until it is this one, the **Form
  // skeleton** stands, and so it does while a form with no record leaves.
  const [answered, setAnswered] = useState<typeof job>(null);
  const loading = job === null || answered !== job;
  const [openedOnNone] = useState(job === null);

  // The **Series Resolve**: an `unplaced` show's _Resolve_, and the held
  // series it joins. The kind is the series' once the problem read back is
  // `unplaced`: beside any other problem the ask is ignored.
  const askingSeries = job?.kind === 'resolve' && job.asksSeries;
  const [unplaced, setUnplaced] = useState(false);
  const resolvingSeries = askingSeries && unplaced;
  const kind: FormKind =
    job?.kind === 'seriesEdit' || resolvingSeries ? 'series' : 'movie';

  // Every picked video travels as its path under a **Library folder**.
  const {
    pathUnderFolder,
    refused: videoRefused,
    checking: checkingVideo,
    readVideo,
    forgetVideo,
  } = useVideoUnderFolder(held?.videoRefused);

  /** The video the ✕ last took out, which a refused pick puts back. */
  const removedVideo = useRef<MovieFormVideo | null>(null);

  // The app's one **Back rule**, with this screen's own **Landing** behind it
  // for the deep-linked case. Built from the URL on the first render, before
  // either read above has answered — see {@link formLanding}.
  const landing = formLanding(job);
  const stepBack = useGoBack(landing);

  // Every way out forgets the draft. A save that lands once the maintainer has
  // gone on to Settings forgets it too, and leaves them where they are.
  const onScreen = useRef(true);
  useEffect(() => {
    onScreen.current = true;
    return () => {
      onScreen.current = false;
    };
  }, []);
  const goBack = useCallback(() => {
    forget();
    if (onScreen.current) {
      stepBack();
    }
  }, [forget, stepBack]);

  const openSettings = useCallback(() => navigate(LINK_A_FOLDER), [navigate]);

  // The same step for a form that leaves by itself, with nothing to write. Its
  // Landing takes its place, or the landing's own Back would step onto it.
  const stepAway = useGoBack(landing, { replace: true });

  // A Resolve leaves with the **Last sync** read again, so its row is gone as
  // the review draws.
  const readSyncAgain = useReadSyncAgain();
  const leaveToReview = useCallback(async (): Promise<() => void> => {
    const draw = await readSyncAgain();
    return () => {
      draw();
      goBack();
    };
  }, [readSyncAgain, goBack]);

  /**
   * A **Problem** a later sync no longer raises is not on the review to settle:
   * the form leaves for it, as a save does. Any other refusal goes on.
   */
  const leaveIfGone = useCallback(
    (error: unknown): Promise<() => void> =>
      error instanceof ProblemGoneError
        ? leaveToReview()
        : Promise.reject(error),
    [leaveToReview]
  );

  /** **Dismiss**; one that failed leaves the row listed. */
  const dismissResolved = useCallback(
    (id: string): Promise<void> =>
      dismissSyncProblems([id]).catch(() => undefined),
    []
  );

  /** The draft to open on, until the record it belongs over has landed. */
  const returning = useRef(held);

  // Read once per job, the way `useGenrePool` reads once per mount: the
  // record is what fills the fields, and asking again would overwrite
  // whatever the maintainer had typed since. With no job, or a record that is
  // gone or could not be read, the form leaves; a read that lands after the
  // job changed puts nothing back.
  useEffect(() => {
    // The URL a step lands on names no job either, and must not move it on.
    if (job === null && !openedOnNone) {
      return;
    }

    let current = true;

    void loadFormRecord(job).then((record) => {
      if (!current) {
        return;
      }
      if (record === null) {
        stepAway();
        return;
      }
      const draft = returning.current;
      returning.current = null;
      if (draft !== null) {
        setValues(draft.values);
        removedVideo.current = draft.removedVideo;
        holdEpisodes(draft.episodes, record.episodes?.taken);
        restoreSeasonPosters(draft.seasonPosters);
      } else {
        if (record.values !== null) {
          setValues(record.values);
          removedVideo.current = null;
        }
        if (record.episodes !== null) {
          holdEpisodes(record.episodes.rows, record.episodes.taken);
        }
        holdSeasonPosters(record.seasonPosters);
      }
      setFoundVideos(record.foundVideos);
      setEditing(record.editing);
      setEditingSeries(record.editingSeries);
      setResolving(record.resolving);
      setUnplaced(record.unplaced);
      setAnswered(job);
    });

    return () => {
      current = false;
    };
  }, [
    job,
    holdEpisodes,
    holdSeasonPosters,
    restoreSeasonPosters,
    stepAway,
    openedOnNone,
  ]);

  const setTitle = useCallback((title: string) => {
    setValues((current) => ({ ...current, title }));
  }, []);

  // The one field whose rule follows the kind: a movie's year is four digits,
  // a series' a **Year range**.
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

  // A pick the containing read took fills the slot as a **Found file**.
  //
  // **The title prefill**: a video taken into an empty title fills it with
  // its **Title guess**: a prefill, never a write, so a typed title stays.
  useEffect(() => {
    if (pathUnderFolder === null) {
      return;
    }
    const video = foundFile(pathUnderFolder);
    setValues((current) => ({
      ...current,
      title:
        current.title.trim() === ''
          ? titleFromFilename(video.filename)
          : current.title,
      video,
    }));
  }, [pathUnderFolder]);

  // A refused pick changes nothing: the video removed to make room for it is
  // back in its slot.
  useEffect(() => {
    if (videoRefused) {
      setValues((current) =>
        current.video === null
          ? { ...current, video: removedVideo.current }
          : current
      );
    }
  }, [videoRefused]);

  const removeVideo = useCallback(() => {
    forgetVideo();
    removedVideo.current = values.video;
    setValues((current) => ({ ...current, video: null }));
  }, [forgetVideo, values.video]);

  const chooseVideo = useCallback(
    (video: MovieFormVideo) => {
      forgetVideo();
      setValues((current) => ({ ...current, video }));
    },
    [forgetVideo]
  );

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
  // reused, not even by a form come back to. Two files can share a name, a name
  // can be picked again after the wrong row was removed, and there is no
  // subtitle id until the save lands, so a counter is the only thing on this
  // screen that is reliably unique.
  const addSubtitle = useCallback((file: File) => {
    const key = nextRowKey('subtitle');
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

  const takeEpisodes = useCallback(
    (paths: readonly string[]) => {
      // The **Title guess** off the first file taken, into an empty title
      // only: the video slot's prefill, at the series' list.
      setValues((current) =>
        current.title.trim() === ''
          ? {
              ...current,
              title: titleFromFilename(foundFile(paths[0]).filename),
            }
          : current
      );
      addFound(paths);
    },
    [addFound]
  );
  const {
    readEpisodes: addEpisodeFiles,
    refused: episodeRefused,
    checking: checkingEpisodes,
    forgetRefusal,
  } = useEpisodesUnderFolder(takeEpisodes, held?.episodeRefused);

  const removeEpisode = useCallback(
    (key: string) => {
      forgetRefusal();
      dropEpisode(key);
    },
    [forgetRefusal, dropEpisode]
  );

  // Kept as it changes, once the fields are the title's own: what is on screen
  // when the maintainer leaves for Settings is what Back finds.
  useEffect(() => {
    if (!loading) {
      keep({
        values,
        episodes,
        seasonPosters: seasonPosterContents,
        removedVideo: removedVideo.current,
        videoRefused,
        episodeRefused,
      });
    }
  }, [
    loading,
    keep,
    values,
    episodes,
    seasonPosterContents,
    videoRefused,
    episodeRefused,
  ]);

  const toggleGenre = useCallback((name: string) => {
    setValues((current) => ({
      ...current,
      genres: current.genres.includes(name)
        ? current.genres.filter((genre) => genre !== name)
        : [...current.genres, name],
    }));
  }, []);

  // The **Save gate**, per kind: a title, and then a film for a movie or a
  // complete episode list for a series, and no picked video still being
  // checked, which a save would leave out.
  const canSave =
    values.title.trim() !== '' &&
    (kind === 'series'
      ? episodesComplete && !checkingEpisodes
      : values.video !== null && !checkingVideo) &&
    saving === 'idle';

  const save = useCallback(() => {
    if (!canSave) {
      return;
    }

    setSaveRefusal(null);

    // The write answers with its leaving, which waits on `run`: a save whose
    // loader was drawn leaves only once the hold is out.
    const write = async (): Promise<() => void> => {
      if (resolving !== null) {
        const problemId = resolving.id;
        if (kind === 'series') {
          // The **Series Resolve**: the problem's own resolve route, every
          // row as its found path, then the step back onto the review.
          return resolveSeriesProblem(problemId, values, episodes).then(
            leaveToReview,
            leaveIfGone
          );
        }
        if (editing === null) {
          // _Save & continue_ is the resolve route's, and the route
          // dismisses the problem on its own `201` — nothing here does. The
          // review is where the save lands, one row shorter, and it lands
          // there by *stepping*: the review is the entry the form was
          // opened from, and the row it fixed is gone from the list anyway,
          // because the list is the **Last sync**'s state rather than the
          // entry's.
          return resolveProblem(problemId, values).then(
            leaveToReview,
            leaveIfGone
          );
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
      // An edit's correction is only visible on the title's page, which is the
      // entry the form was opened from, so a *step* lands there; the deep link
      // reaches it through the **Landing**.
      if (editingSeries !== null) {
        await updateSeries(editingSeries, values, episodes, seasonPosters);
      } else if (editing !== null) {
        await updateMovie(editing, values);
      }
      return goBack;
    };

    // The form is still on screen with everything typed still in it, and Save
    // is offered again. Nothing else is said, but for a save the route refused
    // in a sentence of its own, which is drawn.
    run(write)
      .then((leave) => leave())
      .catch((error: unknown) => {
        if (error instanceof SaveRefusedError) {
          setSaveRefusal(error.sentence);
        }
      });
  }, [
    canSave,
    run,
    kind,
    values,
    episodes,
    seasonPosters,
    goBack,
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
    values,
    setTitle,
    setYear,
    setDirector,
    setCast,
    setDescription,
    toggleGenre,
    setRating,
    videoPicks: folderBridge() !== null,
    pickVideo: readVideo,
    videoRefused,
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
    episodeRefused,
    openSettings,
    saveRefusal,
    setSeason: episodeList.setSeason,
    setNumber: episodeList.setNumber,
    setEpisodeTitle: episodeList.setEpisodeTitle,
    removeEpisode,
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
