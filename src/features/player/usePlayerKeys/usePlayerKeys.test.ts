import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  act,
  createEvent,
  fireEvent,
  renderHook,
} from '@testing-library/react';

import { usePlayerKeys } from './usePlayerKeys';

/**
 * 10 — Video player, Phase 8 (issue #91).
 *
 * The keyboard map: Space and K play and pause, ←/→ move the film ±10s, ↑/↓
 * change the volume, M mutes, C toggles captions, F fills the screen and Escape
 * leaves.
 *
 * **The hook holds no state and moves nothing itself.** It is handed the same
 * handlers the buttons are handed, and calls them — that is story 31, and it is
 * the difference between a keyboard map and a second player that drifts from
 * the first one. So what is asserted here is which handler each key reaches and
 * with what, plus the two rules a listener bound to the whole window has to
 * obey: it must not fire while someone is typing, and it must be gone the
 * moment the player is.
 *
 * That the handlers are the *same objects* the chrome was given is asserted
 * where both can be seen at once — in `Player.test.tsx`, through the film
 * moving and the same **Watch tick** going out on the wire.
 */

/** What the ±10s buttons move the film by, and therefore what ←/→ move it by. */
const SKIP_SECONDS = 10;

/** How far ↑/↓ move the volume — a tenth, so ten presses cross the range. */
const VOLUME_STEP = 0.1;

/** The level the film is at in these tests, mid-range so both arrows have room. */
const VOLUME = 0.5;

type Keys = Parameters<typeof usePlayerKeys>[0];

function renderKeys(overrides: Partial<Keys> = {}) {
  const handlers = {
    onTogglePlay: vi.fn(),
    onSkip: vi.fn<(deltaSeconds: number) => void>(),
    onVolumeChange: vi.fn<(value: number) => void>(),
    onToggleMute: vi.fn(),
    onToggleSubtitles: vi.fn() as (() => void) | null,
    onToggleFullscreen: vi.fn(),
    onLeave: vi.fn(),
  };
  const view = renderHook((props: Keys) => usePlayerKeys(props), {
    initialProps: {
      volume: VOLUME,
      onNextAudioTrack: null,
      onPreviousEpisode: null,
      onNextEpisode: null,
      ...handlers,
      ...overrides,
    } as Keys,
  });

  return { ...view, ...handlers };
}

/** Press a key, the way a browser delivers one to a page with nothing focused. */
function press(key: string, init: KeyboardEventInit = {}): void {
  act(() => {
    fireEvent.keyDown(window, { key, ...init });
  });
}

/** Which handlers were called, so a test can say "and nothing else happened". */
function calls(handlers: Record<string, unknown>): string[] {
  return Object.entries(handlers)
    .filter(([, handler]) => {
      const spy = handler as { mock?: { calls: unknown[] } };
      return typeof handler === 'function' && (spy.mock?.calls.length ?? 0) > 0;
    })
    .map(([name]) => name);
}

afterEach(() => {
  document.body.innerHTML = '';
});

