import { PageHeader, RatingPicker } from '@/components';
import { Button, Textarea, TextField } from '@/primitives';
import { GenrePicker } from '../GenrePicker/GenrePicker';
import { LoadingForm } from '../LoadingForm/LoadingForm';
import { MovieFormFiles } from '../MovieFormFiles/MovieFormFiles';
import { SeriesFormFiles } from '../SeriesFormFiles/SeriesFormFiles';
import { useGenrePool } from '../useGenrePool/useGenrePool';
import { useMovieForm } from '../useMovieForm/useMovieForm';
import {
  Banner,
  BannerLead,
  BannerTitle,
  Fields,
  FieldRow,
  Field,
  NarrowField,
  WideField,
  ChipField,
  FieldLabel,
  FieldHint,
  UnderCaption,
  Actions,
  Refusal,
} from './MovieForm.styles';

/**
 * The box the prototype draws every field on this form in — 48px tall with a
 * soft corner, rather than the 46px pill the search bar wears. Written once and
 * spread onto each field, because they are all the same box.
 */
const FIELD_BOX = { height: 48, rounded: false } as const;

/**
 * What the screen calls itself, and what Save says on it. The **heading** is
 * _Edit details_ over a title the library already holds, whether opened from
 * its page or from the review's soft `missing-meta` row; over a title a
 * Resolve is about to write it is the kind's, in `WORDING`. The **Save pair**
 * says what it does to the review on a Resolve, and _Save changes_ on an edit,
 * plus what each says while the write is in flight.
 */
const HEADING = {
  edit: 'Edit details',
} as const;

/**
 * What the form says that is the kind's own: the heading on a Resolve of a
 * title not yet held, the lede's opening sentence, the placeholders and the
 * credit field. Everything else is one record both kinds
 * draw.
 */
const WORDING = {
  movie: {
    heading: 'Add a movie',
    lede: 'Pick the video, poster, and any subtitle files for this movie.',
    title: 'Movie title',
    year: '2019',
    credit: 'Director',
    creditPlaceholder: 'Director name',
    description: 'A short synopsis of the movie',
  },
  series: {
    heading: 'Add a series',
    lede: 'Pick the poster and every episode’s video and subtitles for this series.',
    title: 'Series title',
    year: '2019–2023',
    credit: 'Created by',
    creditPlaceholder: 'Creator name',
    description: 'A short synopsis of the series',
  },
} as const;

const SAVE = {
  edit: { save: 'Save changes', saving: 'Saving…' },
  import: { save: 'Save & continue', saving: 'Saving…' },
} as const;

/** The other way out, and the one the gate never closes. */
const CANCEL_LABEL = 'Cancel';

/** The other way out in the **Import context**: the review row's own Skip. */
const SKIP_LABEL = 'Skip this one';

/** What the accent banner says before the problem's title. */
const RESOLVING_LEAD = 'Resolving import';

/**
 * What the banner says after the title of an `ambiguous` problem, before the
 * other folders the run was weighing — the prototype's fixed phrasing.
 */
const ALSO_MATCHED_LEAD = ', also matched: ';

/**
 * The **Movie form** (`feat.MovieForm.dc.html`), the only screen in the app
 * that writes a whole record by hand.
 *
 * **One screen, four jobs**: an edit of a film or a show, and a **Resolve** of
 * either, over a flagged row of the **Last sync**, under the accent banner the
 * prototype draws above the heading. What changes between them is the banner,
 * the heading, the two buttons' labels and where a finished save lands, and
 * all but the last of those are the whole of what is decided here. The kind
 * picks the words in `WORDING` and which Files card is drawn; the fields above
 * the card are one record both kinds share.
 *
 * It renders the form and nothing else — the sheet it sits on is
 * `MaintainerLayout`'s, composed by the page — and what may be typed, what is
 * in the **File slots**, whether Save can be pressed, which job this is and
 * where a finished save lands all belong to `useMovieForm`.
 *
 * **Cancel and the back pill are one behaviour, not two** — both are the hook's
 * exits, so there are not two ways out of this screen that could drift apart,
 * and neither writes anything: a maintainer who leaves a half-filled form
 * leaves with it. Only the way to Settings, off a refused video, keeps it, in
 * the **Form memory**. The **Import context** is where they part: _Skip this one_
 * dismisses the problem on its way to the review, and Back dismisses nothing.
 */
