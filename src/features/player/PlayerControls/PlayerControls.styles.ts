import styled, { css } from 'styled-components';

import { Menu } from '@/components';
import { IconButton } from '@/primitives';

/**
 * What both bars do when the player goes **Idle**: fade, drift a little the way
 * they came in, and stop taking the pointer. They are one thing on screen, so
 * they move together rather than each deciding.
 *
 * `visibility` is not what hides them — see `PlayerControls` on why the controls
 * are unmounted instead. This is the fade the unmount happens behind.
 */
const fade = css<{ $visible: boolean; $drift: string }>`
  opacity: ${({ $visible }) => ($visible ? 1 : 0)};
  transform: ${({ $visible, $drift }) =>
    $visible ? 'none' : `translateY(${$drift})`};
  transition:
    opacity ${({ theme }) => theme.motion.durSlow}
      ${({ theme }) => theme.motion.easeOut},
    transform ${({ theme }) => theme.motion.durSlow}
      ${({ theme }) => theme.motion.easeOut};
  pointer-events: ${({ $visible }) => ($visible ? 'auto' : 'none')};
`;

/** The top bar: the way out and the film's name, over a downward scrim. */
export const TopBar = styled.div<{ $visible: boolean; $drift: string }>`
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  z-index: 20;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 24px 28px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.55), transparent);
  ${fade}
`;

/**
 * The bottom bar: the transport, over an upward scrim.
 *
 * `$raised` puts it, and so the menu hanging from it, above the **Up next
 * card** (40) and the **Subtitle overlay** (25). Only until a menu's panel has
 * gone: otherwise the subtitle line is drawn over the bar on purpose. The bar
 * is shorter than the 150px the card stands up, so raising it covers nothing of
 * the card but what the menu does.
 */
export const BottomBar = styled.div<{
  $visible: boolean;
  $drift: string;
  $raised: boolean;
}>`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  z-index: ${({ $raised }) => ($raised ? 45 : 20)};
  padding: 40px 28px 24px;
  background: linear-gradient(0deg, rgba(0, 0, 0, 0.72), transparent);
  ${fade}
`;

/**
 * The way back to the film's page. A pill with a word in it rather than an
 * `IconButton`, because it is the one control on this screen a parent has to
 * find without knowing what the glyph means — and because it is the only way
 * out of a **Player notice**.
 */
export const BackPill = styled.button`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.s2};
  height: 48px;
  padding: 0 20px 0 16px;
  background: rgba(20, 17, 13, 0.55);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: ${({ theme }) => theme.radius.pill};
  color: #fff;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 16px;
  font-weight: 500;
  cursor: pointer;

  &:hover {
    background: rgba(40, 34, 27, 0.8);
  }
`;

/** The playlist playing and the place in it, before the title. */
export const PlaylistChip = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 24px;
  padding: 0 10px;
  margin: 0 4px;
  border-radius: ${({ theme }) => theme.radius.pill};
  background: rgba(18, 14, 10, 0.72);
  border: 1px solid rgba(255, 255, 255, 0.22);
  color: #fff;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.4px;
`;

/** The film's name, so a parent can see they opened the right one. */
export const Title = styled.div`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 20px;
  font-weight: 600;
  color: #fff;
  text-shadow: 0 1px 8px rgba(0, 0, 0, 0.6);
`;

/**
 * The transport row: what moves through the film or on to the next one, and the
 * volume, on the left; the player's menus and fullscreen on the right.
 */
export const TransportRow = styled.div`
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.space.s2};
`;

/**
 * The face every icon button on this screen wears: transparent over the film,
 * white ink, and a faint white wash on hover. `IconButton` owns the square, the
 * pill corner and the accessible name; the chrome over a picture is the call
 * site's, because white ink over film is not the app's `ghost` face — see
 * `IconButton.styles`, which is why every hover property is replaced — the
 * transform included, since this chrome draws no scale. The press is the
 * primitive's.
 *
 * **The primitive is not widened to carry this.** `IconButton.styles` argues
 * that an over-artwork variant would make an API out of the three translucent
 * call sites elsewhere in the app differing from each other by accident, and
 * that argument is untouched: this is one face, shared inside one feature, by
 * the transport buttons and the volume slider's speaker — which do not differ
 * at all. Named for what it is rather than where it is used, because the second
 * user is in the next folder over.
 */
export const ChromeIconButton = styled(IconButton)`
  background: transparent;
  border: none;
  color: #fff;

  &:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    transform: none;
  }
`;

/**
 * The CC pill, translated from `subBtn` in `FamilyFlix.dc.html`.
 *
 * Two faces rather than two controls: filled, brighter-bordered and
 * white-inked when subtitles are showing, transparent and faint when they are
 * not. The state has to be visible to a parent glancing at the row, not only to
 * a screen reader reading `aria-pressed`.
 *
 * It is a plain button rather than an `IconButton`: the pill carries the letters
 * `CC` beside the glyph, which is what makes it legible to someone who does not
 * know the icon, and it is wider than the square the transport buttons sit in.
 */
export const SubtitleButton = styled.button<{ $on: boolean }>`
  display: flex;
  align-items: center;
  gap: 7px;
  height: 40px;
  padding: 0 14px;
  background-color: ${({ $on }) =>
    $on ? 'rgba(255, 255, 255, 0.16)' : 'transparent'};
  border: 1px solid
    ${({ $on }) =>
      $on ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.14)'};
  border-radius: ${({ theme }) => theme.radius.sm};
  color: ${({ $on }) => ($on ? '#fff' : 'rgba(255, 255, 255, 0.6)')};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
`;

/**
 * A `Menu` opened from the transport row: upward, over the bottom bar, since
 * there is no screen left under it. The two pickers' and the **Player list**'s,
 * each at a size of its own. The panel is reached by its role rather than by
 * `Menu`'s own styled panel, which the category barrel does not export.
 */
export const ChromeMenu = styled(Menu)`
  [role='menu'] {
    top: auto;
    bottom: 54px;
    z-index: 50;
  }
`;

/**
 * The **Audio picker**'s menu and the **Subtitle picker**'s, as wide as
 * `feat.PlayerControls.dc.html` draws them both.
 */
export const PickerMenu = styled(ChromeMenu)`
  [role='menu'] {
    min-width: 220px;
  }
`;

/**
 * The gap that parts the transport row's two groups, the way the prototype's
 * `flex: 1` spacer does.
 */
export const RowSpacer = styled.div`
  flex: 1;
`;
