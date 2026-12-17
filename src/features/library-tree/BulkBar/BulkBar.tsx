import { Button } from '@/primitives';
import type { BulkBarView } from '../libraryTreeView/libraryTreeView';
import { Bar, Count, Detail } from './BulkBar.styles';

export interface BulkBarProps {
  /** Its words, `bulkBarView`'s. */
  view: BulkBarView;
  /** _Clear selection_: the **Pick** dropped. */
  onClearPick: () => void;
  /** _Sync with TMDB_ over the Pick. */
  onSync?: () => void;
  /** _Clear details_ over the Pick. */
  onClear: () => void;
  /** _Delete…_ over the Pick. */
  onDelete: () => void;
}

/**
 * The **Bulk bar** under the **Library tree** once a title is picked: the
 * count, the kinds, _Clear selection_, _Sync with TMDB_, _Clear details_
 * (disabled when every pick has _No details_) and _Delete…_. Presentational,
 * the region _Selection_.
 */
export function BulkBar({
  view,
  onClearPick,
  onSync,
  onClear,
  onDelete,
}: BulkBarProps) {
  return (
    <Bar role="region" aria-label="Selection">
      <Count>{view.count}</Count>
      <Detail>{view.detail}</Detail>
      <Button
        label="Clear selection"
        variant="ghost"
        size="sm"
        onClick={onClearPick}
      />
      <Button
        label="Sync with TMDB"
        variant="secondary"
        size="sm"
        onClick={onSync}
      />
      <Button
        label="Clear details"
        variant="secondary"
        size="sm"
        disabled={view.clearDisabled}
        onClick={onClear}
      />
      <Button label="Delete…" variant="danger" size="sm" onClick={onDelete} />
    </Bar>
  );
}
