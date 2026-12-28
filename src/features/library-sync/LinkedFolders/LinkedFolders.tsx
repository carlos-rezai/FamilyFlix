import { useEffect, useId, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { folderBridge } from '@/api/folderBridge/folderBridge';
import { Button, TextField } from '@/primitives';
import { ArrangeFoldersDialog } from '../ArrangeFoldersDialog/ArrangeFoldersDialog';
import { FolderRow } from '../FolderRow/FolderRow';
import { PATH_FIELD_HEIGHT, PathNote, PathRow } from '../pathField.styles';
import type { LinkedFoldersState } from '../useLinkedFolders/useLinkedFolders';
import {
  ArrangeButton,
  Card,
  Empty,
  FieldLabel,
  Lede,
  Rows,
  Title,
} from './LinkedFolders.styles';

/**
 * The **Linked folders** card, from `feat.LibrarySettings.dc.html`: a row each,
 * and the field that links another, typed or browsed to. Nothing is said of
 * the list until it is read. `/settings?add=folder` arrives in the field.
 */
export function LinkedFolders({
  folders,
  checking,
  add,
  adding,
  refusal,
  clearRefusal,
  remove,
  bringBack,
  rowPhase,
  rowRefusal,
}: LinkedFoldersState) {
  const id = useId();
  const [typed, setTyped] = useState('');
  const [arranging, setArranging] = useState(false);
  const [bridge] = useState(folderBridge);
  const field = useRef<HTMLInputElement>(null);
  const [params] = useSearchParams();
  const adds = params.get('add') === 'folder';

  useEffect(() => {
    if (adds) field.current?.focus();
  }, [adds]);

  const submit = async () => {
    if (adding !== 'idle') return;
    if (await add([typed.trim()])) setTyped('');
  };

  const browse = async () => {
    const picked = (await bridge?.pick()) ?? [];
    if (picked.length > 0) await add(picked);
  };

  return (
    <Card aria-labelledby={`${id}-title`}>
      <Title id={`${id}-title`}>Linked folders</Title>
      <Lede>
        FamilyFlix plays your videos from these folders. It never copies, moves
        or deletes them.
      </Lede>
      <ArrangeButton
        type="button"
        aria-haspopup="dialog"
        onClick={() => setArranging(true)}
      >
        How to arrange your folders
      </ArrangeButton>

      {folders === null ? null : folders.length === 0 ? (
        <Empty>
          No folders yet. Add the folder that holds your movies and series.
        </Empty>
      ) : (
        <Rows>
          {folders.map((folder) => (
            <FolderRow
              key={folder.id}
              folder={folder}
              checking={checking(folder.id)}
              busy={rowPhase(folder.id)}
              refusal={
                rowRefusal?.id === folder.id ? rowRefusal.sentence : null
              }
              onBringBack={() => void bringBack(folder.id)}
              onRemove={() => void remove(folder.id)}
            />
          ))}
        </Rows>
      )}

      <FieldLabel htmlFor={`${id}-field`}>Add a folder</FieldLabel>
      <PathRow>
        <TextField
          ref={field}
          id={`${id}-field`}
          aria-label="Add a folder"
          describedBy={`${id}-note`}
          value={typed}
          placeholder="D:\Movies"
          height={PATH_FIELD_HEIGHT}
          rounded={false}
          mono
          sunken
          invalid={refusal !== null}
          onChange={(text) => {
            setTyped(text);
            clearRefusal();
          }}
          onEnter={() => void submit()}
        />
        {bridge === null ? null : (
          <Button
            label="Browse…"
            variant="secondary"
            disabled={adding !== 'idle'}
            onClick={() => void browse()}
          />
        )}
        <Button
          label="Add folder"
          busyLabel="Adding…"
          variant={typed.trim() === '' ? 'secondary' : 'primary'}
          busy={adding}
          onClick={() => void submit()}
        />
      </PathRow>
      <PathNote
        id={`${id}-note`}
        role={refusal === null ? undefined : 'alert'}
        $refused={refusal !== null}
      >
        {refusal ?? 'Adding a folder starts a sync.'}
      </PathNote>

      <ArrangeFoldersDialog
        open={arranging}
        onClose={() => setArranging(false)}
      />
    </Card>
  );
}
