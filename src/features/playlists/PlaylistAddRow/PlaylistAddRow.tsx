import { useImageFallback } from '@/hooks/useImageFallback/useImageFallback';
import { Artwork } from '@/primitives';
import { gradientFromId, imageUrl } from '@/utils';
import type { AddableTitle } from '../addableTitle/addableTitle';
import { Body, Root, Sub, Thumb, Title, Toggle } from './PlaylistAddRow.styles';

export interface PlaylistAddRowProps {
  title: AddableTitle;
  playlistName: string;
  /** The playlist holds it. */
  added: boolean;
  onToggle: () => void;
}

/**
 * One title of the **Add titles dialog**: its picture, its title over its line,
 * and the toggle that adds it, _✓ Added_ while it is in.
 */
export function PlaylistAddRow({
  title: { item, sub },
  playlistName,
  added,
  onToggle,
}: PlaylistAddRowProps) {
  const { title, art } = item;
  const { url, onError } = useImageFallback(imageUrl(art.backdropPath));

  return (
    <Root>
      <Thumb>
        <Artwork
          url={url}
          image
          lazy
          {...gradientFromId(art.titleId)}
          onError={onError}
        />
      </Thumb>
      <Body>
        <Title>{title}</Title>
        {sub === '' ? null : <Sub>{sub}</Sub>}
      </Body>
      <Toggle
        type="button"
        $added={added}
        aria-pressed={added}
        aria-label={
          added
            ? `Remove ${title} from ${playlistName}`
            : `Add ${title} to ${playlistName}`
        }
        onClick={onToggle}
      >
        {added ? '✓ Added' : 'Add'}
      </Toggle>
    </Root>
  );
}
