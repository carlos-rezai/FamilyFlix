import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { Menu, MenuDivider, MenuHeading, MenuItem, Modal } from '@/components';
import { theme } from '@/styles/theme';
import { comesBefore } from '@/test-support/comesBefore/comesBefore';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { gutterAround } from '@/test-support/scrollerAround/scrollerAround';

/**
 * A menu with one item, opened by a plain button. The trigger is deliberately
 * unstyled here — what this file tests is the contract, and the point of that
 * contract is that it holds whatever the trigger looks like.
 */
function renderMenu(onSelect: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu
        trigger={(props) => (
          <button {...props}>{/* icon-free stand-in */}Options</button>
        )}
      >
        <MenuItem glyph="✎" onSelect={onSelect}>
          Edit details
        </MenuItem>
      </Menu>
    </ThemeProvider>
  );
}

const trigger = () => screen.getByRole('button', { name: 'Options' });
const item = () => screen.queryByRole('menuitem', { name: 'Edit details' });

/** Opens it the way a keyboard user does — focus the trigger, then act. */
function openMenu() {
  const control = trigger();
  control.focus();
  fireEvent.click(control);
  return control;
}

describe('Menu', () => {
  it('starts shut, and says so', () => {
    renderMenu();

    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(item()).toBeNull();
  });

  it('opens on the trigger and reports itself open', () => {
    renderMenu();

    const control = openMenu();

    expect(control.getAttribute('aria-expanded')).toBe('true');
    expect(item()).not.toBeNull();
  });

  it('keeps a decorative glyph out of the item’s accessible name', () => {
    renderMenu();
    openMenu();

    // Announced as "Edit details", not "✎ Edit details".
    expect(screen.getByRole('menuitem', { name: 'Edit details' })).toBeTruthy();
  });
});

