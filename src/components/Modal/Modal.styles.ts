import styled, { css } from 'styled-components';

import { exitAnimation } from '@/styles/exitAnimation/exitAnimation';

export type ModalSize = 'narrow' | 'default' | 'wide' | 'picker';

/**
 * The scrim: the whole viewport, dimmed and blurred, with the card centred in
 * it. `fixed` where the prototype's frame uses `absolute; inset: 0` — the card
 * is portalled to the document body precisely so it does not sit inside a
 * scroll container, and `fixed` is what covers the viewport from there.
 */
export const Scrim = styled.div<{ $size: ModalSize; $leaving: boolean }>`
  position: fixed;
  inset: 0;
  z-index: 90;
  display: grid;
  place-items: center;
  background: ${({ theme }) => theme.colors.scrim};
  backdrop-filter: blur(4px);
  animation: ffFade ${({ theme }) => theme.motion.durBase}
    ${({ theme }) => theme.motion.easeOut};
  padding: 24px;

  ${({ $leaving }) => $leaving && exitAnimation('ffFadeOut')}

  /* An auto row grows to a picker's 620px, and its max-height with it. */
  ${({ $size }) =>
    $size === 'picker' &&
    css`
      grid-template-rows: minmax(0, 1fr);
    `}
`;

const SIZES = {
  narrow: css`
    width: 440px;
  `,
  default: css`
    width: 520px;
  `,
  wide: css`
    width: ${({ theme }) => theme.layout.modalMeasure};
    max-height: 100%;
    overflow-y: auto;
    scrollbar-gutter: stable;
    overflow-x: hidden;
  `,
  picker: css`
    width: ${({ theme }) => theme.layout.modalMeasure};
    height: 620px;
    max-height: 100%;
  `,
} satisfies Record<ModalSize, ReturnType<typeof css>>;

/**
 * The card itself: the prototype's sheet on `surface-2`, at one of its four
 * {@link SIZES}. It takes focus as it opens (`tabIndex=-1`) and draws no ring
 * for it: the prototype shows none, and the card is where focus starts, not a
 * control.
 */
export const Card = styled.div<{ $size: ModalSize; $leaving: boolean }>`
  outline: none;
  max-width: 100%;
  background: ${({ theme }) => theme.colors.surface2};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.lg};
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.6);
  overflow: hidden;
  position: relative;
  animation: ffPop ${({ theme }) => theme.motion.durSlow}
    ${({ theme }) => theme.motion.easeOut};

  ${({ $leaving }) => $leaving && exitAnimation('ffPopOut')}

  ${({ $size }) => SIZES[$size]}
`;

export const Header = styled.div`
  padding: 28px 28px 0;
`;

export const HeaderRow = styled.div`
  display: flex;
  align-items: flex-start;
  gap: 14px;
`;

/**
 * The 44px accent-soft square the icon sits in. Omitted when there is none.
 * One element where the prototype nests a 22px span inside the tile: the span
 * only centred the glyph, which the tile's own grid already does, and the
 * glyph's size, line-height and ink are the same either way.
 */
export const IconTile = styled.div`
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  border-radius: ${({ theme }) => theme.radius.md};
  background: ${({ theme }) => theme.colors.accentSoft};
  border: 1px solid ${({ theme }) => theme.colors.accentLine};
  display: grid;
  place-items: center;
  font-size: 22px;
  line-height: 1;
  color: ${({ theme }) => theme.colors.accent};
`;

export const Heading = styled.div`
  flex: 1;
  min-width: 0;
`;

export const Title = styled.h2`
  font-family: ${({ theme }) => theme.fonts.serif};
  font-weight: 600;
  font-size: 24px;
  color: ${({ theme }) => theme.colors.text};
  margin: 0;
  overflow-wrap: anywhere;
`;

export const Subtitle = styled.p`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  color: ${({ theme }) => theme.colors.textFaint};
  margin: 4px 0 0;
`;

/**
 * The ✕. A local button rather than `IconButton`: the prototype draws a
 * 34px rounded square holding a text glyph, which is neither of that
 * primitive's two round variants.
 */
export const CloseButton = styled.button`
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  background: transparent;
  border: none;
  border-radius: ${({ theme }) => theme.radius.sm};
  color: ${({ theme }) => theme.colors.textFaint};
  cursor: pointer;
  font-size: 16px;

  &:hover {
    background: ${({ theme }) => theme.colors.surface3};
    color: ${({ theme }) => theme.colors.textDim};
  }

  &:focus-visible {
    outline: none;
    box-shadow: 0 0 0 3px ${({ theme }) => theme.colors.focusRing};
  }
`;

export const Body = styled.div`
  padding: 22px 28px 28px;
  display: flex;
  flex-direction: column;
  gap: 20px;
`;

/**
 * The idle face: everything the card draws without a loader. `$hidden`, under
 * one, it stays laid out, so the card keeps its size, but is unseen, unread
 * and off the Tab ring: one prop for all three. A picker's is as tall as its
 * card, whose height is fixed, so a list can scroll inside it.
 */
export const Face = styled.div.attrs<{ $hidden: boolean; $size: ModalSize }>(
  ({ $hidden }) => ({
    'aria-hidden': $hidden ? 'true' : undefined,
    inert: $hidden || undefined,
  })
)`
  visibility: ${({ $hidden }) => ($hidden ? 'hidden' : 'visible')};
  height: ${({ $size }) => ($size === 'picker' ? '100%' : 'auto')};
`;
