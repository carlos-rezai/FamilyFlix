import styled from 'styled-components';

import { Button } from '@/primitives';
import { controlStates } from '@/styles/interactionStates/interactionStates';
import { skipAllFace } from '../ReviewSection/ReviewSection.styles';

/** The two tiles side by side, close to the **Quiet note** under them. */
export const Tiles = styled.div`
  display: flex;
  gap: 16px;
  margin-bottom: 14px;

  && > * {
    min-width: 0;
    padding: ${({ theme }) => theme.layout.cardPad};
  }
`;

/** Where the **Quiet note** stands, between the tiles and the list. */
export const NoteSlot = styled.div`
  margin: 0 4px 22px;
`;

/** _Needs attention_, the list's small uppercase heading. */
export const ListHeading = styled.h2`
  margin: 10px 0 12px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.6px;
  text-transform: uppercase;
  color: ${({ theme }) => theme.colors.textFaint};
`;

/**
 * The **Kind filter**'s row: the track, and room at its end for the Bulk
 * actions.
 */
export const FilterRow = styled.div`
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 18px;
`;

/** The track's wrapper: it scrolls sideways rather than let a pill wrap. */
export const FilterScroll = styled.div`
  display: flex;
  min-width: 0;
  max-width: 100%;
  overflow-x: auto;
`;

/** The Bulk actions at the Kind filter row's end, pushed right, 4px apart. */
export const BulkActions = styled.div`
  flex: 1;
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 4px;
`;

/**
 * _Keep all mine_ and _Import all as guessed_: the filled, bordered bulk
 * button, a **Busy button** over `Button`'s own lock and label.
 */
export const BulkButton = styled(Button)`
  height: 34px;
  padding: 0 14px;
  background: ${({ theme }) => theme.colors.surface3};
  border: 1px solid ${({ theme }) => theme.colors.border};
  border-radius: 8px;
  color: ${({ theme }) => theme.colors.text};
  font-size: 14px;
  font-weight: 600;
  ${controlStates('scale(.97)')}

  &:hover:not(:disabled),
  &:active:not(:disabled) {
    background: ${({ theme }) => theme.colors.border};
    border-color: ${({ theme }) => theme.colors.border};
  }
`;

/** _Skip all_ beside the **Kind filter**. */
export const BulkSkipAllButton = styled(Button)`
  height: 34px;
  ${skipAllFace}
`;

/** Why a bulk press was refused, over the list it was about. */
export const Refusal = styled.p`
  margin: 0 0 12px;
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.danger};
`;

/** The two sections, set apart. */
export const Sections = styled.div`
  display: flex;
  flex-direction: column;
  gap: 26px;
`;

/** The `✓ All done` card: centred, on the surface, with the soft border. */
export const AllDone = styled.div`
  padding: 40px 20px;
  text-align: center;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderSoft};
  border-radius: ${({ theme }) => theme.radius.md};
`;

/** _✓ All done_. */
export const AllDoneHeading = styled.div`
  margin-bottom: 6px;
  font-family: ${({ theme }) => theme.fonts.serif};
  font-size: 24px;
  color: ${({ theme }) => theme.colors.watched};
`;

export const AllDoneLine = styled.div`
  font-family: ${({ theme }) => theme.fonts.sans};
  font-size: 15px;
  color: ${({ theme }) => theme.colors.textDim};
`;

/** The ways on, a little further from the list. */
export const ActionsSlot = styled.div`
  margin-top: 28px;
`;
