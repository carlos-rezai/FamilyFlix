import { useId } from 'react';

import { ChoiceCard, Modal } from '@/components';
import {
  Button,
  CheckIcon,
  DownloadIcon,
  FolderIcon,
  TextField,
  Toggle,
} from '@/primitives';
import {
  EXPORT_FORMATS,
  EXPORT_NAME_PREFIX,
  SHEET_COLUMNS,
  type ExportFormat,
} from '@/types';
import { LibraryTree } from '@/features/library-tree/LibraryTree/LibraryTree';
import { useExport } from '../useExport/useExport';
import {
  Actions,
  ColumnPill,
  Columns,
  Count,
  Done,
  DoneActions,
  DoneHeading,
  DoneLine,
  DonePath,
  Formats,
  IncludeCard,
  IncludeDesc,
  IncludeDivider,
  IncludeRow,
  IncludeText,
  IncludeTitle,
  LabelRow,
  PathRow,
  Refusal,
  SectionLabel,
  Targets,
  TickCircle,
  TreeSlot,
} from './ExportModal.styles';

export interface ExportModalProps {
  /** Whether the dialog is on screen. Closed, it renders nothing at all. */
  open: boolean;
  /** What the ✕, _Cancel_, _Done_, Escape and a press on the scrim all ask for. */
  onClose: () => void;
}

/** What each **Format card** says, and what the export button reads once it is chosen. */
const FORMAT_COPY: Record<
  ExportFormat,
  { label: string; line: string; button: string }
> = {
  csv: {
    label: 'CSV',
    line: 'Plain comma-separated. Opens anywhere.',
    button: 'Export as CSV',
  },
  xlsx: {
    label: 'Excel',
    line: '.xlsx workbook with a header row.',
    button: 'Export as Excel',
  },
};

/**
 * `1 title`, `4 titles` — the count as the _Folder name_ label row and the
 * done line say it.
 */
const titleLabel = (count: number): string =>
  `${count} ${count === 1 ? 'title' : 'titles'}`;

/** The last segment of a path — the **Export folder**'s own name. */
const folderNameOf = (path: string): string =>
  path
    .split(/[\\/]/)
    .filter((part) => part !== '')
    .pop() ?? path;

/**
 * The **Export dialog**, 1:1 from `feat.ExportModal.dc.html`: the Modal with
 * the download glyph, _Export library_ and its lede; _Format_ over the two
 * **Format cards**, CSV checked on every open; _Save to_, a mono field with
 * the folder glyph and a destination refusal under it; _Folder name_ — the
 * heading with the titles count at its right end, then a mono field with the
 * folder glyph holding the **Export name**, and a name refusal under it;
 * _What to export_, _The whole library_ on every open or _Choose titles…_,
 * which opens the **Library tree** in `pick` mode under the cards, scrolling
 * within 300px; _Include_, the _Images_ row and its Toggle, on every open, then the
 * _Subtitles_ row, off; _Columns included_ over the **Sheet
 * columns** as pills — a list, not controls; _Export as CSV_ / _Export as
 * Excel_ (_Export N titles_ while choosing, disabled with none picked)
 * beside _Cancel_. Then **Export ready**, swapped inside the same card
 * as the one **Bare modal** so the pop-in runs once: the tick, the heading,
 * the folder written and where, and _Done_.
 *
 * The dialog is the 600px wide Modal, which scrolls. The dialog owns
 * `useExport`, the **Pick** with it. Choosing titles, the count is the
 * Pick's; otherwise it is `null` until the summary lands
 * and absent on screen while so — it never blocks the export, and a done face
 * reached without one leaves the clause out rather than a hole in. The button
 * locks from the press and reads _Exporting…_ once the export has run 300ms,
 * on the **Loader timing**; the dialog stays dismissable. A refusal
 * keeps the idle face and what was typed, its sentence under the field it
 * names; any other failure leaves the idle face exactly as it was.
 */
