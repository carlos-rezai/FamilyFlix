import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from 'styled-components';

// Through the category barrel — no per-unit barrel.
import { RatingPicker, type RatingPickerProps } from '@/components';
import { theme } from '@/styles/theme';
import { drawnStars, starFilled } from '@/test-support/drawnStars/drawnStars';

function picker(props: Partial<RatingPickerProps> = {}) {
  return (
    <ThemeProvider theme={theme}>
      <RatingPicker
        value={props.value === undefined ? 80 : props.value}
        size={props.size}
        placeholder={props.placeholder}
        placeholderTag={props.placeholderTag}
        onChange={props.onChange ?? (() => undefined)}
      />
    </ThemeProvider>
  );
}

function renderPicker(props: Partial<RatingPickerProps> = {}) {
  return render(picker(props));
}

/**
 * The ten **Half-star segments**, in the order they span the row. Every button
 * the molecule draws is one of them, so the role alone finds the set — and a
 * segment's position in it is what a parent aims at, which is why the tests
 * below ask for "the fourth star's left half" rather than for a label. The
 * blocks that do care what a screen reader hears ask for them by name instead,
 * through `named()`.
 */
const segments = () => screen.queryAllByRole('button');

/** One segment, 1–10 from the left: 1 is the first star's left half. */
function segment(nth: number): HTMLElement {
  const found = segments()[nth - 1];

  if (found === undefined) {
    throw new Error(
      `No segment ${nth} — the picker drew ${segments().length} of them.`
    );
  }
  return found;
}

/**
 * The smallest element holding all of `elements` — how the strip and each star
 * box are found without reaching for a test id, and without pinning how deeply
 * the picker happens to nest them.
 */
function commonAncestor(elements: HTMLElement[]): HTMLElement {
  let node: HTMLElement | null = elements[0].parentElement;

  while (node !== null) {
    const candidate = node;
    if (elements.every((element) => candidate.contains(element))) {
      return candidate;
    }
    node = node.parentElement;
  }
  throw new Error('Those segments share no ancestor.');
}

/** The strip the ten segments span — what a pointer leaves to drop a preview. */
const strip = () => commonAncestor([segment(1), segment(10)]);

/** One star's box: the element its own two segments sit in, and nothing else's. */
const starBox = (nth: number) =>
  commonAncestor([segment(nth * 2 - 1), segment(nth * 2)]);

/**
 * The `StarIcon` drawn in one star's box (log 83): the box its two segments
 * halve, so they are the two halves of the star you see. It is found by what
 * it draws, so the picker stays free to arrange the rest of the box.
 */
function fillOverlay(nth: number): SVGSVGElement | undefined {
  return drawnStars(starBox(nth))[0];
}

/** One star's `StarIcon`, or a clear failure when the box draws none. */
function drawnStar(nth: number): SVGSVGElement {
  const star = fillOverlay(nth);
  if (star === undefined) throw new Error(`no star drawn in box ${nth}`);
  return star;
}

/** How full one star is drawn, as its `StarIcon`'s `filled`, in percent. */
function fillOf(nth: number): string {
  const star = fillOverlay(nth);

  return star === undefined ? 'no star drawn' : `${starFilled(star)}%`;
}

/** Every percent the picker asked for, in the order it asked. */
function asked(onChange: ReturnType<typeof vi.fn>): unknown[] {
  return onChange.mock.calls.map(([percent]) => percent);
}

