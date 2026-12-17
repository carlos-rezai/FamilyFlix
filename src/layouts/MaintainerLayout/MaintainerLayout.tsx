import type { ReactNode } from 'react';

import { BackToTop } from '@/components';
import { useRestoredScroll } from '@/hooks/useRestoredScroll/useRestoredScroll';

import { Sheet, Column } from './MaintainerLayout.styles';

export interface MaintainerLayoutProps {
  /** The screen — its `PageHeader` and whatever it is for — in the column. */
  children: ReactNode;
  /**
   * Mounts the **Back-to-top** Fab over the sheet once it is past the
   * **Scroll threshold**: Manage library's long tree passes it.
   */
  backToTop?: boolean;
}

/**
 * The **Maintainer surface** — the sheet every column screen is drawn on:
 * Settings and its sub-pages, Import, the **Movie form** and the Enrichment
 * flow. A scroll container on the deeper background, and one
 * centred column at the **Page measure** — one width, not one per screen, so
 * moving between them never moves the content.
 *
 * Structure only, on `GenreLayout`'s pattern: it takes children, owns the
 * scroll container (and so remembers where it was left), and learns nothing
 * about what fills it. The header is each screen's `PageHeader`, because its
 * words and its Back's **Landing** are the screen's own. With `backToTop`
 * the **Back-to-top** Fab rides the same ref, drawn beside the sheet.
 */
export function MaintainerLayout({
  children,
  backToTop = false,
}: MaintainerLayoutProps) {
  const sheet = useRestoredScroll<HTMLDivElement>();

  return (
    <>
      <Sheet ref={sheet}>
        <Column>{children}</Column>
      </Sheet>
      {backToTop && <BackToTop container={sheet} />}
    </>
  );
}
