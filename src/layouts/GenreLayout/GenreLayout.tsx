import type { ReactNode } from 'react';

import { useRestoredScroll } from '@/hooks/useRestoredScroll/useRestoredScroll';
import {
  Root,
  Header,
  HeadingSlot,
  HeaderEnd,
  Body,
} from './GenreLayout.styles';

export interface GenreLayoutProps {
  /** The scrollable page body rendered under the header. */
  children: ReactNode;
  /** The **Back button**, pinned before the header; the screen says where it goes. */
  back?: ReactNode;
  /** Header content after Back: the genre name and count. */
  heading?: ReactNode;
  /**
   * Header content after the heading, on the first line: the **Search bar**.
   * Drawn straight into the header, so it places itself in the row.
   */
  headerStart?: ReactNode;
  /**
   * The **Genre header end**'s content: the **Then pills** and Sort, held in
   * one box that wraps whole to a second line when the first has no room.
   */
  headerEnd?: ReactNode;
}

/**
 * The chrome from `page.GenrePage.dc.html`: the **Back button**, a heading, a
 * start slot, the **Genre header end**, and a scrolling body under them. Back
 * is a slot like the others: where it leads with nothing behind it depends on
 * the **Library tab**, which is the screen's to know.
 *
 * A second layout rather than a `MainLayout` variant. The app-wide navigation
 * (the logo, the settings gear) deliberately does not follow a screen whose
 * heading is content its own body loaded; Back is the only control here.
 *
 * The header wraps by content (issue 761), with MainLayout's pair of slots and
 * no spacer splitting it: the start places itself after the heading, and the
 * end is one box pushed right, beside the start while it fits, else whole on a
 * second line under it.
 *
 * Structure only: it learns nothing about the library from what fills its slots,
 * and a screen that passes none gets its body rendered unchanged.
 *
 * The body is what overflows, not the document, so the header stays reachable
 * however far down a 214-card shelf the parent is, and it makes the chrome, not
 * any one screen, the thing that remembers where the shelf was left.
 */
export function GenreLayout({
  children,
  back,
  heading,
  headerStart,
  headerEnd,
}: GenreLayoutProps) {
  const body = useRestoredScroll<HTMLDivElement>();

  return (
    <Root>
      {back}
      <Header>
        {heading ? <HeadingSlot>{heading}</HeadingSlot> : null}
        {headerStart}
        {headerEnd ? <HeaderEnd>{headerEnd}</HeaderEnd> : null}
      </Header>
      <Body ref={body}>{children}</Body>
    </Root>
  );
}
