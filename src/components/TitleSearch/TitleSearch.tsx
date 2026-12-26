import { useEffect, useRef, useState } from 'react';

import { Button } from '@/primitives';
import { Caption, SearchInput, SearchRow } from './TitleSearch.styles';

export interface TitleSearchProps {
  /** The box's prefill: the title, or what TMDB was last asked. */
  initial: string;
  /** _Search_ or Enter, with the query as typed. */
  onSearch: (query: string) => void;
  /** The box takes the focus as it opens: for one a press has just opened. */
  focused?: boolean;
  /** The last search found nothing, said in place of the caption. */
  nothingFound?: boolean;
  /** What is in the box was changed. */
  onEdit?: () => void;
}

const PLACEHOLDER = 'Search TMDB by title and year';

const CAPTION = 'Try another title. The one you pick becomes its title.';
const NOTHING_FOUND = 'Nothing on TMDB matches that title. Try another.';

/**
 * A review's search box, from `feat.EnrichmentFlow.dc.html`: the 44px input,
 * prefilled, and _Search_ as a secondary button. Two reviews draw it: the
 * Fetch details' rows, and a sync's `none` row after _Search by title_. It
 * holds what is typed and reports it on _Search_ or Enter; the line under it
 * is announced politely as it changes.
 */
export function TitleSearch({
  initial,
  onSearch,
  focused = false,
  nothingFound = false,
  onEdit,
}: TitleSearchProps) {
  const [query, setQuery] = useState(initial);
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focused) box.current?.focus();
  }, [focused]);
  return (
    <>
      <SearchRow>
        <SearchInput
          ref={box}
          value={query}
          placeholder={PLACEHOLDER}
          aria-label={PLACEHOLDER}
          onChange={(event) => {
            setQuery(event.target.value);
            onEdit?.();
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onSearch(query);
          }}
        />
        <Button
          label="Search"
          variant="secondary"
          size="md"
          onClick={() => onSearch(query)}
        />
      </SearchRow>
      <Caption aria-live="polite">
        {nothingFound ? NOTHING_FOUND : CAPTION}
      </Caption>
    </>
  );
}
