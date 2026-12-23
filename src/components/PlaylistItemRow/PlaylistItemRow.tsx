import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { Artwork } from '@/primitives';
import type { PlaylistItemRowItem } from '@/types';
import { openOnKey } from '@/utils';
import {
  Body,
  Current,
  Position,
  Root,
  Sub,
  Tag,
  Thumb,
  Title,
} from './PlaylistItemRow.styles';

export interface PlaylistItemRowProps {
  item: PlaylistItemRowItem;
  /** Open the title's own page. */
  onOpen: () => void;
}

/**
 * One title of a playlist (`mol.PlaylistItemRow`), in the Episode row's shape:
 * its position, its 16:9 picture (the **Backdrop**, else the gradient), the
 * title over its line, and its kind. The row the playlist is on is marked, with
 * a third line that says so. Presentational. One control, named by the title
 * and the kind.
 */
export function PlaylistItemRow({ item, onOpen }: PlaylistItemRowProps) {
  const { position, title, sub, tag, currentLabel, g1, g2 } = item;
  const current = currentLabel !== null;
  const { url, onError } = useImageFallback(item.backdropUrl);

  return (
    <Root
      $current={current}
      role="button"
      tabIndex={0}
      aria-label={`${title}, ${tag}`}
      onClick={onOpen}
      onKeyDown={openOnKey(onOpen)}
    >
      <Position $current={current}>{position}</Position>
      <Thumb>
        <Artwork url={url} image lazy g1={g1} g2={g2} onError={onError} />
      </Thumb>
      <Body>
        <Title>{title}</Title>
        {sub === '' ? null : <Sub>{sub}</Sub>}
        {currentLabel === null ? null : <Current>{currentLabel}</Current>}
      </Body>
      <Tag>{tag}</Tag>
    </Root>
  );
}
