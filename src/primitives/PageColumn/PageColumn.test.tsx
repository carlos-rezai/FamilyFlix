import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { PageColumn, type PageColumnProps } from '@/primitives';
import { theme } from '@/styles/theme';

/**
 * 94, Library sync, Phase 2 (issue #912): the **Page column**, the one centred
 * column every screen but the player sits in (`prim.PageColumn.dc.html`). It
 * takes its width from the **Page measure** and offers none of its own to set.
 * Beside it stands the room the pinned **Back button** needs; a `hero` column
 * opens under the backdrop, below Back, and needs none.
 */
function renderColumn(props: Omit<PageColumnProps, 'children'> = {}) {
  render(
    <ThemeProvider theme={theme}>
      <PageColumn {...props}>
        <p>the screen</p>
      </PageColumn>
    </ThemeProvider>
  );
}

/** The column: the box directly around what it is handed. */
const column = () => screen.getByText('the screen').parentElement!;
const columnStyle = () => getComputedStyle(column());
/** What stands around the column, where Back's room is held. */
const roomStyle = () => getComputedStyle(column().parentElement!);

describe('PageColumn', () => {
  it.each<[string, Omit<PageColumnProps, 'children'>]>([
    ['a plain', {}],
    ['a hero', { hero: true }],
    ['a layered', { layer: true }],
    ['a row', { row: true }],
  ])('draws %s column 960px wide and centred', (_, props) => {
    renderColumn(props);

    expect(columnStyle().maxWidth).toBe('960px');
    expect(columnStyle().marginLeft).toBe('auto');
    expect(columnStyle().marginRight).toBe('auto');
    expect(columnStyle().paddingLeft).toBe('32px');
    expect(columnStyle().paddingRight).toBe('32px');
    expect(columnStyle().paddingBottom).toBe('64px');
  });

  it('opens on the Back button’s line, with room for it on both sides', () => {
    renderColumn();

    expect(columnStyle().paddingTop).toBe('16px');
    expect(roomStyle().paddingLeft).toBe('calc(60px)');
    expect(roomStyle().paddingRight).toBe('calc(60px)');
  });

  it('opens a hero 130px down, below Back, with no room held for it', () => {
    renderColumn({ hero: true });

    expect(columnStyle().paddingTop).toBe('130px');
    expect(roomStyle().paddingLeft).not.toBe('calc(60px)');
    expect(roomStyle().paddingRight).not.toBe('calc(60px)');
  });

  it('lifts a layered column above a backdrop, and no other', () => {
    renderColumn({ layer: true });

    expect(columnStyle().position).toBe('relative');
    expect(columnStyle().zIndex).toBe('10');
  });

  it('leaves a plain column in the page’s own layer, its children stacked', () => {
    renderColumn();

    expect(columnStyle().zIndex).not.toBe('10');
    expect(columnStyle().display).toBe('block');
  });

  it('lays a row’s children side by side, 48px apart, from the top', () => {
    renderColumn({ row: true });

    expect(columnStyle().display).toBe('flex');
    expect(columnStyle().gap).toBe('48px');
    expect(columnStyle().alignItems).toBe('flex-start');
  });
});
