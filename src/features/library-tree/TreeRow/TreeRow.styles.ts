import styled, { css } from 'styled-components';

import type { DotTone } from '@/features/library-tree/libraryTitleView/libraryTitleView';

/**
 * One tree item: indented 18px a level, a root's group drawn as one card:
 * a folder row opens it, its last row closes it, 8px between groups.
 */
export const Item = styled.div<{
  $level: number;
  $folder: boolean;
  $first: boolean;
  $last: boolean;
}>`
  display: flex;
  align-items: center;
  gap: 8px;
  box-sizing: border-box;
  min-height: ${({ $folder }) => ($folder ? 58 : 46)}px;
  padding: 6px 8px 6px ${({ $level }) => 8 + ($level - 1) * 18}px;
  margin-top: ${({ $first }) => ($first ? 8 : 0)}px;
  background: ${({ $folder, theme }) =>
    $folder ? theme.colors.surface2 : theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-bottom: ${({ $last, theme }) =>
    $last ? `1px solid ${theme.colors.borderSoft}` : 'none'};
  border-radius: ${({ $folder, $last }) =>
    $folder
      ? $last
        ? '12px'
        : '12px 12px 0 0'
      : $last
        ? '0 0 12px 12px'
        : '0'};

  &:first-child {
    margin-top: 0;
  }
`;

const main = css`
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 0 8px 0 4px;
  background: transparent;
  border: none;
  text-align: left;
  color: inherit;
  font: inherit;

  &:focus-visible {
    outline: none;
    box-shadow: inset 0 0 0 2px ${({ theme }) => theme.colors.focusRing};
  }
`;

/** A row's press: a folder row's toggle, _Show more_'s page. */
export const MainButton = styled.button`
  ${main}
  cursor: pointer;
`;

/** A file row's body: nothing to open. */
export const MainBody = styled.div`
  ${main}
`;

/** The chevron, turned a quarter when open; kept as a gap where none. */
export const Chevron = styled.span<{ $open: boolean; $hidden: boolean }>`
  flex: 0 0 auto;
  width: 16px;
  display: flex;
  color: ${({ theme }) => theme.colors.textFaint};
  visibility: ${({ $hidden }) => ($hidden ? 'hidden' : 'visible')};
  transform: ${({ $open }) => ($open ? 'rotate(90deg)' : 'none')};
  transition: transform ${({ theme }) => theme.motion.durFast}
    ${({ theme }) => theme.motion.easeOut};
`;

/** The glyph's tile: 32px in accent for a root, 28px for a Title folder. */
export const Tile = styled.span<{ $folder: boolean }>`
  flex: 0 0 auto;
  width: ${({ $folder }) => ($folder ? 32 : 28)}px;
  height: ${({ $folder }) => ($folder ? 32 : 28)}px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: ${({ $folder, theme }) =>
    $folder ? theme.colors.accentSoft : theme.colors.surface3};
  color: ${({ $folder, theme }) =>
    $folder ? theme.colors.accent : theme.colors.textDim};
`;

export const Text = styled.span`
  flex: 1;
  min-width: 0;
  display: block;
`;

/** The name, its year and rating, on one baseline. */
export const Heading = styled.span`
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
`;

/** A root's path in mono, broken anywhere; a title in sans on one line. */
export const Name = styled.span<{ $mono: boolean }>`
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: ${({ $mono }) => ($mono ? 'normal' : 'nowrap')};
  overflow-wrap: anywhere;
  font-family: ${({ $mono, theme }) =>
    $mono ? theme.fonts.mono : theme.fonts.sans};
  font-size: 15px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Year = styled.span`
  flex: 0 0 auto;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** `★ 7.4`: the star, then the **Score label**. */
export const Rating = styled.span`
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The line under the name: folder, badge, counts, state, warning. */
export const Meta = styled.span`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px 8px;
  margin-top: 3px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

export const Sub = styled.span`
  font-family: ${({ theme }) => theme.fonts.mono};
  font-size: 12px;
  overflow-wrap: anywhere;
`;

/** _Linked_ / _Copied_. */
export const Badge = styled.span`
  font-weight: 600;
  color: ${({ theme }) => theme.colors.textDim};
  background: ${({ theme }) => theme.colors.surface3};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: ${({ theme }) => theme.radius.pill};
  padding: 1px 8px;
`;

/** The Details state's dot and words. */
export const State = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: ${({ theme }) => theme.colors.textDim};
`;

export const Dot = styled.span<{ $tone: DotTone }>`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${({ $tone, theme }) => theme.colors[$tone]};
`;

/** _Can’t be reached right now_, in danger. */
export const Warn = styled.span`
  font-weight: 600;
  color: ${({ theme }) => theme.colors.danger};
`;

/** _Show 50 more_, in accent. */
export const MoreLabel = styled.span`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.accent};
`;

/** _N left_, and a note row's line. */
export const Faint = styled.span<{ $size: number }>`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: ${({ $size }) => $size}px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** A note row's line, inset past the chevron and tile. */
export const Note = styled(Faint)`
  padding-left: 4px;
`;

/** The searched part of a title, on the accent's soft wash. */
export const Hit = styled.mark`
  padding: 0;
  border-radius: 3px;
  background: ${({ theme }) => theme.colors.accentSoft};
  box-shadow: 0 0 0 1px ${({ theme }) => theme.colors.accentLine};
  color: inherit;
`;

/**
 * A Title folder row's ⋯ slot, at its right edge. The menu's own keys stay
 * the menu's: the tree's roving focus never hears them.
 */
export const MenuSlot = styled.div`
  flex: 0 0 auto;
`;

/** Under **Select**, a row with no tick keeps its tick's 20px. */
export const TickSpacer = styled.span`
  flex: 0 0 auto;
  width: 20px;
`;