describe('RatingPicker — the ten segments', () => {
  it('spans the row in ten of them, each one a real button', () => {
    // The prototype draws its hit areas as bare `<div onClick>`s. Identical
    // pixels, real elements — a control something other than a mouse can reach.
    renderPicker();

    expect(segments()).toHaveLength(10);
    for (const hitArea of segments()) {
      expect(hitArea.tagName).toBe('BUTTON');
      expect(hitArea.getAttribute('type')).toBe('button');
    }
  });

  it('lays them two to a star, so the row still draws five stars', () => {
    renderPicker();

    const boxes = new Set(segments().map((hitArea) => hitArea.parentElement));

    expect(boxes.size).toBe(5);
  });

  it('draws one StarIcon in each star’s box, its segments the halves', () => {
    renderPicker();

    expect(drawnStars(strip())).toHaveLength(5);
    for (const nth of [1, 2, 3, 4, 5]) {
      expect(drawnStars(starBox(nth))).toHaveLength(1);
    }
    expect(strip().textContent ?? '').not.toContain('★');
  });

  it('gives each segment half a star to be clicked in', () => {
    renderPicker();

    expect(getComputedStyle(segment(1)).width).toBe('50%');
    expect(getComputedStyle(segment(1)).height).toBe('100%');
  });
});

describe('RatingPicker — its size', () => {
  it('draws the prototype’s 30px stars, 5px apart, by default', () => {
    renderPicker();

    expect(fillOverlay(1)?.getAttribute('width')).toBe('30');
    expect(getComputedStyle(starBox(1)).width).toBe('30px');
    expect(getComputedStyle(strip()).gap).toBe('5px');
  });

  it('scales the whole strip when asked for 20px', () => {
    // The meta line asks for 20 — a smaller picker rather than a broken one,
    // which is why the gap scales off the size instead of sitting at a flat 5.
    renderPicker({ size: 20 });

    expect(fillOverlay(1)?.getAttribute('width')).toBe('20');
    expect(getComputedStyle(starBox(1)).width).toBe('20px');
    expect(getComputedStyle(strip()).gap).toBe('3px');
  });
});

describe('RatingPicker — reading the stored value', () => {
  it('fills every star up to the stored value', () => {
    renderPicker({ value: 80 });

    expect(fillOf(4)).toBe('100%');
    expect(fillOf(5)).toBe('0%');
  });

  it('draws a stored half-star as half a star', () => {
    renderPicker({ value: 70 });

    expect(fillOf(3)).toBe('100%');
    expect(fillOf(4)).toBe('50%');
    expect(fillOf(5)).toBe('0%');
  });

  it('draws no fill at all for an unrated movie', () => {
    renderPicker({ value: null });

    expect(fillOf(1)).toBe('0%');
    expect(fillOf(5)).toBe('0%');
  });

  it('draws the fill in the prototype’s accent colour', () => {
    renderPicker({ value: 100 });

    expect(getComputedStyle(drawnStar(1)).color).toBe('rgb(217, 122, 78)');
  });
});