export function ExportModal({ open, onClose }: ExportModalProps) {
  const {
    format,
    summary,
    destination,
    name,
    images,
    subtitles,
    exporting,
    refusal,
    result,
    choosing,
    pick,
    setChoosing,
    setPick,
    chooseFormat,
    setDestination,
    setName,
    browse,
    setImages,
    setSubtitles,
    exportLibrary,
  } = useExport(open);
  const formatLabelId = useId();
  const targetLabelId = useId();
  const picked = pick.movieIds.length + pick.seriesIds.length;
  const count = choosing
    ? titleLabel(picked)
    : summary === null
      ? null
      : titleLabel(summary.movieCount + summary.seriesCount);

  if (result !== null) {
    return (
      <Modal open={open} bare wide title="Export ready" onClose={onClose}>
        <Done>
          <TickCircle>
            <CheckIcon size={32} />
          </TickCircle>
          <DoneHeading>Export ready</DoneHeading>
          <DoneLine>
            Saved <DonePath>{folderNameOf(result.folder)}</DonePath>
            <br />
            to <DonePath>{destination}</DonePath>
            {count === null ? '.' : ` with ${count}.`}
          </DoneLine>
          <DoneActions>
            <Button label="Done" variant="secondary" onClick={onClose} />
          </DoneActions>
        </Done>
      </Modal>
    );
  }

  return (
    <Modal
      open={open}
      title="Export library"
      subtitle="Save your whole collection: details, artwork and all."
      icon={<DownloadIcon size={22} />}
      wide
      onClose={onClose}
    >
      <div>
        <SectionLabel id={formatLabelId}>Format</SectionLabel>
        <Formats role="radiogroup" aria-labelledby={formatLabelId}>
          {EXPORT_FORMATS.map((key) => (
            <ChoiceCard
              key={key}
              label={FORMAT_COPY[key].label}
              line={FORMAT_COPY[key].line}
              checked={format === key}
              onSelect={() => chooseFormat(key)}
            />
          ))}
        </Formats>
      </div>

      <div>
        <SectionLabel>Save to</SectionLabel>
        <PathRow>
          <TextField
            value={destination}
            placeholder="E:\Movies"
            icon={<FolderIcon size={18} />}
            rounded={false}
            mono
            onChange={setDestination}
            aria-label="Save to"
          />
          {browse === null ? null : (
            <Button
              label="Browse…"
              variant="secondary"
              size="sm"
              onClick={() => {
                void browse();
              }}
            />
          )}
        </PathRow>
        {refusal?.field === 'destination' ? (
          <Refusal>{refusal.sentence}</Refusal>
        ) : null}
      </div>

      <div>
        <LabelRow>
          <SectionLabel>Folder name</SectionLabel>
          {count === null ? null : <Count>{count}</Count>}
        </LabelRow>
        <TextField
          value={name}
          placeholder={EXPORT_NAME_PREFIX}
          icon={<FolderIcon size={18} />}
          rounded={false}
          mono
          onChange={setName}
          aria-label="Folder name"
        />
        {refusal?.field === 'name' ? (
          <Refusal>{refusal.sentence}</Refusal>
        ) : null}
      </div>

      <div>
        <SectionLabel id={targetLabelId}>What to export</SectionLabel>
        <Targets role="radiogroup" aria-labelledby={targetLabelId}>
          <ChoiceCard
            label="The whole library"
            line="Every title in every Library folder"
            checked={!choosing}
            onSelect={() => setChoosing(false)}
          />
          <ChoiceCard
            label="Choose titles…"
            line="Pick them folder by folder"
            checked={choosing}
            onSelect={() => setChoosing(true)}
          />
        </Targets>
        {choosing ? (
          <TreeSlot>
            <LibraryTree
              mode="pick"
              height={300}
              pick={pick}
              onPick={setPick}
            />
          </TreeSlot>
        ) : null}
      </div>

      <div>
        <SectionLabel>Include</SectionLabel>
        <IncludeCard>
          <IncludeRow>
            <IncludeText>
              <IncludeTitle>Images</IncludeTitle>
              <IncludeDesc>
                Posters, backdrops, season posters and stills, in each title
                folder&apos;s Images, as your library folders hold them.
              </IncludeDesc>
            </IncludeText>
            <Toggle
              checked={images}
              label="Images"
              onToggle={() => setImages(!images)}
            />
          </IncludeRow>
          <IncludeDivider />
          <IncludeRow>
            <IncludeText>
              <IncludeTitle>Subtitles</IncludeTitle>
              <IncludeDesc>
                Every subtitle file, in each title folder&apos;s Subtitles.
              </IncludeDesc>
            </IncludeText>
            <Toggle
              checked={subtitles}
              label="Subtitles"
              onToggle={() => setSubtitles(!subtitles)}
            />
          </IncludeRow>
        </IncludeCard>
      </div>

      <div>
        <SectionLabel>Columns included</SectionLabel>
        <Columns>
          {SHEET_COLUMNS.map((column) => (
            <ColumnPill key={column}>{column}</ColumnPill>
          ))}
        </Columns>
      </div>

      <Actions>
        {/* Busy on the **Loader timing**: locked from the first press, so an
          impatient second press sends no second request, and reading
          _Exporting…_ only once the export has run 300ms. The cards and
          Cancel stay live. */}
        <Button
          label={
            choosing
              ? `Export ${titleLabel(picked)}`
              : FORMAT_COPY[format].button
          }
          disabled={choosing && picked === 0}
          busyLabel="Exporting…"
          busy={exporting}
          variant="primary"
          onClick={() => {
            void exportLibrary();
          }}
        />
        <Button label="Cancel" variant="secondary" onClick={onClose} />
      </Actions>
    </Modal>
  );
}
