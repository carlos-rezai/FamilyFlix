import { Button } from '@/primitives';
import type { BulkBarView } from '../libraryTreeView/libraryTreeView';
import { Bar, Count, Detail } from './BulkBar.styles';

/** The **Bulk bar**'s actions over the **Pick**, `manage` mode's. */
export interface BulkActions {
  /** _Sync with TMDB_ over the Pick. */
  onSync: () => void;
  /** _Clear details_ over the Pick. */
  onClear: () => void;
  /** _Delete…_ over the Pick. */
  onDelete: () => void;
}

export interface BulkBarProps {
  /** Its words, `bulkBarView`'s. */
  view: BulkBarView;
  /** _Clear selection_: the **Pick** dropped. */
  onClearPick: () => void;
  /** The actions over the Pick; without them the bar only counts it. */
  actions?: BulkActions;
}

/**
 * The **Bulk bar** under the **Library tree** once a title is picked: the
 * count, the kinds, _Clear selection_, then with its actions _Sync with
 * TMDB_, _Clear details_ (disabled when every pick has _No details_) and
 * _Delete…_. Presentational, the region _Selection_.
 */
export function BulkBar({ view, onClearPick, actions }: BulkBarProps) {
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
      {actions === undefined ? null : (
        <>
          <Button
            label="Sync with TMDB"
            variant="secondary"
            size="sm"
            onClick={actions.onSync}
          />
          <Button
            label="Clear details"
            variant="secondary"
            size="sm"
            disabled={view.clearDisabled}
            onClick={actions.onClear}
          />
          <Button
            label="Delete…"
            variant="danger"
            size="sm"
            onClick={actions.onDelete}
          />
        </>
      )}
    </Bar>
  );
}