describe('RatingPicker — clicking a segment', () => {
  it('reports the fourth star’s right half as 80 and its left half as 70', () => {
    // The half-star this issue exists for: "three and a half" stops being
    // something a parent has to round away from.
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    fireEvent.click(segment(8));
    fireEvent.click(segment(7));

    expect(asked(onChange)).toEqual([80, 70]);
  });

  it('covers the whole scale in ten steps of ten, and offers no flat zero', () => {
    // The picker's smallest click is half a star, so a literal 0 can only ever
    // arrive from a seeded import — which is what makes clearing unambiguous.
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    for (let nth = 1; nth <= 10; nth += 1) {
      fireEvent.click(segment(nth));
    }

    expect(asked(onChange)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
    expect(onChange).not.toHaveBeenCalledWith(0);
  });

  it('changes a rating that is already set', () => {
    const onChange = vi.fn();
    renderPicker({ value: 40, onChange });

    fireEvent.click(segment(9));

    expect(onChange).toHaveBeenCalledWith(90);
  });

  it('speaks percent, never the units the column stores', () => {
    // A molecule that is meant to know nothing about the domain must not start
    // speaking in the stored 0–10.
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    fireEvent.click(segment(10));

    expect(onChange).toHaveBeenCalledWith(100);
  });

  it('reports nothing until a segment is actually clicked', () => {
    const onChange = vi.fn();
    renderPicker({ value: 60, onChange });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('holds its value from the caller — a click alone does not restyle it', () => {
    // The picker is controlled: the click is a request, and the value that
    // comes back is the caller's answer. Anything else would let the stars
    // claim a rating the server never took.
    renderPicker({ value: 40, onChange: () => undefined });

    fireEvent.click(segment(10));

    expect(fillOf(5)).toBe('0%');
    expect(screen.getByText('4.0 / 10')).toBeTruthy();
  });
});

describe('RatingPicker — clearing', () => {
  it('asks for null when the segment already holding the value is clicked', () => {
    // The same "click it again to turn it off" grammar the favorite heart and
    // the watched tick already use — and the only undo a mis-click has until
    // the maintainer's form ships.
    const onChange = vi.fn();
    renderPicker({ value: 70, onChange });

    fireEvent.click(segment(7));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('clears from a whole-star value too', () => {
    const onChange = vi.fn();
    renderPicker({ value: 80, onChange });

    fireEvent.click(segment(8));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('clears from the top of the scale', () => {
    const onChange = vi.fn();
    renderPicker({ value: 100, onChange });

    fireEvent.click(segment(10));

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('clears only from the segment that holds the value, not its neighbours', () => {
    const onChange = vi.fn();
    renderPicker({ value: 70, onChange });

    fireEvent.click(segment(6));
    fireEvent.click(segment(8));

    expect(asked(onChange)).toEqual([60, 80]);
  });

  it('leaves a stored zero with no segment of its own to clear it', () => {
    // A seeded 0 is a real rating this picker can read and cannot write, so no
    // segment holds it — the first one still asks for half a star.
    const onChange = vi.fn();
    renderPicker({ value: 0, onChange });

    fireEvent.click(segment(1));

    expect(onChange).toHaveBeenCalledWith(10);
    expect(onChange).not.toHaveBeenCalledWith(null);
  });

  it('reads Not rated the moment the cleared value comes back', () => {
    const { rerender } = renderPicker({ value: 70 });
    expect(screen.getByText('7.0 / 10')).toBeTruthy();

    rerender(picker({ value: null }));

    expect(screen.getByText(/not rated/i)).toBeTruthy();
    expect(screen.queryByText('7.0 / 10')).toBeNull();
    expect(fillOf(4)).toBe('0%');
  });
});

describe('RatingPicker — the Rating preview', () => {
  it('previews exactly the fill the segment under the pointer would set', () => {
    // Story 5: aiming at three-and-a-half without having to guess where the
    // boundary is.
    renderPicker({ value: null });

    fireEvent.mouseEnter(segment(7));

    expect(fillOf(3)).toBe('100%');
    expect(fillOf(4)).toBe('50%');
    expect(fillOf(5)).toBe('0%');
  });

  it('writes nothing while the pointer is only passing over', () => {
    const onChange = vi.fn();
    renderPicker({ value: 40, onChange });

    fireEvent.mouseEnter(segment(9));
    fireEvent.mouseEnter(segment(2));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('follows the pointer to the next segment', () => {
    renderPicker({ value: null });

    fireEvent.mouseEnter(segment(3));
    expect(fillOf(2)).toBe('50%');

    fireEvent.mouseEnter(segment(10));

    expect(fillOf(2)).toBe('100%');
    expect(fillOf(5)).toBe('100%');
  });

  it('restores the stored value when the pointer leaves the strip', () => {
    renderPicker({ value: 80 });

    fireEvent.mouseEnter(segment(3));
    expect(fillOf(4)).toBe('0%');

    fireEvent.mouseLeave(strip());

    expect(fillOf(4)).toBe('100%');
    expect(fillOf(5)).toBe('0%');
  });

  it('gives an unrated picker its empty stars back when the pointer leaves', () => {
    renderPicker({ value: null });

    fireEvent.mouseEnter(segment(6));
    expect(fillOf(3)).toBe('100%');

    fireEvent.mouseLeave(strip());

    expect(fillOf(1)).toBe('0%');
    expect(fillOf(3)).toBe('0%');
  });

  it('keeps the label on the stored value while the preview is showing', () => {
    // The preview is a fill, not a reading — the prototype's label follows the
    // stored value, so a hover can never look like a rating that took. It is
    // also how "no uncommitted rating escapes the molecule" is visible: the one
    // number on screen still says what the database says.
    renderPicker({ value: 80 });

    fireEvent.mouseEnter(segment(3));

    expect(fillOf(2)).toBe('50%');
    expect(screen.getByText('8.0 / 10')).toBeTruthy();
  });

  it('says Not rated throughout a preview on an unrated movie', () => {
    renderPicker({ value: null });

    fireEvent.mouseEnter(segment(9));

    expect(screen.getByText(/not rated/i)).toBeTruthy();
  });
});

describe('RatingPicker — the label', () => {
  it('reads the stored value out of ten', () => {
    renderPicker({ value: 80 });

    expect(screen.getByText('8.0 / 10')).toBeTruthy();
  });

  it('reads a half-star value as whole points out of ten', () => {
    renderPicker({ value: 70 });

    expect(screen.getByText('7.0 / 10')).toBeTruthy();
  });

  it('reads "Not rated" for an unrated movie', () => {
    renderPicker({ value: null });

    expect(screen.getByText(/not rated/i)).toBeTruthy();
  });

  it('reads 0.0 / 10 for a movie scored zero, which is not the same as unrated', () => {
    // The distinction the whole feature exists to keep: "we watched it and
    // scored it nothing" and "nobody has said anything yet" are two facts.
    renderPicker({ value: 0 });

    expect(screen.getByText('0.0 / 10')).toBeTruthy();
    expect(screen.queryByText(/not rated/i)).toBeNull();
  });

  it('sits beside the stars at the prototype’s 14px, dimmed', () => {
    renderPicker({ value: 80 });

    const label = getComputedStyle(screen.getByText('8.0 / 10'));

    expect(label.fontSize).toBe('14px');
    expect(label.color).toBe('rgb(182, 169, 148)');
  });
});

/**
 * What a screen reader reads out for each **Half-star segment**, 1–10 from the
 * left, on a picker with no value in any of them. The wording is grammatical
 * rather than uniform — "Rate 1 stars" is what a parent would otherwise hear.
 */
const SEGMENT_LABELS = [
  'Rate ½ a star',
  'Rate 1 star',
  'Rate 1½ stars',
  'Rate 2 stars',
  'Rate 2½ stars',
  'Rate 3 stars',
  'Rate 3½ stars',
  'Rate 4 stars',
  'Rate 4½ stars',
  'Rate 5 stars',
];

/** The strip as an assistive technology finds it, rather than by geometry. */
const group = () => screen.getByRole('group', { name: 'Your rating' });

/** One segment as an assistive technology finds it: by what it says it does. */
const named = (name: string) => screen.getByRole('button', { name });

describe('RatingPicker — reaching it with Tab', () => {
  it('puts all ten segments in the tab order, left to right', async () => {
    // Story 24. The prototype's hit areas were bare `<div onClick>`s, which no
    // amount of tabbing ever reaches; #59 made them buttons, and this is the
    // proof that nothing since has taken them back out of the tab order.
    const user = userEvent.setup();
    renderPicker({ value: 60 });

    for (let nth = 1; nth <= 10; nth += 1) {
      await user.tab();
      expect(document.activeElement).toBe(segment(nth));
    }
  });

  it('lets focus leave the strip again on the next Tab', async () => {
    const user = userEvent.setup();
    renderPicker({ value: 60 });

    for (let nth = 1; nth <= 10; nth += 1) {
      await user.tab();
    }
    await user.tab();

    expect(strip().contains(document.activeElement)).toBe(false);
  });
});

describe('RatingPicker — the Rating preview under focus', () => {
  it('previews exactly what hovering the same segment previews', async () => {
    // Story 25: the keyboard user gets the feedback the mouse user gets, not a
    // lesser version of it. Same segment, same three fills.
    const user = userEvent.setup();
    renderPicker({ value: null });

    fireEvent.mouseEnter(segment(7));
    const hovered = [fillOf(3), fillOf(4), fillOf(5)];
    fireEvent.mouseLeave(strip());

    for (let nth = 1; nth <= 7; nth += 1) {
      await user.tab();
    }

    expect([fillOf(3), fillOf(4), fillOf(5)]).toEqual(hovered);
    expect(fillOf(4)).toBe('50%');
  });

  it('writes nothing while focus is only passing through', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderPicker({ value: 40, onChange });

    await user.tab();
    await user.tab();
    await user.tab();

    expect(onChange).not.toHaveBeenCalled();
  });

  it('keeps the label on the stored value throughout, as a hover does', async () => {
    // The preview is a fill, not a reading. Nothing outside the molecule ever
    // sees an uncommitted rating, and the one number on screen still says what
    // the database says.
    const user = userEvent.setup();
    renderPicker({ value: 80 });

    await user.tab();
    await user.tab();

    expect(fillOf(4)).toBe('0%');
    expect(screen.getByText('8.0 / 10')).toBeTruthy();
  });
});

describe('RatingPicker — leaving the strip with the keyboard', () => {
  it('follows focus from one segment to the next without restoring', async () => {
    // Story 30's other half, and the reason a bare blur is not enough: a Tab
    // from segment 3 to segment 4 blurs a segment without leaving the strip,
    // and the preview has to survive it.
    const user = userEvent.setup();
    renderPicker({ value: 80 });

    for (let nth = 1; nth <= 3; nth += 1) {
      await user.tab();
    }
    expect(fillOf(2)).toBe('50%');

    await user.tab();

    expect(fillOf(2)).toBe('100%');
    expect(fillOf(4)).toBe('0%');
  });

  it('restores the stored value when focus leaves the strip entirely', async () => {
    // Story 30: a stale preview must not outlive the tab away.
    const user = userEvent.setup();
    renderPicker({ value: 80 });

    for (let nth = 1; nth <= 3; nth += 1) {
      await user.tab();
    }
    expect(fillOf(4)).toBe('0%');

    for (let nth = 4; nth <= 11; nth += 1) {
      await user.tab();
    }

    expect(fillOf(4)).toBe('100%');
    expect(fillOf(5)).toBe('0%');
  });

  it('restores it when focus lands on something outside the picker', async () => {
    // The same exit, but reached by clicking away rather than by tabbing off
    // the end — a real element takes the focus, so the strip is left with a
    // neighbour to name rather than with nothing. Both are leaving.
    const user = userEvent.setup();
    render(
      <ThemeProvider theme={theme}>
        <RatingPicker value={80} onChange={() => undefined} />
        <button type="button">Play</button>
      </ThemeProvider>
    );

    // The neighbour is drawn last, so the ten segments are still buttons 1-10.
    // The focus is real rather than a fired event — it is what gives the click
    // away something to blur from — and `act` is what flushes the preview it
    // sets, since a bare `.focus()` renders no sooner than the next act.
    act(() => segment(3).focus());
    expect(fillOf(4)).toBe('0%');

    await user.click(screen.getByRole('button', { name: 'Play' }));

    expect(fillOf(4)).toBe('100%');
    expect(fillOf(5)).toBe('0%');
  });

  it('gives an unrated picker its empty stars back when focus leaves', async () => {
    const user = userEvent.setup();
    renderPicker({ value: null });

    for (let nth = 1; nth <= 6; nth += 1) {
      await user.tab();
    }
    expect(fillOf(3)).toBe('100%');

    for (let nth = 7; nth <= 11; nth += 1) {
      await user.tab();
    }

    expect(fillOf(1)).toBe('0%');
    expect(fillOf(3)).toBe('0%');
  });
});

describe('RatingPicker — Enter and Space', () => {
  it('sets the focused segment’s rating on Enter', async () => {
    // Story 26. The control behaves like the button it is.
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    // Focusing a *named* segment is the point of these four tests, so they
    // reach for it directly rather than tabbing to it — and `act` flushes the
    // Rating preview that landing there sets.
    act(() => segment(7).focus());
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith(70);
  });

  it('sets it on Space too', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    act(() => segment(4).focus());
    await user.keyboard(' ');

    expect(onChange).toHaveBeenCalledWith(40);
  });

  it('clears from the keyboard exactly as a click does', async () => {
    // The clear is not a mouse-only gesture: the segment holding the value
    // asks for `null` however it is pressed.
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderPicker({ value: 70, onChange });

    act(() => segment(7).focus());
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('emits once per press, not once per key event', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderPicker({ value: null, onChange });

    act(() => segment(10).focus());
    await user.keyboard('{Enter}');

    expect(asked(onChange)).toEqual([100]);
  });
});

describe('RatingPicker — what each segment says it does', () => {
  it('names every segment for the rating it would set', () => {
    // Story 27: a screen-reader user knows what they are about to commit
    // before they commit it — half-stars included, and worded so that
    // "Rate 1 star" is not read out as "Rate 1 stars".
    renderPicker({ value: null });

    SEGMENT_LABELS.forEach((label, index) => {
      expect(named(label)).toBe(segment(index + 1));
    });
  });

  it('names the segment holding the current value "Clear rating" instead', () => {
    // Story 28: the clear stops being a trick you have to know.
    renderPicker({ value: 70 });

    expect(named('Clear rating')).toBe(segment(7));
    expect(screen.queryByRole('button', { name: 'Rate 3½ stars' })).toBeNull();
  });

  it('leaves every other segment naming what it would set', () => {
    renderPicker({ value: 70 });

    expect(named('Rate 3 stars')).toBe(segment(6));
    expect(named('Rate 4 stars')).toBe(segment(8));
    expect(
      screen.getAllByRole('button', { name: 'Clear rating' })
    ).toHaveLength(1);
  });

  it('moves the "Clear rating" label with the value', () => {
    const { rerender } = renderPicker({ value: 70 });
    expect(named('Clear rating')).toBe(segment(7));

    rerender(picker({ value: 20 }));

    expect(named('Clear rating')).toBe(segment(2));
    expect(named('Rate 3½ stars')).toBe(segment(7));
  });

  it('offers no clear at all on an unrated movie', () => {
    // Nothing to clear, so no segment claims it can.
    renderPicker({ value: null });

    expect(screen.queryByRole('button', { name: 'Clear rating' })).toBeNull();
  });

  it('offers no clear for a stored zero either', () => {
    // A seeded 0 is a rating this picker can read and has no segment to write,
    // so no segment can honestly offer to clear it — the first one still says
    // it would set half a star, which is what it does.
    renderPicker({ value: 0 });

    expect(screen.queryByRole('button', { name: 'Clear rating' })).toBeNull();
    expect(named('Rate ½ a star')).toBe(segment(1));
  });

  it('keeps the labels on the stored value while a preview is showing', () => {
    // The **Rating preview** is uncommitted, so it must not start renaming the
    // clear onto a segment that would not clear anything.
    renderPicker({ value: 70 });

    fireEvent.mouseEnter(segment(2));

    expect(named('Clear rating')).toBe(segment(7));
    expect(named('Rate 1 star')).toBe(segment(2));
  });
});

describe('RatingPicker — the strip as a group', () => {
  it('announces the ten buttons as a group called "Your rating"', () => {
    // Story 29: ten adjacent buttons arrive with a context rather than as loose
    // furniture. The name matches the field label the prototype's MovieForm
    // already prints above the picker.
    renderPicker({ value: 80 });

    expect(group()).toBeTruthy();
    for (let nth = 1; nth <= 10; nth += 1) {
      expect(group().contains(segment(nth))).toBe(true);
    }
  });

  it('puts the group on the strip itself, adding no box of its own', () => {
    // The pixel guard for this issue: semantics only. If the group were a new
    // wrapper rather than the existing strip, the layout would have changed.
    renderPicker({ value: 80 });

    expect(group()).toBe(strip());
    expect(getComputedStyle(group()).gap).toBe('5px');
  });
});

/**
 * 26 — TMDB ratings (issue #371): while the household has not rated a film, the
 * picker can be handed a **placeholder** — TMDB's rating, as a percent — and a
 * `placeholderTag`. It draws accent stars at the placeholder and reads
 * `x / 10 <tag>` where `Not rated` would be. It is a placeholder and nothing
 * more: a click always sets the household's own value, and only a held `value` is ever offered as a clear.
 */
describe('RatingPicker — the placeholder', () => {
  /** `colors.accent`, as the browser resolves it. */
  const ACCENT = 'rgb(217, 122, 78)';

  /** The ink one star's filled share is drawn in: its `currentColor`. */
  const inkOf = (nth: number) => getComputedStyle(drawnStar(nth)).color;

  /** Everything the label beside the stars reads. */
  const label = () => group().parentElement?.textContent ?? '';

  it('draws accent stars at the placeholder while the value is null', () => {
    renderPicker({ value: null, placeholder: 70, placeholderTag: 'TMDB' });

    expect(fillOf(3)).toBe('100%');
    expect(fillOf(4)).toBe('50%');
    expect(fillOf(5)).toBe('0%');
    expect(inkOf(1)).toBe(ACCENT);
  });

  it('reads the placeholder out of ten with its tag, where Not rated was', () => {
    renderPicker({ value: null, placeholder: 70, placeholderTag: 'TMDB' });

    expect(label()).toContain('7.0 / 10');
    expect(screen.getByText('TMDB')).toBeTruthy();
    expect(screen.queryByText(/not rated/i)).toBeNull();
  });

  it('draws no placeholder face once a value is set', () => {
    renderPicker({ value: 80, placeholder: 70, placeholderTag: 'TMDB' });

    expect(fillOf(4)).toBe('100%');
    expect(fillOf(5)).toBe('0%');
    expect(inkOf(1)).toBe(ACCENT);
    expect(screen.getByText('8.0 / 10')).toBeTruthy();
    expect(screen.queryByText('TMDB')).toBeNull();
  });

  it('emits the placeholder’s value from its own segment, never null', () => {
    // Adopting TMDB's rating is one click on the star it already shows — and
    // that click sets it; there is nothing of the household's to clear.
    const onChange = vi.fn();
    renderPicker({
      value: null,
      placeholder: 70,
      placeholderTag: 'TMDB',
      onChange,
    });

    fireEvent.click(segment(7));

    expect(asked(onChange)).toEqual([70]);
  });

  it('sets the household rating from any other segment too', () => {
    const onChange = vi.fn();
    renderPicker({
      value: null,
      placeholder: 70,
      placeholderTag: 'TMDB',
      onChange,
    });

    fireEvent.click(segment(9));
    fireEvent.click(segment(2));

    expect(asked(onChange)).toEqual([90, 20]);
  });

  it('names no segment Clear rating over a placeholder', () => {
    renderPicker({ value: null, placeholder: 70, placeholderTag: 'TMDB' });

    expect(screen.queryByRole('button', { name: 'Clear rating' })).toBeNull();
    expect(named('Rate 3½ stars')).toBe(segment(7));
  });

  it('names Clear rating on the value’s segment alone when both are held', () => {
    renderPicker({ value: 40, placeholder: 70, placeholderTag: 'TMDB' });

    expect(
      screen.getAllByRole('button', { name: 'Clear rating' })
    ).toHaveLength(1);
    expect(named('Clear rating')).toBe(segment(4));
    expect(named('Rate 3½ stars')).toBe(segment(7));
  });

  it('previews a hover in the accent', () => {
    renderPicker({ value: null, placeholder: 70, placeholderTag: 'TMDB' });

    fireEvent.mouseEnter(segment(9));

    expect(fillOf(5)).toBe('50%');
    expect(inkOf(5)).toBe(ACCENT);
    expect(inkOf(1)).toBe(ACCENT);
  });

  it('gives the placeholder back when the pointer leaves', () => {
    renderPicker({ value: null, placeholder: 70, placeholderTag: 'TMDB' });

    fireEvent.mouseEnter(segment(9));
    fireEvent.mouseLeave(strip());

    expect(fillOf(4)).toBe('50%');
    expect(fillOf(5)).toBe('0%');
    expect(inkOf(1)).toBe(ACCENT);
  });

  it('brings the placeholder back when the value is cleared', () => {
    const { rerender } = renderPicker({
      value: 80,
      placeholder: 70,
      placeholderTag: 'TMDB',
    });
    expect(screen.queryByText('TMDB')).toBeNull();

    rerender(picker({ value: null, placeholder: 70, placeholderTag: 'TMDB' }));

    expect(label()).toContain('7.0 / 10');
    expect(screen.getByText('TMDB')).toBeTruthy();
    expect(fillOf(4)).toBe('50%');
  });

  it('reads Not rated over empty stars with a null placeholder', () => {
    renderPicker({ value: null, placeholder: null, placeholderTag: 'TMDB' });

    expect(screen.getByText(/not rated/i)).toBeTruthy();
    expect(screen.queryByText('TMDB')).toBeNull();
    expect(fillOf(1)).toBe('0%');
  });
});

/**
 * 82, Precise ratings, Phase 2 (issue #772): the picker fills through
 * `starFill`, the one rule `StarRating` draws by, so an unrounded TMDB
 * placeholder is drawn at its exact value rather than rounded to a whole
 * percent of a star.
 */
describe('RatingPicker: the fill through starFill', () => {
  /** One star's fill as a number, so a fraction can be read to a tolerance. */
  const fillNumber = (nth: number) => parseFloat(fillOf(nth));

  it('draws an unrounded placeholder exactly: 53.5 fills 67.5% of the third star', () => {
    renderPicker({ value: null, placeholder: 53.5, placeholderTag: 'TMDB' });

    expect(fillNumber(2)).toBe(100);
    expect(fillNumber(3)).toBeCloseTo(67.5, 6);
    expect(fillNumber(4)).toBe(0);
  });
});

/**
 * 82, Precise ratings, Phase 3 (issue #773): the picker prints the **Score
 * label** out of ten, and an unrated film's TMDB placeholder fills to the
 * exact score and reads it unrounded, so a 7.4 is no longer drawn as a 7.
 */
describe('RatingPicker: the Score label out of ten', () => {
  /** Everything the label beside the stars reads. */
  const label = () => group().parentElement?.textContent ?? '';

  /** One star's fill as a number, so a fraction can be read to a tolerance. */
  const fillNumber = (nth: number) => parseFloat(fillOf(nth));

  it('reads a household 3½ stars as 7.0 / 10', () => {
    renderPicker({ value: 70 });

    expect(screen.getByText('7.0 / 10')).toBeTruthy();
  });

  it('reads Not rated for an unrated film with no placeholder', () => {
    renderPicker({ value: null, placeholder: null, placeholderTag: 'TMDB' });

    expect(screen.getByText('Not rated')).toBeTruthy();
  });

  it('fills an unrated film to the exact TMDB score and reads 7.4 / 10 TMDB', () => {
    renderPicker({ value: null, placeholder: 74, placeholderTag: 'TMDB' });

    expect(fillNumber(3)).toBe(100);
    expect(fillNumber(4)).toBeCloseTo(70, 6);
    expect(fillNumber(5)).toBe(0);
    expect(label()).toContain('7.4 / 10 TMDB');
  });
});
