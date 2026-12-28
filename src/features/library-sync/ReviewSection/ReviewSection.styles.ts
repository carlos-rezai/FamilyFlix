import styled, { css } from 'styled-components';

import { Button } from '@/primitives';
import { controlStates } from '@/styles/interactionStates/interactionStates';
import { Dot } from '../ProblemRow/ProblemRow.styles';

/** A section's title, its count and, pushed right, its _Skip all_. */
export const Head = styled.div`
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 4px;
`;

export const Title = styled.h3`
  margin: 0;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 20px;
  font-weight: 600;
  color: ${({ theme }) => theme.colors.text};
`;

export const Count = styled.span`
  flex: 1;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** _Skip all_'s face, wherever it stands: the faint text button. */
export const skipAllFace = css`
  padding: 0 14px;
  background: transparent;
  border: none;
  color: ${({ theme }) => theme.colors.textFaint};
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 14px;
  font-weight: 400;
  cursor: pointer;
  ${controlStates('scale(.97)')}

  &:hover:not(:disabled),
  &:active:not(:disabled) {
    background: transparent;
    color: ${({ theme }) => theme.colors.textDim};
  }
`;

/** The section's own _Skip all_, at its head's end. */
export const SkipSection = styled(Button)`
  height: 32px;
  ${skipAllFace}
  padding: 0 10px;
`;

/** _Skip all_ among a **Review group**'s Accordion actions. */
export const SkipGroup = styled(Button)`
  height: 40px;
  ${skipAllFace}
`;

export const Hint = styled.div`
  margin-bottom: 12px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/** The rows, stacked 10px apart. */
export const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
`;

/**
 * A **Review group**'s mark: the Problem row's dot at 8px, in its ink; a span,
 * because it is drawn inside the Accordion's toggle button.
 */
export const KindMark = styled(Dot).attrs({ as: 'span' })`
  width: 8px;
  height: 8px;
`;