describe('usePlayerKeys', () => {
  it('plays and pauses on Space, so the mouse can stay where it is', () => {
    const { onTogglePlay } = renderKeys();

    press(' ');

    expect(onTogglePlay).toHaveBeenCalledTimes(1);
  });

  it('plays and pauses on K too, which is the key a player is expected to have', () => {
    const { onTogglePlay } = renderKeys();

    press('k');

    expect(onTogglePlay).toHaveBeenCalledTimes(1);
  });

  it('takes the letters as they arrive, capital or not', () => {
    // Caps lock is on, or the shift key is down. The same key either way.
    const { onTogglePlay, onToggleMute } = renderKeys();

    press('K');
    press('M');

    expect(onTogglePlay).toHaveBeenCalledTimes(1);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  it('replays the last ten seconds on the left arrow', () => {
    const { onSkip } = renderKeys();

    press('ArrowLeft');

    expect(onSkip).toHaveBeenCalledExactlyOnceWith(-SKIP_SECONDS);
  });

  it('skips the next ten on the right arrow', () => {
    const { onSkip } = renderKeys();

    press('ArrowRight');

    expect(onSkip).toHaveBeenCalledExactlyOnceWith(SKIP_SECONDS);
  });

  it('turns the film up on the up arrow', () => {
    const { onVolumeChange } = renderKeys();

    press('ArrowUp');

    expect(onVolumeChange.mock.calls[0][0]).toBeCloseTo(VOLUME + VOLUME_STEP);
  });

  it('turns it down on the down arrow', () => {
    const { onVolumeChange } = renderKeys();

    press('ArrowDown');

    expect(onVolumeChange.mock.calls[0][0]).toBeCloseTo(VOLUME - VOLUME_STEP);
  });

  it('stops at full volume rather than asking for more than an element has', () => {
    // `video.volume` throws outside 0–1, so a step past the end is a film that
    // stops playing rather than a film that is already as loud as it goes.
    const { onVolumeChange } = renderKeys({ volume: 0.95 });

    press('ArrowUp');

    expect(onVolumeChange).toHaveBeenCalledExactlyOnceWith(1);
  });

  it('stops at silence rather than below it', () => {
    const { onVolumeChange } = renderKeys({ volume: 0.05 });

    press('ArrowDown');

    expect(onVolumeChange).toHaveBeenCalledExactlyOnceWith(0);
  });

  it('steps from where the volume is now, not from where it was on mount', () => {
    // A map that closed over the opening level would send the film back to it
    // on the next arrow, however the slider had been dragged in between.
    const view = renderKeys();
    press('ArrowUp');

    view.rerender({
      volume: 0.8,
      onTogglePlay: view.onTogglePlay,
      onSkip: view.onSkip,
      onVolumeChange: view.onVolumeChange,
      onToggleMute: view.onToggleMute,
      onToggleSubtitles: view.onToggleSubtitles,
      onNextAudioTrack: null,
      onPreviousEpisode: null,
      onNextEpisode: null,
      onToggleFullscreen: view.onToggleFullscreen,
      onLeave: view.onLeave,
    });
    press('ArrowUp');

    expect(view.onVolumeChange.mock.calls[1][0]).toBeCloseTo(0.9);
  });

  it('silences the film on M', () => {
    const { onToggleMute } = renderKeys();

    press('m');

    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  it('turns captions on and off on C', () => {
    const { onToggleSubtitles } = renderKeys();

    press('c');

    expect(onToggleSubtitles).toHaveBeenCalledTimes(1);
  });

  it('does nothing on C for a film with no subtitles, as the absent pill does', () => {
    // The CC pill is not drawn at all for a film with none. Its key has to be
    // absent in the same way, rather than throwing on a handler that is not
    // there.
    const handlers = renderKeys({ onToggleSubtitles: null });

    expect(() => press('c')).not.toThrow();
    expect(calls(handlers)).toEqual([]);
  });

  it('fills the screen on F', () => {
    const { onToggleFullscreen } = renderKeys();

    press('f');

    expect(onToggleFullscreen).toHaveBeenCalledTimes(1);
  });

  it('leaves the player on Escape, the keyboard way out', () => {
    // One listener for the whole screen rather than two: Escape was wired on
    // its own before this map existed, and two keydown handlers on one screen
    // are two behaviours to keep in step forever.
    const { onLeave } = renderKeys();

    press('Escape');

    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('leaves a key it has no use for to the browser', () => {
    const handlers = renderKeys();

    press('a');
    press('Tab');
    press('Enter');

    expect(calls(handlers)).toEqual([]);
  });

  it('keeps Space from doing what the page would otherwise do with it', () => {
    // Space scrolls a page, and re-presses a focused button. Either one during
    // a film is a control firing twice, or the screen jumping under the
    // picture.
    renderKeys();

    const event = createEvent.keyDown(window, { key: ' ' });
    act(() => {
      fireEvent(window, event);
    });

    expect(event.defaultPrevented).toBe(true);
  });

  it('leaves a browser shortcut alone', () => {
    // Ctrl+F, Cmd+M, Alt+←. None of those is a film control, and swallowing
    // them takes the browser's own keyboard away.
    const handlers = renderKeys();

    press('f', { ctrlKey: true });
    press('m', { metaKey: true });
    press('ArrowLeft', { altKey: true });

    expect(calls(handlers)).toEqual([]);
  });
});

/**
 * The two rules a listener bound to the whole window has to obey. Neither is
 * about the player screen — they are about everything else the app is.
 */
describe('usePlayerKeys — where it must stay out of the way', () => {
  /** Something with a cursor in it, focused, the way a search box is. */
  function typeInto(element: HTMLElement, key: string): void {
    document.body.appendChild(element);
    element.focus();
    act(() => {
      fireEvent.keyDown(element, { key });
    });
  }

  it('does not fire while someone is typing in a text field', () => {
    // The library's search box is one Escape away from this screen, and a space
    // typed into it has to be a space rather than a pause.
    const handlers = renderKeys();

    typeInto(document.createElement('input'), ' ');

    expect(calls(handlers)).toEqual([]);
  });

  it('holds every one of the film keys back while a field has focus', () => {
    const handlers = renderKeys();
    const field = document.createElement('input');
    document.body.appendChild(field);
    field.focus();

    for (const key of ['k', 'm', 'c', 'f', 'ArrowLeft', 'ArrowUp']) {
      act(() => {
        fireEvent.keyDown(field, { key });
      });
    }

    expect(calls(handlers)).toEqual([]);
  });

  it('stays out of a textarea and out of anything editable', () => {
    const handlers = renderKeys();

    typeInto(document.createElement('textarea'), ' ');
    const editable = document.createElement('div');
    editable.setAttribute('contenteditable', 'true');
    typeInto(editable, ' ');

    expect(calls(handlers)).toEqual([]);
  });

  it('does not leak to the screen the player was left for', () => {
    // The listener is on the window. If unmounting did not take it off, Space
    // on the browse home would pause a film that is no longer playing — or, on
    // the next film, reach a handler belonging to the last one.
    const handlers = renderKeys();

    handlers.unmount();
    press(' ');
    press('Escape');

    expect(calls(handlers)).toEqual([]);
  });
});

/**
 * 46 — Audio tracks, Phase 5: "the picker" (issue #403).
 *
 * A moves to the next **Audio track**, wrapping — the **Audio picker**'s own
 * `next` handler, handed here as CC's toggle is. And on CC's rule: `null` while
 * the picker is not drawn, a film with fewer than two tracks, so the key is
 * absent exactly as the button is.
 */
describe('usePlayerKeys — the next audio track', () => {
  it('moves to the next track on a', () => {
    const onNextAudioTrack = vi.fn();
    renderKeys({ onNextAudioTrack });

    press('a');

    expect(onNextAudioTrack).toHaveBeenCalledTimes(1);
  });

  it('moves to the next track on A, with Shift held', () => {
    const onNextAudioTrack = vi.fn();
    renderKeys({ onNextAudioTrack });

    press('A', { shiftKey: true });

    expect(onNextAudioTrack).toHaveBeenCalledTimes(1);
  });

  it('does nothing on a while the picker is not drawn, and moves once it is', () => {
    const { rerender, ...handlers } = renderKeys({ onNextAudioTrack: null });

    expect(() => press('a')).not.toThrow();
    expect(() => press('A')).not.toThrow();
    expect(calls(handlers)).toEqual([]);

    const onNextAudioTrack = vi.fn();
    rerender({
      volume: VOLUME,
      ...handlers,
      onNextAudioTrack,
      onPreviousEpisode: null,
      onNextEpisode: null,
    } as Keys);
    press('a');

    expect(onNextAudioTrack).toHaveBeenCalledTimes(1);
  });

  it('calls the handler it was handed last, as the picker comes and goes', () => {
    const first = vi.fn();
    const later = vi.fn();
    const { rerender, ...handlers } = renderKeys({ onNextAudioTrack: first });

    rerender({
      volume: VOLUME,
      ...handlers,
      onNextAudioTrack: later,
      onPreviousEpisode: null,
      onNextEpisode: null,
    } as Keys);
    press('a');

    expect(first).not.toHaveBeenCalled();
    expect(later).toHaveBeenCalledTimes(1);
  });
});

/**
 * 86, Episode skip, Phase 4: "the keys" (issue #809).
 *
 * N and P are the pair of **Episode skip** buttons, handed the same handlers
 * and `null` where a button has nowhere to go. These two alone ignore a held
 * key's repeats, so leaning on N moves one episode. Each "does nothing" below
 * ends on a press that does something, so silence is never the whole proof.
 */
describe('usePlayerKeys: the episode skip', () => {
  /** The map with both ways open. */
  function renderSkip() {
    const onPreviousEpisode = vi.fn();
    const onNextEpisode = vi.fn();
    const view = renderKeys({ onPreviousEpisode, onNextEpisode });
    return { ...view, onPreviousEpisode, onNextEpisode };
  }

  /** Press a key on `element`, focused, inside the page. */
  function pressOn(element: HTMLElement, key: string): void {
    element.focus();
    act(() => {
      fireEvent.keyDown(element, { key });
    });
  }

  it.each(['n', 'N'])('moves to the next episode on %s', (key) => {
    const { onPreviousEpisode, onNextEpisode } = renderSkip();

    press(key);

    expect(onNextEpisode).toHaveBeenCalledTimes(1);
    expect(onPreviousEpisode).not.toHaveBeenCalled();
  });

  it.each(['p', 'P'])('moves to the previous episode on %s', (key) => {
    const { onPreviousEpisode, onNextEpisode } = renderSkip();

    press(key);

    expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
    expect(onNextEpisode).not.toHaveBeenCalled();
  });

  it('does nothing on either while there is nowhere to go, and moves once there is', () => {
    const { rerender, ...handlers } = renderKeys();

    for (const key of ['n', 'N', 'p', 'P']) {
      expect(() => press(key)).not.toThrow();
    }
    expect(calls(handlers)).toEqual([]);

    const onPreviousEpisode = vi.fn();
    const onNextEpisode = vi.fn();
    rerender({
      volume: VOLUME,
      onNextAudioTrack: null,
      ...handlers,
      onPreviousEpisode,
      onNextEpisode,
    } as Keys);
    press('n');
    press('p');

    expect(onNextEpisode).toHaveBeenCalledTimes(1);
    expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
  });

  it('moves one episode however long the key is held', () => {
    const { onPreviousEpisode, onNextEpisode } = renderSkip();

    for (const key of ['n', 'p']) {
      press(key);
      press(key, { repeat: true });
      press(key, { repeat: true });
    }

    expect(onNextEpisode).toHaveBeenCalledTimes(1);
    expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
  });

  it('still moves the film and the volume on a held arrow', () => {
    const { onNextEpisode, onSkip, onVolumeChange } = renderSkip();

    for (const key of ['n', 'ArrowRight', 'ArrowUp']) {
      press(key);
      press(key, { repeat: true });
    }

    expect(onSkip).toHaveBeenCalledTimes(2);
    expect(onVolumeChange).toHaveBeenCalledTimes(2);
    expect(onNextEpisode).toHaveBeenCalledTimes(1);
  });

  it('stays out of a text field', () => {
    const { onPreviousEpisode, onNextEpisode } = renderSkip();
    const field = document.createElement('input');
    document.body.appendChild(field);

    pressOn(field, 'n');
    pressOn(field, 'p');
    expect(onNextEpisode).not.toHaveBeenCalled();
    expect(onPreviousEpisode).not.toHaveBeenCalled();

    press('n');
    press('p');
    expect(onNextEpisode).toHaveBeenCalledTimes(1);
    expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
  });

  it('stays out of an open menu', () => {
    // The Audio picker's and the Subtitle picker's are both a `menu`.
    const { onPreviousEpisode, onNextEpisode } = renderSkip();
    const menu = document.createElement('div');
    menu.setAttribute('role', 'menu');
    const row = document.createElement('button');
    menu.appendChild(row);
    document.body.appendChild(menu);

    pressOn(row, 'n');
    pressOn(row, 'p');
    expect(onNextEpisode).not.toHaveBeenCalled();
    expect(onPreviousEpisode).not.toHaveBeenCalled();

    press('n');
    press('p');
    expect(onNextEpisode).toHaveBeenCalledTimes(1);
    expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
  });

  it.each(['ctrlKey', 'altKey', 'metaKey'])(
    'leaves both to the browser with %s held',
    (modifier) => {
      const { onPreviousEpisode, onNextEpisode } = renderSkip();

      press('n', { [modifier]: true });
      press('p', { [modifier]: true });
      expect(onNextEpisode).not.toHaveBeenCalled();
      expect(onPreviousEpisode).not.toHaveBeenCalled();

      press('n');
      press('p');
      expect(onNextEpisode).toHaveBeenCalledTimes(1);
      expect(onPreviousEpisode).toHaveBeenCalledTimes(1);
    }
  );
});
