import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { ComponentProps } from 'react';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  within,
} from '@testing-library/react';
import { ThemeProvider } from 'styled-components';

import { EpisodeRow } from './EpisodeRow';
import { theme } from '@/styles/theme';
import {
  normCss,
  resolvedStyle,
} from '@/test-support/resolvedStyle/resolvedStyle';
import { tickClock } from '@/test-support/tickClock/tickClock';
import { EXIT_MS } from '@/hooks/useExit/useExit';

/**
 * 22 — Series (TV), Phase 3 (issue #193): `mol.EpisodeRow` 1:1.
 *
 * One **Episode** on the **Season page**: a 168px 16:9 thumbnail in the
 * series' gradient with a resume bar along its foot while the episode is part
 * watched (and a play glyph on hover), then the `S02E04` code and the title —
 * _Untitled episode_ when there is none — over the air date and the **Resume
 * label**, then the **Watched button**.
 *
 * The props are the prototype's: `episode { season, number, title, airDate,
 * status, progress, resumeLabel, g1, g2 }`, with `title`, `airDate` and
 * `resumeLabel` nullable, since the mapper has already decided what is
 * missing; and `onOpen` and `onToggleWatched`.
 *
 * The row is a **Card** on `PosterCard`'s pattern: `role="button"`, one tab
 * stop named for its code and title, opened by a click, Enter or Space. The
 * button is a **Control** and a tab stop of its own, named _Watched · S02E04_
 * and `aria-pressed` when the episode is watched; it only marks: no click or
 * key on it ever opens the row.
 */

type Episode = ComponentProps<typeof EpisodeRow>['episode'];
type MenuItems = ComponentProps<typeof EpisodeRow>['menuItems'];

const G1 = '#1f2a3a';
const G2 = '#3a6a8a';

function makeEpisode(overrides: Partial<Episode> = {}): Episode {
  return {
    season: 2,
    number: 4,
    title: 'The Harvest',
    airDate: 'Mar 4, 2019',
    status: 'unwatched',
    progress: 0,
    resumeLabel: null,
    g1: G1,
    g2: G2,
    ...overrides,
  };
}

function renderRow(
  overrides: {
    episode?: Partial<Episode>;
    onOpen?: () => void;
    onToggleWatched?: () => void;
    menuItems?: MenuItems;
  } = {}
) {
  return render(
    <ThemeProvider theme={theme}>
      <EpisodeRow
        episode={makeEpisode(overrides.episode)}
        onOpen={overrides.onOpen ?? (() => undefined)}
        onToggleWatched={overrides.onToggleWatched ?? (() => undefined)}
        menuItems={
          overrides.menuItems ?? [
            { label: 'Mark as watched', onSelect: () => undefined },
          ]
        }
      />
    </ThemeProvider>
  );
}

/** The row — one button, named for its code. */
function row(): HTMLElement {
  return screen.getByRole('button', { name: /^S02E04\b/ });
}

/** The Watched button, by the one name it carries in every state. */
function watchedButton(): HTMLElement {
  return screen.getByRole('button', { name: 'Watched · S02E04' });
}

/** What the Watched button's ring is painted with. */
function ringFill(): string {
  return resolvedStyle(watchedButton()).background ?? '';
}

/** The 16:9 thumbnail — the row's first child. */
function thumbnail(): HTMLElement {
  const first = row().firstElementChild;
  if (first === null) throw new Error('the row has no thumbnail');
  return first as HTMLElement;
}

describe('EpisodeRow — what it reads', () => {
  it('reads the S02E04 code and the title', () => {
    renderRow();

    expect(within(row()).getByText('S02E04')).toBeDefined();
    expect(within(row()).getByText('The Harvest')).toBeDefined();
  });

  it('pads the code to two digits and leaves a two-digit number alone', () => {
    renderRow({ episode: { season: 1, number: 12 } });

    expect(screen.getByText('S01E12')).toBeDefined();
  });

  it('reads Untitled episode when there is no title', () => {
    renderRow({ episode: { title: null } });

    expect(within(row()).getByText('Untitled episode')).toBeDefined();
  });

  it('is named for its code and title, so the row has one clear name', () => {
    renderRow();

    expect(row().getAttribute('aria-label') ?? '').toMatch(
      /S02E04.*The Harvest/
    );
  });

  it('draws the air date under the title when it has one', () => {
    renderRow({ episode: { airDate: 'Mar 4, 2019' } });

    expect(within(row()).getByText('Mar 4, 2019')).toBeDefined();
  });

  it('draws no air date when there is none', () => {
    renderRow({ episode: { airDate: null } });

    expect(screen.queryByText(/\b(19|20)\d\d\b/)).toBeNull();
  });
});

