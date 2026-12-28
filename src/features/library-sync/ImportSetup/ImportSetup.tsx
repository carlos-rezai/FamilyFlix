import { useId } from 'react';
import { useNavigate } from 'react-router-dom';

import { PageHeader } from '@/components';
import { useGoBack } from '@/hooks/useGoBack/useGoBack';
import { Button, SheetIcon, TextField } from '@/primitives';
import { addFolderPath } from '@/utils';
import {
  PATH_FIELD_HEIGHT,
  PathLabel,
  PathNote,
  PathRow,
} from '../pathField.styles';
import { useImportSetup } from '../useImportSetup/useImportSetup';
import {
  FolderFirst,
  FolderFirstLine,
  FolderFirstTitle,
  FolderFirstWords,
  StartRow,
} from './ImportSetup.styles';

/**
 * An **Import from spreadsheet**'s setup, from `feat.ImportFlow.dc.html`: the
 * file and _Start import_, which opens the run's own screen. A refusal is one
 * sentence in the hint's place. With no **Linked folder** the screen says one
 * comes first, and _Start import_ is inert.
 */
export function ImportSetup() {
  const id = useId();
  const navigate = useNavigate();
  const goBack = useGoBack('/settings');
  const { sheet, setSheet, chooseFile, noFolders, start, starting, refusal } =
    useImportSetup();

  return (
    <>
      <PageHeader
        onBack={goBack}
        heading="Import from spreadsheet"
        lede="Add the titles in a spreadsheet to your library. Each row finds its video in one of your linked folders."
      />
      {noFolders ? (
        <FolderFirst role="status">
          <FolderFirstWords>
            <FolderFirstTitle>Link a folder first</FolderFirstTitle>
            <FolderFirstLine>
              The spreadsheet lists your titles. The videos come from a folder
              you have linked.
            </FolderFirstLine>
          </FolderFirstWords>
          <Button
            label="Add a folder"
            variant="secondary"
            onClick={() => navigate(addFolderPath())}
          />
        </FolderFirst>
      ) : null}

      <PathLabel htmlFor={`${id}-sheet`}>Spreadsheet</PathLabel>
      <PathRow>
        <TextField
          id={`${id}-sheet`}
          aria-label="Spreadsheet"
          describedBy={`${id}-note`}
          value={sheet}
          placeholder="C:\Movies\library.xlsx"
          icon={<SheetIcon size={20} />}
          height={PATH_FIELD_HEIGHT}
          rounded={false}
          mono
          invalid={refusal !== null}
          onChange={setSheet}
        />
        {chooseFile === null ? null : (
          <Button
            label="Choose file…"
            variant="secondary"
            disabled={starting !== 'idle'}
            onClick={() => void chooseFile()}
          />
        )}
      </PathRow>
      <PathNote
        id={`${id}-note`}
        role={refusal === null ? undefined : 'alert'}
        $refused={refusal !== null}
      >
        {refusal ?? 'An .xlsx or .csv file with one row for each title.'}
      </PathNote>

      <StartRow $inert={noFolders}>
        <Button
          label="Start import"
          busyLabel="Starting…"
          variant={noFolders ? 'secondary' : 'primary'}
          disabled={noFolders}
          busy={starting}
          onClick={() => void start()}
        />
      </StartRow>
    </>
  );
}