export function MovieForm() {
  const genrePool = useGenrePool();
  const {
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
    episodeRefusals,
    addEpisodeFiles,
    videoPicks,
    videoRefused,
    episodeRefused,
    openSettings,
    saveRefusal,
    setSeason,
    setNumber,
    setEpisodeTitle,
    removeEpisode,
    episodeStills,
    pickEpisodeStill,
    removeEpisodeStill,
    addEpisodeSubtitle,
    changeEpisodeSubtitleLanguage,
    removeEpisodeSubtitle,
    canSave,
    saving,
    editing,
    resolving,
    save,
    back,
    cancel,
  } = useMovieForm();

  const wording = WORDING[kind];
  const heading = editing ? HEADING.edit : wording.heading;
  const copy = SAVE[resolving !== null ? 'import' : 'edit'];

  // The **Form skeleton** while the job's record reads: no heading, no field
  // and no save until it lands, so nothing is typed over. A record that is
  // gone keeps it while the form leaves.
  if (loading) {
    return <LoadingForm kind={kind} />;
  }

  return (
    <>
      {/* The prototype's own place for it: above the heading, on the accent,
        and only while a problem is being resolved. */}
      {resolving !== null && (
        <Banner>
          <BannerLead>{RESOLVING_LEAD}</BannerLead>{' '}
          <BannerTitle>
            · {resolving.title}
            {resolving.alsoMatched.length > 0 &&
              `${ALSO_MATCHED_LEAD}${resolving.alsoMatched.join(', ')}`}
          </BannerTitle>
        </Banner>
      )}

      <PageHeader onBack={back} heading={heading} lede={wording.lede} />

      <Fields>
        <FieldRow>
          <Field>
            <FieldLabel>Title</FieldLabel>
            <TextField
              {...FIELD_BOX}
              value={values.title}
              placeholder={wording.title}
              aria-label="Title"
              onChange={setTitle}
            />
          </Field>
          <NarrowField>
            <FieldLabel>Year</FieldLabel>
            <TextField
              {...FIELD_BOX}
              value={values.year}
              placeholder={wording.year}
              aria-label="Year"
              onChange={setYear}
            />
          </NarrowField>
        </FieldRow>

        <FieldRow>
          <Field>
            <FieldLabel>{wording.credit}</FieldLabel>
            <TextField
              {...FIELD_BOX}
              value={values.director}
              placeholder={wording.creditPlaceholder}
              aria-label={wording.credit}
              onChange={setDirector}
            />
          </Field>
          <Field>
            <FieldLabel>
              Cast <FieldHint>(separate with commas)</FieldHint>
            </FieldLabel>
            {/* The line is held exactly as it is typed, comma by comma. It is
              resolved into names once, on the way out — a field that tidied
              itself while it was being typed into would delete the comma
              just pressed. */}
            <TextField
              {...FIELD_BOX}
              value={values.cast}
              placeholder="e.g. Jane Doe, John Roe"
              aria-label="Cast"
              onChange={setCast}
            />
          </Field>
        </FieldRow>

        <WideField>
          <FieldLabel>Description</FieldLabel>
          <Textarea
            value={values.description}
            placeholder={wording.description}
            aria-label="Description"
            onChange={setDescription}
          />
        </WideField>

        <ChipField>
          <FieldLabel>
            Genre <FieldHint>(pick one or more)</FieldHint>
          </FieldLabel>
          {/* An empty pool draws an empty row: a broken endpoint is a caption
            with nothing under it, and a form that still saves. */}
          <UnderCaption>
            <GenrePicker
              genres={genrePool}
              selected={values.genres}
              onToggle={toggleGenre}
            />
          </UnderCaption>
        </ChipField>

        <ChipField>
          <FieldLabel>
            Your rating <FieldHint>(click a star or half a star)</FieldHint>
          </FieldLabel>
          {/* The percent goes straight in and straight back out: the strip
            speaks the scale the form holds, so there is nothing to convert
            until the wire. Clicking the segment holding the value hands
            back `null`, which is how a rating is removed everywhere in the
            app. */}
          <UnderCaption>
            <RatingPicker value={values.rating} onChange={setRating} />
          </UnderCaption>
        </ChipField>

        {/* The prototype's own place for it: under every metadata field, on a
          card of its own. */}
        {kind === 'series' ? (
          <SeriesFormFiles
            poster={values.poster}
            onPickPoster={pickPoster}
            onRemovePoster={removePoster}
            backdrop={values.backdrop}
            onPickBackdrop={pickBackdrop}
            onRemoveBackdrop={removeBackdrop}
            seasonPosters={seasonPosters}
            onPickSeasonPoster={pickSeasonPoster}
            onRemoveSeasonPoster={removeSeasonPoster}
            episodes={episodes}
            refusals={episodeRefusals}
            videoPicks={videoPicks}
            episodeRefused={episodeRefused}
            onOpenSettings={openSettings}
            onAddEpisodeFiles={addEpisodeFiles}
            onSeasonChange={setSeason}
            onNumberChange={setNumber}
            onEpisodeTitleChange={setEpisodeTitle}
            onRemoveEpisode={removeEpisode}
            stills={episodeStills}
            onPickEpisodeStill={pickEpisodeStill}
            onRemoveEpisodeStill={removeEpisodeStill}
            onAddEpisodeSubtitle={addEpisodeSubtitle}
            onChangeEpisodeSubtitleLanguage={changeEpisodeSubtitleLanguage}
            onRemoveEpisodeSubtitle={removeEpisodeSubtitle}
          />
        ) : (
          <MovieFormFiles
            video={values.video}
            videoPicks={videoPicks}
            onPickVideo={pickVideo}
            onRemoveVideo={removeVideo}
            videoRefused={videoRefused}
            onOpenSettings={openSettings}
            foundVideos={foundVideos}
            onChooseVideo={chooseVideo}
            poster={values.poster}
            onPickPoster={pickPoster}
            onRemovePoster={removePoster}
            backdrop={values.backdrop}
            onPickBackdrop={pickBackdrop}
            onRemoveBackdrop={removeBackdrop}
            subtitles={values.subtitles}
            onAddSubtitle={addSubtitle}
            onChangeSubtitleLanguage={changeSubtitleLanguage}
            onRemoveSubtitle={removeSubtitle}
          />
        )}
      </Fields>

      <Actions>
        {/* Busy on the **Loader timing**: locked from the first press, so an
          impatient second press writes no second row, and reading its _-ing_
          label only once the save has run 300ms. */}
        <Button
          label={copy.save}
          busyLabel={copy.saving}
          busy={saving}
          variant="primary"
          size="md"
          disabled={!canSave}
          onClick={save}
        />
        <Button
          label={resolving !== null ? SKIP_LABEL : CANCEL_LABEL}
          variant="secondary"
          size="md"
          onClick={cancel}
        />
      </Actions>
      {/* A save the route refused in a sentence. */}
      {saveRefusal !== null && <Refusal role="alert">{saveRefusal}</Refusal>}
    </>
  );
}