describe('EpisodeRow — the resume bar and label', () => {
  it('draws neither for an episode nobody has started', () => {
    renderRow({ episode: { progress: 0, resumeLabel: null } });

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/^Resume/)).toBeNull();
  });

  it('draws the bar on the thumbnail and the Resume label for one part watched', () => {
    renderRow({
      episode: {
        status: 'in-progress',
        progress: 25,
        resumeLabel: 'Resume · 11:00 of 44:00',
      },
    });

    const bar = within(thumbnail()).getByRole('progressbar');
    expect(bar.getAttribute('aria-valuenow')).toBe('25');
    expect(screen.getByText('Resume · 11:00 of 44:00')).toBeDefined();
  });

  it('draws neither for a watched episode', () => {
    renderRow({
      episode: { status: 'watched', progress: 0, resumeLabel: null },
    });

    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByText(/^Resume/)).toBeNull();
  });
});

describe('EpisodeRow — the thumbnail', () => {
  it('is a 168px 16:9 frame', () => {
    renderRow();

    const style = resolvedStyle(thumbnail());
    expect(style.width).toBe('168px');
    expect(style['aspect-ratio']).toBe(normCss('16 / 9'));
  });

  it('paints the series’ gradient', () => {
    renderRow();

    const painted = [
      thumbnail(),
      ...Array.from(thumbnail().querySelectorAll('*')),
    ]
      .map((element) => {
        const computed = window.getComputedStyle(element);
        return `${computed.backgroundImage} ${computed.background}`;
      })
      .some((bg) => bg.includes('linear-gradient'));
    expect(painted).toBe(true);
  });
});

/**
 * 23 — Enrichment, Phase 6 (issue #209): the row gains `episode.stillUrl?`.
 * With one, the thumbnail draws the still where it drew the gradient — the
 * **Gradient fallback** under it, `PosterCard`'s precedent; without one it is
 * the gradient alone. The play glyph and the resume bar still sit over it.
 */
describe('EpisodeRow — the still', () => {
  const STILL = '/api/images/the-hollow-coast-2018/season-02/S02E04.still.jpg';

  /** Every background the thumbnail and its descendants paint. */
  const paints = () =>
    [thumbnail(), ...Array.from(thumbnail().querySelectorAll('*'))].map(
      (element) => {
        const computed = window.getComputedStyle(element);
        return `${computed.backgroundImage} ${computed.background}`;
      }
    );

  it('draws the still in the thumbnail when the episode has one', () => {
    renderRow({ episode: { stillUrl: STILL } as Partial<Episode> });

    expect(thumbnail().querySelector(`img[src="${STILL}"]`)).not.toBeNull();
    expect(paints().some((bg) => bg.includes('linear-gradient'))).toBe(true);
  });

  it('keeps the resume bar over the still', () => {
    renderRow({
      episode: { stillUrl: STILL, status: 'in-progress', progress: 40 },
    });

    expect(within(thumbnail()).getByRole('progressbar')).toBeDefined();
    expect(thumbnail().querySelector(`img[src="${STILL}"]`)).not.toBeNull();
  });
});

