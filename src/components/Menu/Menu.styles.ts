import styled, { css } from 'styled-components';

/**
 * The box the panel is positioned against, and the box an outside pointerdown
 * is measured against — a press anywhere inside it, trigger included, is never
 * "outside". `relative` is the default a caller can replace: the movie detail
 * page pins its slot to the corner of the viewport instead.
 */
export const Slot = styled.div`
  position: relative;
`;

/**
 * The popup itself, hanging under the trigger from the edge `$align` names.
 * Leaving, it folds back the way it came, its last frame held until removed.
 */
export const Panel = styled.div<{
  $align: 'left' | 'right';
  $leaving: boolean;
}>`
  position: absolute;
  top: 52px;
  ${({ $align }) => $align}: 0;
  min-width: 170px;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.md};
  padding: 6px;
  /* The cap a twelve-genre filter list needs. auto, not scroll, so the
     four-row edit menu that fits inside it shows nothing new. */
  max-height: 340px;
  overflow-y: auto;
  box-shadow: 0 18px 50px rgba(0, 0, 0, 0.5);
  animation: ffMenu ${({ theme }) => theme.motion.durFast}
    ${({ theme }) => theme.motion.easeOut};
  z-index: 30;

  ${({ $leaving }) =>
    $leaving &&
    css`
      animation: ffMenuOut ${({ theme }) => theme.motion.durFast}
        ${({ theme }) => theme.motion.easeIn} forwards;
    `}
`;

/**
 * A real button, so the menu is operable by keyboard like everything else.
 *
 * The danger ink and its `.12` hover tint are the prototype's own numbers for
 * the ⋯ menu's Delete row (`page.MoviePage.dc.html`); the tint is written as
 * the token's rgba rather than derived, so it matches the handoff byte for byte.
 */
export const Item = styled.button<{
  $selected: boolean;
  $danger: boolean;
  $hinted: boolean;
  $disabled: boolean;
}>`
  display: flex;
  /* A hinted row's glyph sits by its label, the first of two lines. */
  align-items: ${({ $hinted }) => ($hinted ? 'flex-start' : 'center')};
  gap: 10px;
  width: 100%;
  padding: 10px 12px;
  background: transparent;
  border: none;
  border-radius: ${({ theme }) => theme.radius.sm};
  cursor: pointer;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  font-weight: ${({ $selected }) => ($selected ? 600 : 400)};
  color: ${({ theme, $selected, $danger }) =>
    $danger
      ? theme.colors.danger
      : $selected
        ? theme.colors.accent
        : theme.colors.text};
  text-align: left;
  white-space: nowrap;

  &:hover {
    background: ${({ theme, $danger }) =>
      $danger ? 'rgba(201, 122, 106, 0.12)' : theme.colors.surface3};
  }

  /* A disabled row, the handoff's Clear details at no details: faded, no
     hover, no pointer. */
  ${({ $disabled }) =>
    $disabled
      ? `
    opacity: 0.4;
    cursor: default;

    &:hover {
      background: transparent;
    }
  `
      : ''}
`;

/** The item's leading glyph — decorative, so it stays out of the item's name. */
export const Glyph = styled.span`
  font-size: 14px;
  line-height: 1;
`;

/**
 * The item's trailing chrome — the filter list's count, sitting at the row's
 * right edge. `margin-left: auto` rather than the prototype's `float: right`:
 * the row is a flex line here, where a float does nothing and auto margin is
 * the same result. Decorative, so it stays out of the item's name.
 */
export const Trailing = styled.span`
  margin-left: auto;
  padding-left: 12px;
  font-size: 13px;
  font-weight: 400;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** A checked row's check, at the row's right edge. */
export const Checked = styled.span`
  display: flex;
  flex: 0 0 auto;
  margin-left: auto;
  padding-left: 2px;
  color: ${({ theme }) => theme.colors.accent};

  /* The prototype draws this check heavier than the icon's own 2.4. */
  svg path {
    stroke-width: 2.6;
  }
`;

/** A hinted row's two lines: the label over its hint. */
export const Body = styled.span`
  display: block;
`;

/** The label of a hinted row — its accessible name. */
export const Label = styled.span`
  display: block;
`;

/**
 * The hint under the label, 12px in the faint ink — the row's accessible
 * description (`page.ManageLibraryPage.dc.html`'s Edit ▾ menu).
 */
export const Hint = styled.span`
  display: block;
  margin-top: 1px;
  font-size: 12px;
  font-weight: 400;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The rule between two groups of rows, the handoff's ⋯ menu line. */
export const Divider = styled.div`
  height: 1px;
  margin: 4px 6px;
  background: ${({ theme }) => theme.colors.borderSoft};
`;

/** The words over a group of rows, in the **Group heading** face. */
export const Heading = styled.div`
  padding: 12px 12px 6px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.9px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
`;