describe('Menu — the three ways out', () => {
  it('closes on Escape and gives focus back to the trigger', () => {
    renderMenu();
    const control = openMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(item()).toBeNull();
    expect(control.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(control);
  });

  it('closes on a pointerdown outside it and gives focus back to the trigger', () => {
    renderMenu();
    const control = openMenu();

    fireEvent.pointerDown(document.body);

    expect(item()).toBeNull();
    expect(document.activeElement).toBe(control);
  });

  it('stays open on a pointerdown inside its own slot', () => {
    renderMenu();
    const control = openMenu();

    // The trigger is inside the slot, so pressing it is never "outside" — this
    // is what stops a press from closing and reopening in one gesture.
    fireEvent.pointerDown(control);

    expect(item()).not.toBeNull();
  });

  it('closes when the trigger is used a second time', () => {
    renderMenu();
    const control = openMenu();

    fireEvent.click(control);

    expect(item()).toBeNull();
    expect(control.getAttribute('aria-expanded')).toBe('false');
  });

  it('closes when an item is activated, and gives focus back to the trigger', () => {
    const onSelect = vi.fn();
    renderMenu(onSelect);
    const control = openMenu();

    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit details' }));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(item()).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

describe('Menu — reopening', () => {
  it('can be opened again after every way of closing it', () => {
    renderMenu();

    openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });
    openMenu();
    fireEvent.pointerDown(document.body);
    const control = openMenu();

    expect(item()).not.toBeNull();
    expect(control.getAttribute('aria-expanded')).toBe('true');
  });

  it('stops listening once it is shut, so a stray Escape costs nothing', () => {
    renderMenu();
    openMenu();
    fireEvent.keyDown(document, { key: 'Escape' });

    // Focus is on the trigger and the menu is closed; a second Escape must not
    // throw or re-run the focus return against a panel that is gone.
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(item()).toBeNull();
  });
});

/**
 * The same menu wearing what a filter list needs: one selected row, one row
 * with a count, one plain row. Deliberately a separate helper — the dismissal
 * tests above are the contract these additions must not disturb, so they keep
 * their own single-item menu untouched.
 */
function renderFilterMenu(onSelect: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu trigger={(props) => <button {...props}>Genre</button>}>
        <MenuItem selected onSelect={() => undefined}>
          All Genres
        </MenuItem>
        <MenuItem trailing="6" onSelect={onSelect}>
          Drama
        </MenuItem>
        <MenuItem onSelect={() => undefined}>Comedy</MenuItem>
      </Menu>
    </ThemeProvider>
  );
}

const filterTrigger = () => screen.getByRole('button', { name: 'Genre' });

function openFilterMenu() {
  const control = filterTrigger();
  control.focus();
  fireEvent.click(control);
  return control;
}

/** A row, found by the name it announces — a count must never be part of it. */
const row = (name: string) => screen.getByRole('menuitem', { name });

describe('MenuItem — marking the current choice', () => {
  it('marks the selected row as current and leaves the rest unmarked', () => {
    renderFilterMenu();
    openFilterMenu();

    expect(row('All Genres').getAttribute('aria-current')).toBe('true');
    expect(row('Drama').getAttribute('aria-current')).toBeNull();
    expect(row('Comedy').getAttribute('aria-current')).toBeNull();
  });

  it('changes nothing about what selecting a marked row does', () => {
    // `selected` is a statement about the row, not a mode: a marked row still
    // reports and still shuts the menu, exactly like an unmarked one.
    const onSelect = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        <Menu trigger={(props) => <button {...props}>Genre</button>}>
          <MenuItem selected onSelect={onSelect}>
            All Genres
          </MenuItem>
        </Menu>
      </ThemeProvider>
    );
    const control = openFilterMenu();
    expect(row('All Genres').getAttribute('aria-current')).toBe('true');

    fireEvent.click(row('All Genres'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: 'All Genres' })).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

describe('MenuItem — the trailing count', () => {
  it('shows a row’s count, and nothing at all for a row without one', () => {
    renderFilterMenu();
    openFilterMenu();

    expect(row('Drama').textContent).toContain('6');
    expect(row('Comedy').textContent).toBe('Comedy');
  });

  it('keeps the count out of the row’s accessible name', () => {
    // Announced as "Drama", not "Drama 6" — chrome, like the leading glyph. The
    // exact-name query is the assertion: it stops matching if the 6 joins it.
    renderFilterMenu();
    openFilterMenu();

    const drama = row('Drama');

    expect(drama.textContent).toContain('6');
    expect(drama.getAttribute('aria-label')).toBeNull();
  });

  it('still shuts the menu and reports when a counted row is used', () => {
    const onSelect = vi.fn();
    renderFilterMenu(onSelect);
    const control = openFilterMenu();
    expect(row('Drama').textContent).toContain('6');

    fireEvent.click(row('Drama'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: 'Drama' })).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

/**
 * The **Danger row** — `danger` on a `MenuItem`: the danger colour for its ink
 * and a `.12` tint of it on hover, as the ⋯ menu draws `🗑 Delete movie`. A
 * statement about the row's consequence, not a mode: it closes the menu and
 * reports like any other row. The hover tint is a visual fact checked by eye
 * against `page.MoviePage.dc.html` — jsdom has no `:hover` — so what is
 * asserted here is the resting ink and everything that must *not* change.
 */
function renderDangerMenu(onSelect: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu trigger={(props) => <button {...props}>Options</button>}>
        <MenuItem glyph="✎" onSelect={() => undefined}>
          Edit details
        </MenuItem>
        <MenuItem glyph="🗑" danger onSelect={onSelect}>
          Delete movie
        </MenuItem>
      </Menu>
    </ThemeProvider>
  );
}

describe('MenuItem — the danger row', () => {
  it('draws the row in danger ink', () => {
    renderDangerMenu();
    openMenu();

    // #c97a6a, the `danger` token, as jsdom reports it.
    expect(getComputedStyle(row('Delete movie')).color).toBe(
      'rgb(201, 122, 106)'
    );
  });

  it('leaves a row without danger in the ordinary ink', () => {
    renderDangerMenu();
    openMenu();

    // #f3ece0, the `text` token: the flag changes the row it is on and nothing
    // beside it.
    expect(getComputedStyle(row('Edit details')).color).toBe(
      'rgb(243, 236, 224)'
    );
  });

  it('keeps the glyph out of the row’s accessible name', () => {
    renderDangerMenu();
    openMenu();

    // Announced as "Delete movie", not "🗑 Delete movie" — the exact-name query
    // is the assertion, and the glyph is still drawn.
    const danger = row('Delete movie');
    expect(danger.textContent).toContain('🗑');
    expect(danger.getAttribute('aria-label')).toBeNull();
  });

  it('still shuts the menu and reports when a danger row is used', () => {
    const onSelect = vi.fn();
    renderDangerMenu(onSelect);
    const control = openMenu();

    fireEvent.click(row('Delete movie'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menuitem', { name: 'Delete movie' })).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

describe('Menu — how tall the panel gets', () => {
  /** The panel is the box the rows sit in — reached through the DOM, not a class. */
  const panelOf = (item: HTMLElement) => item.parentElement as HTMLElement;

  it('caps the panel so a long list scrolls inside it', () => {
    renderFilterMenu();
    openFilterMenu();

    const panel = panelOf(row('Drama'));

    expect(getComputedStyle(panel).maxHeight).toBe('340px');
    expect(getComputedStyle(panel).overflowY).toBe('auto');
  });

  it('keeps the panel’s gutter, so a list long enough to scroll moves no row', () => {
    renderFilterMenu();
    openFilterMenu();

    expect(gutterAround(row('Drama'))).toBe('stable');
  });

  it('is inert for a short menu, which shows no scrollbar', () => {
    // `auto`, not `scroll`: the edit menu's four rows fit, so the cap it now
    // carries changes nothing a reader of that menu can see.
    renderMenu();
    openMenu();

    const panel = panelOf(
      screen.getByRole('menuitem', { name: 'Edit details' })
    );

    expect(getComputedStyle(panel).overflowY).toBe('auto');
  });
});

/**
 * Three rows named for where they sit, because where focus sits is the whole
 * subject of the tests below — `expect(focusedRow()).toBe('Third')` says what
 * it means without a mapping back to a genre or an action. `selected` marks one
 * of them the way a filter list marks the choice it is currently standing on.
 */
function renderOrderedMenu({
  selected,
  onSelect = () => undefined,
}: { selected?: string; onSelect?: (label: string) => void } = {}) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu trigger={(props) => <button {...props}>Options</button>}>
        {['First', 'Second', 'Third'].map((label) => (
          <MenuItem
            key={label}
            selected={label === selected}
            onSelect={() => onSelect(label)}
          >
            {label}
          </MenuItem>
        ))}
      </Menu>
    </ThemeProvider>
  );
}

/** The open panel's rows, in the order they are drawn. */
const orderedRows = () => screen.getAllByRole('menuitem');

/** Which row focus is on, by name — null when focus is not on a row at all. */
function focusedRow() {
  const active = document.activeElement;
  return active?.getAttribute('role') === 'menuitem'
    ? active.textContent
    : null;
}

/** A key pressed where a keyboard user presses it: on whatever holds focus. */
const press = (key: string) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key });

describe('Menu — the ARIA menu pattern', () => {
  it('announces the panel as a menu holding menu items', () => {
    renderOrderedMenu();
    openMenu();

    const panel = screen.getByRole('menu');

    expect(
      within(panel)
        .getAllByRole('menuitem')
        .map((option) => option.textContent)
    ).toEqual(['First', 'Second', 'Third']);
    // The trigger is the only button left in the document: the rows announce
    // themselves as the items of the menu the trigger promised, not as a list
    // of buttons that happens to have appeared.
    expect(
      screen.getAllByRole('button').map((control) => control.textContent)
    ).toEqual(['Options']);
  });
});

describe('Menu — where focus lands when it opens', () => {
  it('puts focus on the first row when no row is marked', () => {
    renderOrderedMenu();

    openMenu();

    expect(focusedRow()).toBe('First');
  });

  it('puts focus on the marked row instead, where there is one', () => {
    // A filter list opens standing on the choice it is already showing, so the
    // next Arrow key moves from there rather than from the top of the list.
    renderOrderedMenu({ selected: 'Second' });

    openMenu();

    expect(focusedRow()).toBe('Second');
  });
});

describe('Menu — moving between the rows', () => {
  it('walks forward on ArrowDown', () => {
    renderOrderedMenu();
    openMenu();

    press('ArrowDown');
    expect(focusedRow()).toBe('Second');

    press('ArrowDown');
    expect(focusedRow()).toBe('Third');
  });

  it('wraps round to the first row past the last', () => {
    renderOrderedMenu({ selected: 'Third' });
    openMenu();

    press('ArrowDown');

    expect(focusedRow()).toBe('First');
  });

  it('walks back on ArrowUp', () => {
    renderOrderedMenu({ selected: 'Third' });
    openMenu();

    press('ArrowUp');

    expect(focusedRow()).toBe('Second');
  });

  it('wraps round to the last row past the first', () => {
    renderOrderedMenu();
    openMenu();

    press('ArrowUp');

    expect(focusedRow()).toBe('Third');
  });

  it('jumps to the ends on Home and End', () => {
    renderOrderedMenu({ selected: 'Second' });
    openMenu();

    press('End');
    expect(focusedRow()).toBe('Third');

    press('Home');
    expect(focusedRow()).toBe('First');
  });
});

describe('Menu — the roving tabindex', () => {
  /** Every row's tab stop, in drawn order. */
  const tabStops = () =>
    orderedRows().map((row) => row.getAttribute('tabindex'));

  it('holds exactly one row in the tab order', () => {
    // One Tab reaches the menu and one Tab leaves it; Arrow keys move about
    // inside. Without this a keyboard user Tabs through every option in turn.
    renderOrderedMenu();
    openMenu();

    expect(tabStops()).toEqual(['0', '-1', '-1']);
  });

  it('opens with the tab stop on the marked row', () => {
    renderOrderedMenu({ selected: 'Second' });
    openMenu();

    expect(tabStops()).toEqual(['-1', '0', '-1']);
  });

  it('moves the tab stop to whichever row focus reaches', () => {
    renderOrderedMenu();
    openMenu();

    press('End');

    expect(tabStops()).toEqual(['-1', '-1', '0']);
    expect(focusedRow()).toBe('Third');
  });
});

describe('Menu — activating the row focus is on', () => {
  it('reports the row the Arrow keys arrived at, and still shuts', () => {
    // The other end of the pattern: moving focus is only worth anything if the
    // row focus lands on is the row that gets used, and the dismissal contract
    // holds for a row reached by keyboard exactly as for one that was clicked.
    const onSelect = vi.fn();
    renderOrderedMenu({ onSelect });
    const control = openMenu();

    press('ArrowDown');
    fireEvent.click(document.activeElement as HTMLElement);

    expect(onSelect).toHaveBeenCalledWith('Second');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

/**
 * 47 — Manage library, Phase 2 (issue #408): the optional `hint` on a
 * `MenuItem` — a second line under the label, as the **Title row**'s _Edit ▾_
 * menu draws _Edit details_ over _Change the title, year and poster by hand_
 * (`page.ManageLibraryPage.dc.html`): 12px in the faint ink, under the label.
 * The label alone stays the row's accessible name, the glyph and count's
 * precedent; the hint is its accessible description. A row without a hint is
 * drawn exactly as before.
 */
function renderHintMenu(onSelect: () => void = () => undefined) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu trigger={(props) => <button {...props}>Options</button>}>
        <MenuItem
          glyph="✎"
          hint="Change the title, year and poster by hand"
          onSelect={onSelect}
        >
          Edit details
        </MenuItem>
        <MenuItem onSelect={() => undefined}>Plain row</MenuItem>
      </Menu>
    </ThemeProvider>
  );
}

const HINT = 'Change the title, year and poster by hand';

describe('MenuItem — the hint line', () => {
  it('draws the hint when given', () => {
    renderHintMenu();
    openMenu();

    expect(screen.getByText(HINT)).toBeDefined();
    expect(row('Edit details').textContent).toContain(HINT);
  });

  it('draws the hint under the label', () => {
    renderHintMenu();
    openMenu();

    const label = screen.getByText('Edit details');
    const hint = screen.getByText(HINT);
    expect(label).not.toBe(hint);
    expect(comesBefore(label, hint)).toBe(true);
    expect(getComputedStyle(hint).display).toBe('block');
  });

  it('draws the hint at 12px in the faint ink', () => {
    renderHintMenu();
    openMenu();

    const hint = screen.getByText(HINT);
    expect(getComputedStyle(hint).fontSize).toBe('12px');
    // #857a68, the `textFaint` token, as jsdom reports it.
    expect(getComputedStyle(hint).color).toBe('rgb(133, 122, 104)');
  });

  it('keeps the hint out of the accessible name, as its description', () => {
    renderHintMenu();
    openMenu();

    // The exact-name query is the assertion: it stops matching if the hint
    // joins the name.
    expect(
      screen.getByRole('menuitem', { name: 'Edit details', description: HINT })
    ).toBeDefined();
  });

  it('leaves a row without a hint unchanged', () => {
    renderHintMenu();
    openMenu();

    expect(row('Edit details').textContent).toContain(HINT);
    const plain = row('Plain row');
    expect(plain.textContent).toBe('Plain row');
    expect(plain.getAttribute('aria-describedby')).toBeNull();
  });

  it('still shuts the menu and reports when a hinted row is used', () => {
    const onSelect = vi.fn();
    renderHintMenu(onSelect);
    const control = openMenu();
    expect(row('Edit details').textContent).toContain(HINT);

    fireEvent.click(row('Edit details'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

/**
 * 47 — Manage library, Phase 3 (issue #409): `MenuItem`'s `disabled`, for the
 * ⋯ menu's _Clear details_ on a title with no details. A disabled row says so
 * with `aria-disabled` rather than `disabled`, the Toggle's precedent, so it
 * stays a row the roving focus walks onto — the WAI-ARIA menu pattern keeps a
 * disabled item focusable — while a press, by pointer or by key, neither
 * reports nor shuts the menu.
 */
function renderDisabledMenu(
  onSelect: (label: string) => void = () => undefined
) {
  return render(
    <ThemeProvider theme={theme}>
      <Menu trigger={(props) => <button {...props}>Options</button>}>
        <MenuItem onSelect={() => onSelect('First')}>First</MenuItem>
        <MenuItem disabled onSelect={() => onSelect('Second')}>
          Second
        </MenuItem>
        <MenuItem onSelect={() => onSelect('Third')}>Third</MenuItem>
      </Menu>
    </ThemeProvider>
  );
}

describe('MenuItem — disabled', () => {
  it('marks a disabled row aria-disabled, and leaves the rest unmarked', () => {
    renderDisabledMenu();
    openMenu();

    expect(row('Second').getAttribute('aria-disabled')).toBe('true');
    expect(row('First').getAttribute('aria-disabled')).toBeNull();
    expect(row('Third').getAttribute('aria-disabled')).toBeNull();
  });

  it('is not pressable: a click neither reports nor shuts the menu', () => {
    const onSelect = vi.fn();
    renderDisabledMenu(onSelect);
    openMenu();

    fireEvent.click(row('Second'));

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('is not pressable from the keyboard either', () => {
    const onSelect = vi.fn();
    renderDisabledMenu(onSelect);
    openMenu();
    press('ArrowDown');
    expect(focusedRow()).toBe('Second');

    fireEvent.click(document.activeElement as HTMLElement);

    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeNull();
  });

  it('is not skipped by the roving focus: ArrowDown walks onto it', () => {
    renderDisabledMenu();
    openMenu();

    press('ArrowDown');
    expect(focusedRow()).toBe('Second');
    press('ArrowDown');
    expect(focusedRow()).toBe('Third');
  });

  it('holds the tab stop when focus reaches it', () => {
    renderDisabledMenu();
    openMenu();

    press('ArrowDown');

    expect(row('Second').getAttribute('tabindex')).toBe('0');
    expect(row('First').getAttribute('tabindex')).toBe('-1');
  });

  it('leaves the rows around it pressable', () => {
    const onSelect = vi.fn();
    renderDisabledMenu(onSelect);
    const control = openMenu();

    fireEvent.click(row('Third'));

    expect(onSelect).toHaveBeenCalledWith('Third');
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

/** 88, Watched edit, Phase 3 (issue #825): which edge the panel hangs from. */
describe('Menu: align', () => {
  function openPanel(align?: 'left' | 'right') {
    const view = render(
      <ThemeProvider theme={theme}>
        <Menu
          align={align}
          trigger={(props) => <button {...props}>Options</button>}
        >
          <MenuItem onSelect={() => undefined}>Edit details</MenuItem>
        </Menu>
      </ThemeProvider>
    );
    openMenu();
    const { left, right } = resolvedStyle(screen.getByRole('menu'));
    view.unmount();
    return { left, right };
  }

  it('hangs from the trigger’s right edge unless it is asked for the left', () => {
    const byDefault = openPanel();
    expect(byDefault.right).toBe('0');
    expect(byDefault.left).toBeUndefined();
    expect(openPanel('right')).toEqual(byDefault);

    const left = openPanel('left');
    expect(left.left).toBe('0');
    expect(left.right).not.toBe('0');
  });
});

/**
 * 88, Watched edit (issue #833): the prototype's click-away layer. The press
 * that shuts the menu does nothing else, except on another menu's trigger.
 */
describe('Menu: shieldsPage', () => {
  /** A real press: a pointerdown, then the click it becomes. */
  function press(element: HTMLElement) {
    fireEvent.pointerDown(element);
    fireEvent.click(element);
  }

  function renderOverPage(shieldsPage?: boolean) {
    const onBeneath = vi.fn();
    render(
      <ThemeProvider theme={theme}>
        {['Options', 'Others'].map((name) => (
          <Menu
            key={name}
            shieldsPage={shieldsPage}
            trigger={(props) => <button {...props}>{name}</button>}
          >
            <MenuItem onSelect={() => undefined}>{`Edit ${name}`}</MenuItem>
          </Menu>
        ))}
        <button onClick={onBeneath}>Beneath</button>
      </ThemeProvider>
    );
    return {
      onBeneath,
      beneath: screen.getByRole('button', { name: 'Beneath' }),
    };
  }

  it('shuts on a press outside, which does nothing else', () => {
    const { onBeneath, beneath } = renderOverPage(true);
    openMenu();

    press(beneath);

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onBeneath).not.toHaveBeenCalled();
  });

  it('lets the next press through', () => {
    const { onBeneath, beneath } = renderOverPage(true);
    openMenu();
    press(beneath);

    press(beneath);

    expect(onBeneath).toHaveBeenCalledTimes(1);
  });

  it('lets a press on another menu’s trigger open that menu', () => {
    renderOverPage(true);
    openMenu();

    press(screen.getByRole('button', { name: 'Others' }));

    expect(
      screen.getAllByRole('menuitem').map((row) => row.textContent)
    ).toEqual(['Edit Others']);
  });

  it('lets the press through without it, as every other menu does', () => {
    const { onBeneath, beneath } = renderOverPage();
    openMenu();

    press(beneath);

    expect(screen.queryByRole('menu')).toBeNull();
    expect(onBeneath).toHaveBeenCalledTimes(1);
  });
});

/**
 * 89, Playlists, Phase 3 (issue #839): the optional `checked` on a `MenuItem`,
 * the **Playlist button**'s rows. Given, true or false, the row is a
 * `menuitemcheckbox` that says which, and a true one ends in a check.
 */
describe('MenuItem: checked', () => {
  function renderCheckMenu(onSelect: () => void = () => undefined) {
    render(
      <ThemeProvider theme={theme}>
        <Menu trigger={(props) => <button {...props}>Options</button>}>
          <MenuItem checked onSelect={onSelect}>
            Friday
          </MenuItem>
          <MenuItem checked={false} onSelect={onSelect}>
            Sunday
          </MenuItem>
          <MenuItem onSelect={() => undefined}>New playlist…</MenuItem>
        </Menu>
      </ThemeProvider>
    );
    return openMenu();
  }
  const box = (name: string) => screen.getByRole('menuitemcheckbox', { name });

  it('says whether the row is checked, the check kept out of its name', () => {
    renderCheckMenu();

    expect(box('Friday').getAttribute('aria-checked')).toBe('true');
    expect(box('Sunday').getAttribute('aria-checked')).toBe('false');
  });

  it('draws a check on a checked row alone', () => {
    renderCheckMenu();

    expect(box('Friday').querySelector('svg')).not.toBeNull();
    expect(box('Sunday').querySelector('svg')).toBeNull();
  });

  it('leaves a row not given it an ordinary item', () => {
    renderCheckMenu();

    const row = screen.getByRole('menuitem', { name: 'New playlist…' });
    expect(row.getAttribute('aria-checked')).toBeNull();
    expect(screen.getAllByRole('menuitemcheckbox')).toHaveLength(2);
  });

  it('is walked, reports and shuts the menu like any other row', () => {
    const onSelect = vi.fn();
    const control = renderCheckMenu(onSelect);
    expect(document.activeElement).toBe(box('Friday'));

    fireEvent.keyDown(box('Friday'), { key: 'ArrowDown' });
    expect(document.activeElement).toBe(box('Sunday'));
    fireEvent.click(box('Sunday'));

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(control);
  });
});

/**
 * Issue #856: a menu in a dialog, the **Library tree**'s _Genre_ in the **Add
 * titles dialog** say. One Escape shuts one thing.
 */
describe('Menu: inside a dialog', () => {
  function renderInDialog(onClose: () => void) {
    return render(
      <ThemeProvider theme={theme}>
        <Modal open title="Add titles" onClose={onClose}>
          <Menu trigger={(props) => <button {...props}>Options</button>}>
            <MenuItem onSelect={() => undefined}>Edit details</MenuItem>
          </Menu>
        </Modal>
      </ThemeProvider>
    );
  }

  /** Pressed where a keyboard user presses it: on whatever holds focus. */
  const pressEscape = () =>
    fireEvent.keyDown(document.activeElement ?? document.body, {
      key: 'Escape',
    });

  it('shuts alone on Escape, and the next Escape is the dialog’s', () => {
    const onClose = vi.fn();
    renderInDialog(onClose);
    const control = openMenu();

    pressEscape();

    expect(item()).toBeNull();
    expect(document.activeElement).toBe(control);
    expect(onClose).not.toHaveBeenCalled();

    pressEscape();

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('shuts alone on Escape pressed on its trigger', () => {
    const onClose = vi.fn();
    renderInDialog(onClose);
    openMenu().focus();

    pressEscape();

    expect(item()).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
  });
});

/**
 * Issue #882: a heading that names the rows under it, _Season 2_ in the
 * **Player list**. The first one here comes before every row, so a walk that
 * counted it would open, wrap and jump to the wrong place.
 */
describe('MenuHeading', () => {
  function renderHeadedMenu(selected?: string) {
    const row = (label: string) => (
      <MenuItem
        key={label}
        selected={label === selected}
        onSelect={() => undefined}
      >
        {label}
      </MenuItem>
    );
    render(
      <ThemeProvider theme={theme}>
        <Menu trigger={(props) => <button {...props}>Options</button>}>
          <MenuHeading>Season 1</MenuHeading>
          {row('Pilot')}
          {row('Harbour')}
          <MenuHeading>Season 2</MenuHeading>
          {row('Return')}
          <MenuDivider />
          {row('Finale')}
        </Menu>
      </ThemeProvider>
    );
    openMenu();
  }

  const heading = (name: string) => screen.getByRole('separator', { name });

  it('is a separator named by its words', () => {
    renderHeadedMenu();

    expect(heading('Season 1').textContent).toBe('Season 1');
    expect(heading('Season 2').textContent).toBe('Season 2');
  });

  it('stands above the rows it names, and is not one of them', () => {
    renderHeadedMenu();

    expect(orderedRows().map((row) => row.textContent)).toEqual([
      'Pilot',
      'Harbour',
      'Return',
      'Finale',
    ]);
    const [pilot, harbour, back] = orderedRows();
    expect(comesBefore(heading('Season 1'), pilot)).toBe(true);
    expect(comesBefore(harbour, heading('Season 2'))).toBe(true);
    expect(comesBefore(heading('Season 2'), back)).toBe(true);
  });

  it('is walked past as the menu opens: focus lands on the first row', () => {
    renderHeadedMenu();

    expect(focusedRow()).toBe('Pilot');
  });

  it('leaves a menu opening on its marked row', () => {
    renderHeadedMenu('Return');

    expect(focusedRow()).toBe('Return');
  });

  it('is walked past by ArrowDown, a divider too, and as it wraps', () => {
    renderHeadedMenu();

    const walked = ['Harbour', 'Return', 'Finale', 'Pilot'].map(() => {
      press('ArrowDown');
      return focusedRow();
    });

    expect(walked).toEqual(['Harbour', 'Return', 'Finale', 'Pilot']);
  });

  it('is walked past by ArrowUp, a divider too, and as it wraps', () => {
    renderHeadedMenu();

    const walked = ['Finale', 'Return', 'Harbour', 'Pilot'].map(() => {
      press('ArrowUp');
      return focusedRow();
    });

    expect(walked).toEqual(['Finale', 'Return', 'Harbour', 'Pilot']);
  });

  it('is walked past by Home and End', () => {
    renderHeadedMenu('Return');

    press('Home');
    expect(focusedRow()).toBe('Pilot');

    press('End');
    expect(focusedRow()).toBe('Finale');
  });

  it('wears the prototype’s face', () => {
    renderHeadedMenu();

    const style = getComputedStyle(heading('Season 1'));
    expect(style.padding).toBe('12px 12px 6px');
    expect(style.fontFamily).toBe(
      getComputedStyle(orderedRows()[0]).fontFamily
    );
    expect(style.fontSize).toBe('12px');
    expect(style.fontWeight).toBe('700');
    expect(style.letterSpacing).toBe('0.9px');
    expect(style.textTransform).toBe('uppercase');
    // #857a68, the `textFaint` token, as jsdom reports it.
    expect(style.color).toBe('rgb(133, 122, 104)');
  });
});

/** 93, Motion, Phase 2 (issue #900): a menu has an arrival of its own. */
describe('Menu: how it arrives', () => {
  it('opens its panel on ffMenu over durFast', () => {
    renderMenu();
    openMenu();

    expect(resolvedStyle(screen.getByRole('menu')).animation).toContain(
      normCss(`ffMenu ${theme.motion.durFast} ${theme.motion.easeOut}`)
    );
  });
});