describe('EpisodeRow — opening it', () => {
  it('is one tab stop with the button role', () => {
    renderRow();

    expect(row().getAttribute('tabindex')).toBe('0');
    row().focus();
    expect(document.activeElement).toBe(row());
  });

  it('calls onOpen when it is clicked', () => {
    const onOpen = vi.fn();
    renderRow({ onOpen });

    fireEvent.click(row());

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('calls onOpen when Enter is pressed on it', () => {
    const onOpen = vi.fn();
    renderRow({ onOpen });

    fireEvent.keyDown(row(), { key: 'Enter' });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('calls onOpen when Space is pressed on it', () => {
    const onOpen = vi.fn();
    renderRow({ onOpen });

    fireEvent.keyDown(row(), { key: ' ' });

    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('ignores any other key', () => {
    const onOpen = vi.fn();
    renderRow({ onOpen });

    fireEvent.keyDown(row(), { key: 'ArrowRight' });

    expect(onOpen).not.toHaveBeenCalled();
  });
});

/**
 * 88, Watched edit, Phase 2 (issue #823): the mark is the round
 * **Watched button**, and the row reads the episode's `status` rather than
 * working it out from the percent. The button's own faces are
 * `WatchedButton`'s suite's to prove.
 */
describe('EpisodeRow: the Watched button', () => {
  it.each([
    ['unwatched', 0, 'false', 'Mark as watched'],
    ['in-progress', 25, 'false', 'In progress, click to mark watched'],
    ['watched', 0, 'true', 'Watched, click to mark unwatched'],
  ] as const)(
    'says the episode is %s',
    (status, progress, pressed, tooltip) => {
      renderRow({ episode: { status, progress } });

      expect(watchedButton().getAttribute('aria-pressed')).toBe(pressed);
      expect(watchedButton().getAttribute('title')).toBe(tooltip);
    }
  );

  it('fills its ring as far as the episode was watched', () => {
    renderRow({ episode: { status: 'in-progress', progress: 25 } });

    expect(ringFill()).toContain(`${theme.colors.accent} 25%`);
  });

  it('is in progress at the very end, its ring and Resume line agreeing', () => {
    renderRow({
      episode: {
        status: 'in-progress',
        progress: 100,
        resumeLabel: 'Resume · 44:00 of 44:00',
      },
    });

    expect(watchedButton().getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
    expect(ringFill()).toContain(`${theme.colors.accent} 100%`);
    expect(screen.getByText('Resume · 44:00 of 44:00')).toBeDefined();
    expect(within(thumbnail()).getByRole('progressbar')).toBeDefined();
  });

  it('draws an empty ring and keeps the Resume line when the length is unknown', () => {
    renderRow({
      episode: {
        status: 'in-progress',
        progress: 0,
        resumeLabel: 'Resume · 11:00',
      },
    });

    expect(watchedButton().getAttribute('title')).toBe(
      'In progress, click to mark watched'
    );
    expect(ringFill()).toContain(`${theme.colors.accent} 0%`);
    expect(screen.getByText('Resume · 11:00')).toBeDefined();
  });

  it('is a tab stop of its own, apart from the row', () => {
    renderRow();

    expect(watchedButton().tabIndex).toBe(0);
    watchedButton().focus();

    expect(document.activeElement).toBe(watchedButton());
    expect(watchedButton()).not.toBe(row());
  });

  it('calls onToggleWatched and never onOpen when it is clicked', () => {
    const onOpen = vi.fn();
    const onToggleWatched = vi.fn();
    renderRow({ onOpen, onToggleWatched });

    fireEvent.click(watchedButton());

    expect(onToggleWatched).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])(
    'keeps %s for itself: the row stays shut and the key still presses it',
    (_label, key) => {
      const onOpen = vi.fn();
      renderRow({ onOpen });

      // `false` would mean the key's default, the button's own press, is gone.
      const pressSurvives = fireEvent.keyDown(watchedButton(), { key });

      expect(pressSurvives).toBe(true);
      expect(onOpen).not.toHaveBeenCalled();
    }
  );
});

/**
 * The two vocabularies, read through the cascade `resolvedStyle` runs, since
 * jsdom computes no `:hover`, `:active` or `:focus-visible`. The row is a
 * **Row card** (issue #902): shadow and edge, no travel and no change of fill;
 * the button is a **Control**: `controlStates('scale(.92)')`.
 */
describe('EpisodeRow — hover, press and keyboard focus', () => {
  const c = theme.colors;
  const REST = normCss('0 6px 20px rgba(0,0,0,.35)');
  const RAISED = normCss('0 14px 34px rgba(0,0,0,.5)');

  it('rests on the Card shadow, and eases it and the edge at durHover', () => {
    renderRow();

    const resting = resolvedStyle(row());
    const { durHover, easeOut } = theme.motion;
    expect(resting['box-shadow']).toBe(REST);
    for (const property of ['box-shadow', 'border-color']) {
      expect(resting.transition).toContain(
        normCss(`${property} ${durHover} ${easeOut}`)
      );
    }
  });

  it('deepens its shadow and draws the accent line under the pointer', () => {
    renderRow();

    const hover = resolvedStyle(row(), { hover: true });
    expect(hover['box-shadow']).toBe(RAISED);
    expect(hover['border-color']).toBe(normCss(c.accentLine));
  });

  it('returns to the resting shadow on press, in durInstant', () => {
    renderRow();

    const press = resolvedStyle(row(), { hover: true, active: true });
    expect(press['box-shadow']).toBe(REST);
    expect(press['transition-duration']).toBe(theme.motion.durInstant);
  });

  it.each([
    ['at rest', {}],
    ['pointed at', { hover: true }],
    ['focused', { focusVisible: true }],
    ['pressed', { hover: true, active: true }],
    ['pressed from the keyboard', { focusVisible: true, active: true }],
  ])('never moves: no transform %s', (_, state) => {
    renderRow();

    expect(resolvedStyle(row(), state).transform).toBeUndefined();
  });

  it('never recolours the row’s fill on hover', () => {
    renderRow();

    const resting = resolvedStyle(row());
    const hover = resolvedStyle(row(), { hover: true });
    expect(hover.background ?? hover['background-color']).toBe(
      resting.background ?? resting['background-color']
    );
  });

  it('draws the Card outline clear of the row under Tab', () => {
    renderRow();

    const focus = resolvedStyle(row(), { focusVisible: true });
    expect(focus.outline).toBe(normCss(`2px solid ${c.focusRing}`));
    expect(focus['outline-offset']).toBe('4px');
  });

  it('presses the Watched button to scale(.92) in 60ms', () => {
    renderRow();

    const press = resolvedStyle(watchedButton(), { hover: true, active: true });
    expect(press.transform).toBe(normCss('scale(.92)'));
    expect(press['transition-duration']).toBe('60ms');
  });

  it('rings the Watched button with the 3px focus ring under Tab', () => {
    renderRow();

    const focus = resolvedStyle(watchedButton(), { focusVisible: true });
    expect(focus['box-shadow']).toBe(normCss(`0 0 0 3px ${c.focusRing}`));
  });
});

/**
 * Library audit (issue #464): a thumbnail whose `stillUrl` names a file that
 * no longer exists used to draw a broken image. A still that fails to load now
 * falls back to what a still-less row draws: the series' gradient alone, the
 * resume bar still over it.
 */
describe('EpisodeRow: a still that fails to load', () => {
  const MISSING_STILL =
    '/api/images/the-hollow-coast-2018/season-02/S02E04.still.jpg';

  /** Every background the thumbnail and its descendants paint. */
  const paints = () =>
    [thumbnail(), ...Array.from(thumbnail().querySelectorAll('*'))].map(
      (element) => {
        const computed = window.getComputedStyle(element);
        return `${computed.backgroundImage} ${computed.background}`;
      }
    );

  /** Fails the row's still the way the browser does when the file is gone. */
  function failStill(container: HTMLElement) {
    const img = container.querySelector(`img[src="${MISSING_STILL}"]`);
    if (img === null) {
      throw new Error('the thumbnail loads no <img> of its still to fail');
    }
    fireEvent.error(img);
  }

  it('draws the series’ gradient alone once its still fails', () => {
    const { container } = renderRow({
      episode: { stillUrl: MISSING_STILL } as Partial<Episode>,
    });

    failStill(container);

    expect(container.querySelector(`img[src="${MISSING_STILL}"]`)).toBeNull();
    expect(paints().some((bg) => bg.includes(MISSING_STILL))).toBe(false);
    expect(paints().some((bg) => bg.includes('linear-gradient'))).toBe(true);
  });

  it('keeps the resume bar over the gradient once its still fails', () => {
    const { container } = renderRow({
      episode: {
        stillUrl: MISSING_STILL,
        status: 'in-progress',
        progress: 40,
      },
    });

    failStill(container);

    expect(within(thumbnail()).getByRole('progressbar')).toBeDefined();
  });
});

/**
 * 88, Watched edit, Phase 3 (issue #825): the **Episode menu**, a ⋯ after the
 * Watched button. The row draws the `menuItems` it is given; which items an
 * episode offers is the feature's to decide.
 */
describe('EpisodeRow: the Episode menu', () => {
  const more = () => screen.getByRole('button', { name: 'More for S02E04' });
  const item = (name = 'Mark as watched') =>
    screen.getByRole('menuitem', { name });

  /** Opens it the way a keyboard user does: focus the ⋯, then press it. */
  function openMenu() {
    more().focus();
    fireEvent.click(more());
  }

  it('is a ⋯ of its own tab stop that says it opens a menu, shut at first', () => {
    renderRow();

    expect(within(row()).getByRole('button', { name: 'More for S02E04' })).toBe(
      more()
    );
    expect(more().tabIndex).toBe(0);
    expect(more().getAttribute('title')).toBe('More for this episode');
    expect(more().getAttribute('aria-haspopup')).toBe('menu');
    expect(more().getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('opens on the items it was given, in order, and opens no episode', () => {
    const onOpen = vi.fn();
    renderRow({
      onOpen,
      menuItems: [
        { label: 'Mark as watched', onSelect: () => undefined },
        { label: 'Start over (clear progress)', onSelect: () => undefined },
      ],
    });

    openMenu();

    expect(more().getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getAllByRole('menuitem').map((entry) => entry.textContent)
    ).toEqual(['Mark as watched', 'Start over (clear progress)']);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('does the item’s own work, shuts, and gives focus back to the ⋯', () => {
    const onOpen = vi.fn();
    const onToggleWatched = vi.fn();
    const onSelect = vi.fn();
    renderRow({
      onOpen,
      onToggleWatched,
      menuItems: [{ label: 'Mark as watched', onSelect }],
    });
    openMenu();

    fireEvent.click(item());

    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onToggleWatched).not.toHaveBeenCalled();
    expect(onOpen).not.toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(more());
  });

  it.each([
    ['Enter', 'Enter'],
    ['Space', ' '],
  ])(
    'keeps %s from the row on the ⋯ and on an item, and the key still presses them',
    (_label, key) => {
      const onOpen = vi.fn();
      renderRow({ onOpen });

      // `false` would mean the key's default, the button's own press, is gone.
      expect(fireEvent.keyDown(more(), { key })).toBe(true);
      openMenu();
      expect(fireEvent.keyDown(item(), { key })).toBe(true);

      expect(onOpen).not.toHaveBeenCalled();
    }
  );

  it('opens no episode when the panel is pressed beside its items', () => {
    const onOpen = vi.fn();
    renderRow({ onOpen });
    openMenu();

    fireEvent.click(screen.getByRole('menu'));

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('shuts on Escape and gives focus back to the ⋯', () => {
    renderRow();
    openMenu();
    expect(document.activeElement).toBe(item());

    fireEvent.keyDown(item(), { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(document.activeElement).toBe(more());
  });

  it('answers the pointer as ever while it is open, still above its neighbours', () => {
    renderRow();
    const shut = resolvedStyle(row(), { hover: true });
    openMenu();

    const open = resolvedStyle(row(), { hover: true });
    expect(open['box-shadow']).toBe(shut['box-shadow']);
    expect(open.transform).toBeUndefined();
    expect(Number(open['z-index'])).toBeGreaterThan(Number(shut['z-index']));
  });

  it('stands above its neighbours while it is open, and only then', async () => {
    renderRow();
    const height = () => Number(resolvedStyle(row())['z-index'] ?? 0);
    const shut = height();

    openMenu();

    expect(resolvedStyle(row()).position).toBe('relative');
    expect(height()).toBeGreaterThan(shut);

    fireEvent.keyDown(item(), { key: 'Escape' });
    await waitFor(() => expect(height()).toBe(shut));
  });
});

/**
 * 93, Motion, Phase 7 (issue #905): the menu says it is closed the moment it
 * closes, while its panel still folds back over the rows below. The row holds
 * its place above them until the panel has gone, and no longer.
 */
describe('EpisodeRow: while its menu leaves', () => {
  const height = () => Number(resolvedStyle(row())['z-index'] ?? 0);
  /** Every panel drawn, a leaving one among them. */
  const panels = () => document.querySelectorAll('[role="menu"]').length;
  const toggle = () =>
    fireEvent.click(screen.getByRole('button', { name: 'More for S02E04' }));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('stays above its neighbours until the panel has gone, and no longer', () => {
    renderRow();
    const shut = height();
    toggle();
    const raised = height();
    expect(raised).toBeGreaterThan(shut);

    toggle();
    expect([panels(), height()]).toEqual([1, raised]);

    tickClock(EXIT_MS - 1);
    expect([panels(), height()]).toEqual([1, raised]);

    tickClock(1);
    expect([panels(), height()]).toEqual([0, shut]);
  });

  it('stays there when the menu is opened again meanwhile', () => {
    renderRow();
    toggle();
    const raised = height();
    toggle();
    tickClock(EXIT_MS - 1);
    expect(height()).toBe(raised);

    toggle();
    tickClock(EXIT_MS);

    expect([panels(), height()]).toEqual([1, raised]);
  });
});
