import { BusyOverlay } from '@/components';
import { useBusyRow } from '@/hooks/useBusyRow/useBusyRow';
import { FolderIcon, RemoveButton } from '@/primitives';
import type { BusyPhase, LibraryFolderView } from '@/types';
import { spellCount } from '@/utils';
import {
  BringBack,
  LeftOutLine,
  Line,
  Path,
  Refusal,
  Row,
  Spinner,
  Tile,
  Words,
  type LineTone,
} from './FolderRow.styles';

export interface FolderRowProps {
  folder: LibraryFolderView;
  /** A sync is reading the folder: _Checking…_, and neither press is taken. */
  checking: boolean;
  /** The row's own press, on the **Loader timing**. */
  busy: BusyPhase;
  /** Why the last press was refused, or `null`. */
  refusal: string | null;
  onBringBack: () => void;
  onRemove: () => void;
}

const PRESS_LABELS = {
  remove: 'Removing…',
  bringBack: 'Bringing back…',
};

/** The line under the path: a sync reading it wins, then being out of reach. */
function lineOf(
  { reachable, titleCount, scannedAt }: LibraryFolderView,
  checking: boolean
): { words: string; tone: LineTone } {
  if (checking) return { words: 'Checking…', tone: 'dim' };
  if (!reachable) {
    return { words: 'Can’t be reached right now', tone: 'danger' };
  }
  const titles = spellCount(titleCount, 'title');
  if (scannedAt !== null) return { words: titles, tone: 'faint' };
  return {
    words: titleCount === 0 ? 'Not synced yet' : `${titles} · not synced yet`,
    tone: 'faint',
  };
}

/** One **Linked folder**, from `mol.FolderRow.dc.html`. */
export function FolderRow({
  folder,
  checking,
  busy,
  refusal,
  onBringBack,
  onRemove,
}: FolderRowProps) {
  const { pressed, label } = useBusyRow(busy, PRESS_LABELS);
  const { words, tone } = lineOf(folder, checking);
  return (
    <div>
      <Row $busy={busy} $refused={refusal !== null}>
        <Tile>
          <FolderIcon size={20} />
        </Tile>
        <Words>
          <Path>{folder.path}</Path>
          <Line $tone={tone}>
            {checking ? <Spinner aria-hidden="true" /> : null}
            <span>{words}</span>
          </Line>
          {folder.leftOut > 0 ? (
            <LeftOutLine>
              <span>{`${spellCount(folder.leftOut, 'video')} left out`}</span>
              <BringBack
                type="button"
                disabled={checking}
                onClick={pressed('bringBack', onBringBack)}
              >
                Bring back
              </BringBack>
            </LeftOutLine>
          ) : null}
        </Words>
        <RemoveButton
          removes={folder.path}
          disabled={checking}
          onClick={pressed('remove', onRemove)}
        />
        {label === null ? null : <BusyOverlay label={label} />}
      </Row>
      {refusal === null ? null : <Refusal role="alert">{refusal}</Refusal>}
    </div>
  );
}
