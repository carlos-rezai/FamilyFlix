import type { ReactNode } from 'react';

import { Column, Room } from './PageColumn.styles';

export interface PageColumnProps {
  /** Opens lower, for a screen whose title sits under a **Detail backdrop**. */
  hero?: boolean;
  /** Lifts the column above a backdrop drawn behind it. */
  layer?: boolean;
  /** Lays the children side by side: a poster beside its details. */
  row?: boolean;
  /** `status` for a column of placeholders, held while the screen loads. */
  role?: 'status';
  /** What that status is called: _Loading movie_. */
  'aria-label'?: string;
  /** The screen. */
  children: ReactNode;
}

/**
 * The **Page column** (`prim.PageColumn.dc.html`): the one centred column every
 * screen but the player sits in. Its width and padding come from the layout
 * tokens and no prop sets them, so moving between screens never moves the
 * content sideways. The page around it owns the scroller, and its gutter.
 */
export function PageColumn({
  hero = false,
  layer = false,
  row = false,
  role,
  'aria-label': label,
  children,
}: PageColumnProps) {
  return (
    <Room $hero={hero}>
      <Column
        $hero={hero}
        $layer={layer}
        $row={row}
        role={role}
        aria-label={label}
      >
        {children}
      </Column>
    </Room>
  );
}
